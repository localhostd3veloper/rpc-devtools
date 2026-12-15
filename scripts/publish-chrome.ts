import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';

type ServiceAccountKey = { client_email: string; private_key: string };
type UploadState = 'SUCCEEDED' | 'IN_PROGRESS' | 'FAILED' | 'NOT_FOUND' | 'UPLOAD_STATE_UNSPECIFIED';

const API = 'https://chromewebstore.googleapis.com';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/chromewebstore';

const zipPath = process.argv[2];
const { CWS_PUBLISHER_ID: publisher, CWS_EXTENSION_ID: extension, CWS_SERVICE_ACCOUNT_KEY: keyJson } = process.env;
if (!zipPath || !publisher || !extension || !keyJson) {
  throw new Error('Set CWS_PUBLISHER_ID, CWS_EXTENSION_ID and CWS_SERVICE_ACCOUNT_KEY, then run: node scripts/publish-chrome.ts <zip>');
}

const item = `publishers/${publisher}/items/${extension}`;
const base64url = (text: string) => Buffer.from(text).toString('base64url');

async function accessToken(key: ServiceAccountKey) {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${base64url(
    JSON.stringify({ iss: key.client_email, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 600 }),
  )}`;
  const signature = createSign('RSA-SHA256').update(unsigned).sign(key.private_key, 'base64url');
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${signature}` }),
  });
  const body = (await res.json()) as { access_token?: string };
  if (!res.ok || !body.access_token) throw new Error(`Google refused the service account key (${res.status}): ${JSON.stringify(body)}`);
  return body.access_token;
}

const token = await accessToken(JSON.parse(keyJson) as ServiceAccountKey);

async function call<T>(url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, { ...init, headers: { authorization: `Bearer ${token}`, ...init.headers } });
  const body = await res.json();
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${url} failed with ${res.status}: ${JSON.stringify(body)}`);
  return body as T;
}

const fetchStatus = () =>
  call<{ lastAsyncUploadState?: UploadState; submittedItemRevisionStatus?: { state: string } }>(`${API}/v2/${item}:fetchStatus`);

async function waitForUpload(state: UploadState | undefined) {
  for (let attempt = 0; state === 'IN_PROGRESS' && attempt < 30; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    state = (await fetchStatus()).lastAsyncUploadState;
  }
  return state;
}

const upload = await call<{ uploadState: UploadState; crxVersion?: string }>(`${API}/upload/v2/${item}:upload`, {
  method: 'POST',
  headers: { 'content-type': 'application/zip' },
  body: readFileSync(zipPath),
});
const uploadState = await waitForUpload(upload.uploadState);
switch (uploadState) {
  case 'SUCCEEDED':
    console.log(`Uploaded ${zipPath}${upload.crxVersion ? ` as version ${upload.crxVersion}` : ''}.`);
    break;
  case 'IN_PROGRESS':
    throw new Error('The upload was still processing after 150 seconds. Check the Package tab in the dashboard.');
  default:
    throw new Error(`The upload ended as ${uploadState}. The dashboard's Package tab shows why.`);
}

const published = await call<{ state: string; warningInfo?: { warnings: { description: string }[] } }>(`${API}/v2/${item}:publish`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ publishType: 'DEFAULT_PUBLISH' }),
});
for (const warning of published.warningInfo?.warnings ?? []) console.warn(`Warning: ${warning.description}`);
console.log(`Submitted for review: ${published.state}.`);
