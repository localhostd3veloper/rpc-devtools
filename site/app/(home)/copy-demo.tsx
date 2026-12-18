'use client';

import { useState } from 'react';
import { cn } from '@/lib/cn';
import { Segmented } from './segmented';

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

const OUTPUT_PANEL_ID = 'copy-output';

export function CopyDemo() {
  const [output, setOutput] = useState<Output>('curl');
  const [isRevealed, setIsRevealed] = useState(false);
  const parts = outputs[output].split(SLOT);

  return (
    <div className="overflow-hidden rounded-card border border-line bg-graphite">
      <div className="flex flex-wrap items-center gap-4 border-b border-line px-3.5 py-2.5 text-[13px]">
        <span className="font-mono text-[13px] font-semibold">auth.login</span>
        <Segmented
          label="Copy format"
          size="sm"
          options={(Object.keys(outputs) as Output[]).map((key) => ({ value: key, label: labels[key] }))}
          value={output}
          onChange={setOutput}
          controls={OUTPUT_PANEL_ID}
        />
        <label className="inline-flex cursor-pointer items-center gap-2 text-dim md:ml-auto">
          <input type="checkbox" checked={isRevealed} onChange={(event) => setIsRevealed(event.target.checked)} className="accent-signal" />
          Show secrets
        </label>
      </div>
      <pre id={OUTPUT_PANEL_ID} role="tabpanel" tabIndex={0} className="m-0 overflow-x-auto px-5 py-4.5 font-mono text-[12.5px] leading-[1.6] text-dim">
        {parts.map((part, index) => (
          <span key={index}>
            {index > 0 && (
              <mark className={cn('rounded-[3px] bg-signal/14 text-signal', isRevealed && 'bg-transparent text-bone')}>{isRevealed ? SECRET : MASK}</mark>
            )}
            {part}
          </span>
        ))}
      </pre>
    </div>
  );
}
