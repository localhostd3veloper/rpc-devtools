import type { Frame } from './call.ts';

export type SocketMessage = Record<string, unknown>;
export type RequestId = string | number;

const PROCEDURE_METHODS = new Set(['query', 'mutation', 'subscription']);
const CLIENT_METHODS = new Set([...PROCEDURE_METHODS, 'subscription.stop', 'connectionParams']);
const RESULT_TYPES = new Set(['started', 'data', 'stopped']);
const KEEPALIVE = new Set(['PING', 'PONG']);

const isRecord = (v: unknown): v is SocketMessage => typeof v === 'object' && v !== null && !Array.isArray(v);

export const isRequestId = (v: unknown): v is RequestId => typeof v === 'string' || typeof v === 'number';

export const isProcedureMethod = (method: unknown) => PROCEDURE_METHODS.has(String(method));

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function messagesOf(text: string): SocketMessage[] {
  if (KEEPALIVE.has(text)) return [];
  const parsed = parseJson(text);
  return (Array.isArray(parsed) ? parsed : [parsed]).filter(isRecord);
}

export const isClientMessage = (m: SocketMessage) =>
  typeof m.method === 'string' && CLIENT_METHODS.has(m.method) && (m.method === 'connectionParams' || isRequestId(m.id));

const hasMessage = (v: unknown) => isRecord(v) && typeof v.message === 'string';

const isErrorShape = (v: unknown) => hasMessage(v) || (isRecord(v) && hasMessage(v.json));

export const isServerMessage = (m: SocketMessage) =>
  m.method === 'reconnect' || (isRequestId(m.id) && ((isRecord(m.result) && RESULT_TYPES.has(String(m.result.type))) || isErrorShape(m.error)));

export function isTrpcSocketFrame(direction: Frame['direction'], text: string): boolean {
  return messagesOf(text).some(direction === 'send' ? isClientMessage : isServerMessage);
}
