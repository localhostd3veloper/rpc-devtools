import type { Frame } from './call.ts';

export type SocketMessage = { type: 'send' | 'receive'; time: number; opcode: number; data: string };

export const TEXT_OPCODE = 1;

export function toSocketMessages(frames: Frame[], startedMs: number): SocketMessage[] {
  return frames.map((frame) => ({ type: frame.direction, time: (startedMs + frame.at) / 1000, opcode: TEXT_OPCODE, data: frame.text }));
}

export function fromSocketMessages(messages: SocketMessage[], startedMs: number): Frame[] {
  return messages
    .filter((m) => m.opcode === TEXT_OPCODE && typeof m.data === 'string' && (m.type === 'send' || m.type === 'receive'))
    .map((m) => ({ direction: m.type, text: m.data, at: Math.max(0, m.time * 1000 - startedMs) }));
}
