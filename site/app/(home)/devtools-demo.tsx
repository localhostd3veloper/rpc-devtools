'use client';

import { motion, useInView } from 'motion/react';
import { useRef, useState } from 'react';
import { Mark } from '@/components/mark';
import { cn } from '@/lib/cn';
import { CallDetail } from './call-detail';
import { CallList } from './call-list';
import { INITIAL_CALL_INDEX, demoCalls } from './demo-data';
import { DemoPointer } from './demo-pointer';
import { EASE_OUT_EXPO, SNAP_SPRING } from './motion-tokens';
import { NetworkPane } from './network-pane';

type Tab = 'network' | 'rpc';

const QUIET_TABS = ['Elements', 'Console', 'Sources'];

const paneVisibility = {
  shown: { opacity: 1, filter: 'blur(0px)' },
  hidden: { opacity: 0, filter: 'blur(4px)' },
};

const TAB_CLASS = 'relative inline-flex items-center gap-1.5 px-3 whitespace-nowrap';

export function DevtoolsDemo() {
  const frameRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(frameRef, { once: true, amount: 0.35 });
  const [tab, setTab] = useState<Tab>('network');
  const [isIntroPending, setIsIntroPending] = useState(true);
  const [selectedIndex, setSelectedIndex] = useState(INITIAL_CALL_INDEX);
  const isRpc = tab === 'rpc';

  function chooseTab(next: Tab) {
    setIsIntroPending(false);
    setTab(next);
  }

  function finishIntro() {
    if (!isIntroPending) return;
    setIsIntroPending(false);
    setTab('rpc');
  }

  function tabButton(value: Tab, label: React.ReactNode) {
    const isActive = tab === value;

    return (
      <button
        type="button"
        role="tab"
        id={`demo-tab-${value}`}
        aria-selected={isActive}
        aria-controls={`demo-pane-${value}`}
        onClick={() => chooseTab(value)}
        className={cn(
          TAB_CLASS,
          'cursor-pointer text-ash transition-colors hover:text-bone focus-visible:rounded-md focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-signal',
          isActive && 'text-bone',
        )}
      >
        {label}
        {isActive && <motion.span layoutId="demo-tab-underline" transition={SNAP_SPRING} className="absolute inset-x-2 bottom-0 h-0.5 rounded-t-sm bg-signal" />}
        {value === 'rpc' && isIntroPending && <DemoPointer isPlaying={isInView} onClicked={finishIntro} />}
      </button>
    );
  }

  return (
    <div ref={frameRef} className="mt-10 overflow-hidden rounded-xl border border-line bg-graphite text-[12.5px] leading-[1.4] text-bone shadow-float md:mt-14">
      <div role="tablist" aria-label="DevTools panels" className="flex h-9.5 overflow-hidden border-b border-line bg-strip px-2">
        {QUIET_TABS.map((name, index) => (
          <span key={name} aria-hidden="true" className={cn(TAB_CLASS, 'text-ash', index > 1 && 'hidden md:inline-flex')}>
            {name}
          </span>
        ))}
        {tabButton('network', 'Network')}
        {tabButton(
          'rpc',
          <>
            <Mark size={13} />
            RPC
          </>,
        )}
      </div>

      <div className="grid h-125 md:h-90">
        <motion.div
          id="demo-pane-network"
          role="tabpanel"
          aria-labelledby="demo-tab-network"
          inert={isRpc}
          initial={false}
          animate={isRpc ? 'hidden' : 'shown'}
          variants={paneVisibility}
          transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
          className="[grid-area:1/1] min-h-0"
        >
          <NetworkPane />
        </motion.div>

        <motion.div
          id="demo-pane-rpc"
          role="tabpanel"
          aria-labelledby="demo-tab-rpc"
          inert={!isRpc}
          initial={false}
          animate={isRpc ? 'shown' : 'hidden'}
          variants={paneVisibility}
          transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
          className="grid min-h-0 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] [grid-area:1/1] md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:grid-rows-1"
        >
          <CallList isOpen={isRpc} selectedIndex={selectedIndex} onSelect={setSelectedIndex} />
          <CallDetail call={demoCalls[selectedIndex]} replayKey={isRpc ? String(selectedIndex) : 'hidden'} />
        </motion.div>
      </div>
    </div>
  );
}
