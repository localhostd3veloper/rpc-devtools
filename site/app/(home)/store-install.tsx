'use client';

import { useSyncExternalStore } from 'react';
import { cn } from '@/lib/cn';
import { chromeStoreUrl, firefoxStoreUrl } from '@/lib/shared';
import { ButtonLink } from './button-link';

const CHROME = { name: 'Chrome', alternateLabel: 'Chrome and Edge', logo: '/logos/chrome.svg', href: chromeStoreUrl };
const FIREFOX = { name: 'Firefox', alternateLabel: 'Firefox', logo: '/logos/firefox.svg', href: firefoxStoreUrl };

const subscribeToNothing = () => () => {};
const readIsFirefox = () => navigator.userAgent.includes('Firefox/');
const assumeChrome = () => false;

export function StoreInstall({ className }: { className?: string }) {
  const isFirefox = useSyncExternalStore(subscribeToNothing, readIsFirefox, assumeChrome);
  const [current, alternate] = isFirefox ? [FIREFOX, CHROME] : [CHROME, FIREFOX];

  return (
    <div className={cn('flex flex-wrap items-center gap-x-5 gap-y-1.5', className)}>
      <ButtonLink href={current.href}>
        <img src={current.logo} alt="" width={22} height={22} className="mr-3 size-5.5" />
        Add to {current.name}
      </ButtonLink>
      <p className="text-sm text-dim">
        Also for{' '}
        <a href={alternate.href} className="inline-block py-3 text-bone underline decoration-1 underline-offset-4 hover:decoration-2">
          {alternate.alternateLabel}
        </a>
      </p>
    </div>
  );
}
