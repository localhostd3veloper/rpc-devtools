export const DEMO_DURATION_SECONDS = 30;

export const DEMO_CHAPTERS = [
  { startSeconds: 0, title: 'tRPC batches' },
  { startSeconds: 10, title: 'Protobuf' },
  { startSeconds: 18.5, title: 'Hidden errors' },
  { startSeconds: 22.5, title: 'Live streams' },
];

export function chapterAt(seconds: number) {
  return DEMO_CHAPTERS.findLast((chapter) => chapter.startSeconds <= seconds) ?? DEMO_CHAPTERS[0];
}

export function formatClock(seconds: number) {
  const wholeSeconds = Math.floor(seconds);
  return `${Math.floor(wholeSeconds / 60)}:${String(wholeSeconds % 60).padStart(2, '0')}`;
}
