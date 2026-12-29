import { toCurl } from '@/lib/curl';
import { asJson, forAi } from './call-text';
import type { Row } from './rows';

export function copyFormats(row: Row, reveal: boolean) {
  const formats = [
    { label: 'AI summary', title: 'A short summary to paste into a chat', text: () => forAi(row, reveal) },
    { label: 'JSON', title: 'The decoded call as JSON', text: () => asJson(row, reveal) },
  ];
  if (row.call?.transport === 'websocket') return formats;
  return [...formats, { label: 'cURL', title: 'The request as a cURL command', text: () => toCurl(row.req, reveal) }];
}
