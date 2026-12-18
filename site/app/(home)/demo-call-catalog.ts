export type DemoProtocol = 'tRPC' | 'Connect' | 'gRPC-web';

export type DemoCallId = 'trpc-batch' | 'trpc-stream' | 'connect-binary' | 'grpc-web-error';

export type DemoCall = { id: DemoCallId; protocol: DemoProtocol; label: string; procedure: string };

export const demoCalls: DemoCall[] = [
  { id: 'trpc-batch', protocol: 'tRPC', label: 'Batch of three queries', procedure: 'health, user.byId, team.list' },
  { id: 'trpc-stream', protocol: 'tRPC', label: 'Streamed batch', procedure: 'team.report, user.byId' },
  { id: 'connect-binary', protocol: 'Connect', label: 'Binary protobuf', procedure: 'UserService/GetUser' },
  { id: 'grpc-web-error', protocol: 'gRPC-web', label: 'Error with details', procedure: 'UserService/GetUser' },
];
