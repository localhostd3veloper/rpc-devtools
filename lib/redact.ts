export const MASK = '••••••';

const SECRET_KEY =
  /pass(word|wd|code)?$|secret|token$|apikey|authorization|cookie|session(id)?$|^auth$|^jwt$|credentials?$|signature$|^otp$|^pin$|cvv|cvc|ssn|cardnumber|privatekey/;

const SECRET_TEXT = /\beyJ[\w-]{5,}\.[\w-]{5,}\.[\w-]*|\b(Bearer|Basic)\s+[\w.~+/=-]{8,}/g;

const JSON_MEMBER = /"((?:[^"\\]|\\.)*)"(\s*:\s*)("(?:[^"\\]|\\.)+"|-?\d[\d.eE+-]*)/g;

const SECRET_PARAM = /([?&])([^=&#]+)=([^&#]*)/g;

export const isSecretKey = (key: string) => SECRET_KEY.test(key.toLowerCase().replace(/[-_\s]/g, ''));

const maskText = (text: string) => text.replace(SECRET_TEXT, MASK);

const maskMembers = (text: string) =>
  text.replace(JSON_MEMBER, (match, key: string, colon: string) => (isSecretKey(key) ? `"${key}"${colon}"${MASK}"` : match));

export function redact(value: unknown): unknown {
  if (typeof value === 'string') return maskText(value);
  if (Array.isArray(value)) return value.map(redact);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, v]) => [key, isSecretKey(key) && v != null && v !== '' ? MASK : redact(v)]),
  );
}

export function redactText(text: string): string {
  try {
    return JSON.stringify(redact(JSON.parse(text)), null, 2);
  } catch {
    return maskMembers(maskText(text));
  }
}

export const redactUrl = (url: string) =>
  maskText(url).replace(SECRET_PARAM, (match, sep: string, key: string) =>
    isSecretKey(decodeURIComponent(key)) ? `${sep}${key}=${MASK}` : match,
  );
