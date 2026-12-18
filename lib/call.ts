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
  streaming?: 'open' | 'closed';
};

export type Call = {
  protocol: 'trpc' | 'grpc-web' | 'connect';
  procedure: string;
  input?: unknown;
  output?: unknown;
  error?: { code: string; message: string; details?: unknown[] };
  inferred?: boolean;
  pending?: boolean;
};
