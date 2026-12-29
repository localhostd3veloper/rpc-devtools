import { cn } from '@/lib/cn';
import { chapterAt, DEMO_CHAPTERS, DEMO_DURATION_SECONDS, formatClock } from './demo-chapters';

const PLAYHEAD_MOTION = 'transition-transform duration-250 ease-linear peer-active:duration-0 motion-reduce:transition-none';

export function PlayerScrubber({
  currentSeconds,
  isPlaying,
  onSeek,
  className,
}: {
  currentSeconds: number;
  isPlaying: boolean;
  onSeek: (seconds: number) => void;
  className?: string;
}) {
  const playedPercent = (currentSeconds / DEMO_DURATION_SECONDS) * 100;

  return (
    <div className={cn('relative h-8', className)}>
      <input
        type="range"
        min={0}
        max={DEMO_DURATION_SECONDS}
        step={0.5}
        value={currentSeconds}
        onChange={(event) => onSeek(Number(event.target.value))}
        aria-label="Seek"
        aria-valuetext={`${formatClock(currentSeconds)} of ${formatClock(DEMO_DURATION_SECONDS)}, ${chapterAt(currentSeconds).title}`}
        className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0"
      />
      <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-bone/25 outline-offset-4 outline-signal peer-focus-visible:outline-2">
        <div
          className={cn('size-full origin-left bg-signal', isPlaying && PLAYHEAD_MOTION)}
          style={{ transform: `scaleX(${playedPercent / 100})` }}
        />
        {DEMO_CHAPTERS.slice(1).map((chapter) => (
          <span
            key={chapter.startSeconds}
            className="absolute inset-y-0 w-0.5 bg-ink"
            style={{ left: `${(chapter.startSeconds / DEMO_DURATION_SECONDS) * 100}%` }}
          />
        ))}
      </div>
      <div className={cn('absolute inset-0', isPlaying && PLAYHEAD_MOTION)} style={{ transform: `translateX(${playedPercent}%)` }}>
        <span className="absolute top-1/2 left-0 size-3 -translate-1/2 rounded-full bg-signal" />
      </div>
    </div>
  );
}
