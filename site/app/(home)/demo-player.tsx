'use client';

import { cn } from '@/lib/cn';
import { chapterAt, DEMO_CHAPTERS, DEMO_DURATION_SECONDS, formatClock } from './demo-chapters';
import { PlayerButton } from './player-button';
import { PlayerScrubber } from './player-scrubber';
import { useVideoPlayer } from './use-video-player';

const SEEK_STEP_SECONDS = 5;

export function DemoPlayer({ describedBy, className }: { describedBy: string; className?: string }) {
  const player = useVideoPlayer(DEMO_DURATION_SECONDS);
  const activeChapter = chapterAt(player.currentSeconds);

  function handleSurfaceClick() {
    const isRevealingByTouch = player.isResting && !window.matchMedia('(hover: hover)').matches;
    if (!isRevealingByTouch) player.togglePlay();
  }

  function handleFirstPlay() {
    player.togglePlay();
    player.frameRef.current?.focus();
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    player.wake();

    switch (event.key) {
      case 'ArrowLeft':
        event.preventDefault();
        return player.seek(player.currentSeconds - SEEK_STEP_SECONDS);
      case 'ArrowRight':
        event.preventDefault();
        return player.seek(player.currentSeconds + SEEK_STEP_SECONDS);
      case 'k':
        return player.togglePlay();
      case 'm':
        return player.toggleMute();
      case 'c':
        return player.toggleSubtitles();
      case 'f':
        return player.toggleFullscreen();
    }
  }

  return (
    <div className={className}>
      <div
        ref={player.frameRef}
        role="group"
        tabIndex={-1}
        aria-label="RPC Devtools demo video"
        aria-describedby={describedBy}
        onKeyDown={handleKeyDown}
        onClick={player.wake}
        onPointerMove={(event) => event.pointerType === 'mouse' && player.wake()}
        className={cn(
          'group relative aspect-video overflow-hidden bg-ink outline-none',
          !player.isFullscreen && 'rounded-xl border border-line shadow-float',
          player.isResting && 'cursor-none',
        )}
      >
        <video
          ref={player.videoRef}
          {...player.videoEvents}
          onClick={handleSurfaceClick}
          src="/demo.mp4"
          poster="/demo-poster.jpg"
          width={1920}
          height={1080}
          playsInline
          preload="none"
          className="size-full object-contain [&::cue]:bg-ink/85 [&::cue]:font-sans [&::cue]:text-bone max-md:[&::cue]:text-sm"
        >
          <track kind="captions" src="/demo.vtt" srcLang="en" label="English" />
        </video>

        {!player.hasStarted && (
          <PlayerButton
            icon="play"
            label="Play the demo, 30 seconds"
            onClick={handleFirstPlay}
            className="absolute bottom-[8%] left-[5.4%] size-16 rounded-full bg-signal text-ink shadow-float hover:bg-signal-hover hover:text-ink focus-visible:outline-offset-3 focus-visible:outline-bone md:size-20"
          />
        )}

        {player.isWaiting && !player.hasFailed && (
          <span
            role="status"
            aria-label="Loading video"
            className="pointer-events-none absolute inset-0 m-auto size-10 animate-spin rounded-full border-2 border-bone/25 border-t-signal motion-reduce:animate-none"
          />
        )}

        {player.hasFailed && (
          <p role="alert" className="absolute inset-0 grid place-items-center bg-ink/90 px-6 text-center text-dim">
            <span>
              The video did not load.{' '}
              <a href="/demo.mp4" className="text-signal underline underline-offset-4">
                Open the file
              </a>
            </span>
          </p>
        )}

        {player.hasStarted && !player.hasFailed && (
          <div
            className={cn(
              'pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-ink via-ink/80 to-transparent px-3 pt-8 pb-1 transition-opacity duration-200 motion-reduce:transition-none md:px-4 md:pb-2',
              player.isResting ? 'opacity-0 group-has-focus-visible:opacity-100' : '*:pointer-events-auto',
            )}
          >
            <PlayerScrubber currentSeconds={player.currentSeconds} isPlaying={player.isPlaying} onSeek={player.seek} className="mx-2" />
            <div className="flex items-center">
              <PlayerButton icon={player.isPlaying ? 'pause' : 'play'} label={player.isPlaying ? 'Pause' : 'Play'} onClick={player.togglePlay} />
              <span className="px-2 font-mono text-xs text-bone tabular-nums">
                {formatClock(player.currentSeconds)} / {formatClock(DEMO_DURATION_SECONDS)}
              </span>
              <span className="flex-1" />
              <PlayerButton icon="captions" label="Subtitles" isPressed={player.hasSubtitles} onClick={player.toggleSubtitles} />
              <PlayerButton icon={player.isMuted ? 'muted' : 'sound'} label={player.isMuted ? 'Unmute' : 'Mute'} onClick={player.toggleMute} />
              <PlayerButton
                icon={player.isFullscreen ? 'shrink' : 'expand'}
                label={player.isFullscreen ? 'Exit full screen' : 'Full screen'}
                onClick={player.toggleFullscreen}
              />
            </div>
          </div>
        )}
      </div>

      <ol className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
        {DEMO_CHAPTERS.map((chapter) => {
          const isCurrent = player.hasStarted && chapter === activeChapter;

          return (
            <li key={chapter.startSeconds}>
              <button
                type="button"
                aria-current={isCurrent || undefined}
                onClick={() => player.playFrom(chapter.startSeconds)}
                className={cn(
                  'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-3 text-left text-sm text-dim transition-colors hover:text-bone focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal motion-reduce:transition-none',
                  isCurrent && 'bg-signal/14 text-signal hover:text-signal',
                )}
              >
                <span className="font-mono text-xs tabular-nums">{formatClock(chapter.startSeconds)}</span>
                {chapter.title}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
