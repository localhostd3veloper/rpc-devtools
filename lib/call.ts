export type Frame = { direction: 'send' | 'receive'; text: string; at: number };

export type TimelineMark = { offset: number; at: number };

export type Streaming = 'open' | 'stopped' | 'closed';

export type RawRequest = {
  method: string;
  url: string;
  status?: number;
  requestHeaders?: Record<string, string>;
  requestBody?: string;
  responseHeaders?: Record<string, string>;
  responseBody: string;
  responseEncoding?: string;
  responseDropped?: boolean;
  streaming?: Streaming;
  timeline?: TimelineMark[];
  frames?: Frame[];
};

export type CallError = { code: string; message: string; details?: unknown[] };

export type StreamEvent = { at?: number; id?: string; data?: unknown };

export type StreamState = 'open' | 'ended' | 'stopped' | 'closed';

export type Call = {
  protocol: 'trpc' | 'grpc-web' | 'connect';
  procedure: string;
  input?: unknown;
  output?: unknown;
  error?: CallError;
  inferred?: boolean;
  pending?: boolean;
  transport?: 'sse' | 'websocket';
  events?: StreamEvent[];
  stream?: StreamState;
  startOffsetMs?: number;
  durationMs?: number;
};
