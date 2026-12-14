export type RawRequest = {
  method: string;
  url: string;
  requestBody?: string;
  responseBody: string;
};

export type Call = {
  protocol: 'trpc';
  procedure: string;
  input?: unknown;
  output?: unknown;
  error?: { code: string; message: string };
};
