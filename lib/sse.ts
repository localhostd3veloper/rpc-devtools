export type SseEvent = { event: string; data: string; id?: string; end: number };

function fieldOf(line: string): [name: string, value: string] {
  const colon = line.indexOf(':');
  if (colon < 0) return [line, ''];
  const value = line.slice(colon + 1);
  return [line.slice(0, colon), value.startsWith(' ') ? value.slice(1) : value];
}

export function parseSse(text: string): SseEvent[] {
  const events: SseEvent[] = [];
  let event = '';
  let data: string[] = [];
  let id: string | undefined;
  let start = 0;
  const LINE = /\r\n|\r|\n/g;
  for (let match = LINE.exec(text); match; match = LINE.exec(text)) {
    const line = text.slice(start, match.index);
    start = match.index + match[0].length;
    if (line === '') {
      if (data.length || event) events.push({ event: event || 'message', data: data.join('\n'), ...(id !== undefined && { id }), end: start });
      event = '';
      data = [];
      id = undefined;
      continue;
    }
    const [name, value] = fieldOf(line);
    switch (name) {
      case 'event':
        event = value;
        break;
      case 'data':
        data.push(value);
        break;
      case 'id':
        id = value;
        break;
    }
  }
  return events;
}

export function formatSse(event: string, data: string, id?: string): string {
  const head = event === 'message' ? '' : `event: ${event}\n`;
  const body = data.split('\n').map((line) => `data: ${line}\n`).join('');
  return `${head}${body}${id === undefined ? '' : `id: ${id}\n`}\n`;
}
