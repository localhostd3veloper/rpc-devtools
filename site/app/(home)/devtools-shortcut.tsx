'use client';

import { useSyncExternalStore } from 'react';
import { cn } from '@/lib/cn';

const APPLE_PLATFORM = /Mac|iPhone|iPad/i;

const subscribeToNothing = () => () => {};
const readIsApplePlatform = () => APPLE_PLATFORM.test(navigator.platform);
const assumeOtherPlatform = () => false;

function Keys({ keys }: { keys: string[] }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      {keys.map((key) => (
        <kbd key={key} className="rounded-[5px] border border-line bg-graphite px-1.5 py-px font-mono text-[0.85em] text-bone">
          {key}
        </kbd>
      ))}
    </span>
  );
}

export function DevtoolsShortcut({ className }: { className?: string }) {
  const isApplePlatform = useSyncExternalStore(subscribeToNothing, readIsApplePlatform, assumeOtherPlatform);

  if (isApplePlatform) {
    return (
      <span className={cn(className)}>
        <Keys keys={['⌥', '⌘', 'I']} />
      </span>
    );
  }

  return (
    <span className={cn(className)}>
      <Keys keys={['Ctrl', 'Shift', 'I']} /> or <Keys keys={['F12']} />
    </span>
  );
}
