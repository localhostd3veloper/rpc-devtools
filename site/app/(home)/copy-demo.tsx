'use client';

import { useState } from 'react';

const SLOT = '\u0000';
const MASK = '••••••';
const SECRET = 'ada-1815';

const outputs = {
  curl: `curl 'http://localhost:5180/api/trpc/auth.login' \\
  -H 'content-type: application/json' \\
  --data-raw '{
  "json": {
    "email": "ada@example.com",
    "password": "${SLOT}"
  }
}'`,
  ai: `tRPC procedure \`auth.login\` failed with UNAUTHORIZED (HTTP POST 401, 2 ms).
Endpoint: http://localhost:5180/api/trpc/auth.login

Input:
\`\`\`json
{
  "email": "ada@example.com",
  "password": "${SLOT}"
}
\`\`\`

Error:
\`\`\`json
{
  "code": "UNAUTHORIZED",
  "message": "Invalid email address or password"
}
\`\`\``,
};

type Output = keyof typeof outputs;

const labels: Record<Output, string> = { curl: 'cURL', ai: 'AI' };

export function CopyDemo() {
  const [output, setOutput] = useState<Output>('curl');
  const [reveal, setReveal] = useState(false);
  const parts = outputs[output].split(SLOT);

  return (
    <div className="copy-pane">
      <div className="copy-bar">
        <span className="copy-name">auth.login</span>
        <div className="copy-tabs" role="tablist" aria-label="Copy format">
          {(Object.keys(outputs) as Output[]).map((key) => (
            <button key={key} type="button" role="tab" aria-selected={output === key} aria-controls="copy-output" onClick={() => setOutput(key)}>
              {labels[key]}
            </button>
          ))}
        </div>
        <label className="copy-reveal">
          <input type="checkbox" checked={reveal} onChange={(event) => setReveal(event.target.checked)} />
          Show secrets
        </label>
      </div>
      <pre id="copy-output" role="tabpanel" tabIndex={0}>
        {parts.map((part, i) => (
          <span key={i}>
            {i > 0 && <mark data-reveal={reveal}>{reveal ? SECRET : MASK}</mark>}
            {part}
          </span>
        ))}
      </pre>
    </div>
  );
}
