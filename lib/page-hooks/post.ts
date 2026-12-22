import { LIVE_TAG, type LiveEvent } from '../live.ts';

export type Post = (event: LiveEvent) => void;
export type NextId = () => string;

export const postToRelay: Post = (event) => window.postMessage({ [LIVE_TAG]: event }, '*');

export function idSource(): NextId {
  let seq = 0;
  return () => `${Date.now().toString(36)}-${seq++}`;
}
