import { useRef, useState, useSyncExternalStore } from 'react';

type WebkitVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

const IDLE_AFTER_MS = 2500;

function subscribeToFullscreen(onChange: () => void) {
  document.addEventListener('fullscreenchange', onChange);
  return () => document.removeEventListener('fullscreenchange', onChange);
}

export function useVideoPlayer(durationSeconds: number) {
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const idleTimerRef = useRef<number>(undefined);
  const [hasStarted, setHasStarted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isWaiting, setIsWaiting] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [hasSubtitles, setHasSubtitles] = useState(false);
  const [isIdle, setIsIdle] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [currentSeconds, setCurrentSeconds] = useState(0);
  const isFullscreen = useSyncExternalStore(
    subscribeToFullscreen,
    () => document.fullscreenElement !== null,
    () => false,
  );

  function wake() {
    setIsIdle(false);
    window.clearTimeout(idleTimerRef.current);
    idleTimerRef.current = window.setTimeout(() => setIsIdle(true), IDLE_AFTER_MS);
  }

  function play() {
    wake();
    setHasStarted(true);
    videoRef.current?.play().catch((error: DOMException) => {
      if (error.name !== 'AbortError') setHasFailed(true);
    });
  }

  function togglePlay() {
    if (videoRef.current?.paused) return play();
    videoRef.current?.pause();
  }

  function seek(seconds: number) {
    if (!videoRef.current) return;
    const targetSeconds = Math.min(Math.max(seconds, 0), durationSeconds);
    videoRef.current.currentTime = targetSeconds;
    setCurrentSeconds(targetSeconds);
  }

  function playFrom(seconds: number) {
    seek(seconds);
    play();
  }

  function toggleMute() {
    if (videoRef.current) videoRef.current.muted = !videoRef.current.muted;
  }

  function toggleSubtitles() {
    const track = videoRef.current?.textTracks[0];
    if (!track) return;
    track.mode = track.mode === 'showing' ? 'disabled' : 'showing';
    setHasSubtitles(track.mode === 'showing');
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) return void document.exitFullscreen();
    if (frameRef.current?.requestFullscreen) return void frameRef.current.requestFullscreen();
    (videoRef.current as WebkitVideo | null)?.webkitEnterFullscreen?.();
  }

  const videoEvents = {
    onLoadedMetadata: () => setHasSubtitles(videoRef.current?.textTracks[0]?.mode === 'showing'),
    onPlay: () => setIsPlaying(true),
    onPause: () => setIsPlaying(false),
    onWaiting: () => setIsWaiting(true),
    onPlaying: () => setIsWaiting(false),
    onCanPlay: () => setIsWaiting(false),
    onVolumeChange: () => setIsMuted(videoRef.current?.muted ?? false),
    onTimeUpdate: () => setCurrentSeconds(videoRef.current?.currentTime ?? 0),
    onError: () => setHasFailed(true),
  };

  return {
    frameRef,
    videoRef,
    videoEvents,
    hasStarted,
    hasFailed,
    isPlaying,
    isWaiting,
    isMuted,
    hasSubtitles,
    isFullscreen,
    isResting: isPlaying && isIdle,
    currentSeconds,
    wake,
    togglePlay,
    seek,
    playFrom,
    toggleMute,
    toggleSubtitles,
    toggleFullscreen,
  };
}
