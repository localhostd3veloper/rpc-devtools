export type RawRequest = {
  method: string;
  url: string;
  requestHeaders?: Record<string, string>;
  requestBody?: string;
  responseHeaders?: Record<string, string>;
  responseBody: string;
  responseEncoding?: string;
};

export type Call = {
  protocol: 'trpc' | 'grpc-web';
  procedure: string;
  input?: unknown;
  output?: unknown;
  error?: { code: string; message: string };
};
