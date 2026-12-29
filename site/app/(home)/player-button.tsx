import { cn } from '@/lib/cn';

const ICON_PATHS = {
  play: 'M8 5v14l11-7z',
  pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
  sound: 'M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05A4.5 4.5 0 0 0 16.5 12z',
  muted: 'M3 9v6h4l5 5V4L7 9H3zM21.5 9.9l-1.4-1.4-2.1 2.1-2.1-2.1-1.4 1.4 2.1 2.1-2.1 2.1 1.4 1.4 2.1-2.1 2.1 2.1 1.4-1.4-2.1-2.1z',
  captions: 'M19 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm-8 7H9.5v-.5h-2v3h2V13H11v1a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1zm7 0h-1.5v-.5h-2v3h2V13H18v1a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1z',
  expand: 'M5 14H3v7h7v-2H5v-5zM3 10h2V5h5V3H3v7zm16 9h-5v2h7v-7h-2v5zM14 3v2h5v5h2V3h-7z',
  shrink: 'M3 16h5v5h2v-7H3v2zm5-8H3v2h7V3H8v5zm6 13h2v-5h5v-2h-7v7zm2-13V3h-2v7h7V8h-5z',
};

export function PlayerButton({
  icon,
  label,
  isPressed,
  onClick,
  className,
}: {
  icon: keyof typeof ICON_PATHS;
  label: string;
  isPressed?: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={isPressed}
      onClick={onClick}
      className={cn(
        'grid size-11 shrink-0 cursor-pointer place-items-center rounded-md text-bone transition-colors hover:text-signal focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal motion-reduce:transition-none',
        isPressed && 'text-signal',
        className,
      )}
    >
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-[55%]">
        <path d={ICON_PATHS[icon]} />
      </svg>
    </button>
  );
}
