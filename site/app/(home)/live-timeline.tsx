'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { cn } from '@/lib/cn';
import { EASE_OUT_EXPO } from './motion-tokens';

type Status = 'OK' | 'Waiting';

type Row = { scope: string; leaf: string; status: Status };

type Moment = { at: string; note: string; rows: Row[] };

const SLOW_ROW = 'team.report';

const moments: Moment[] = [
  {
    at: '3 ms',
    note: 'user.byId is back. team.report is still running on the server.',
    rows: [
      { scope: 'team.', leaf: 'report', status: 'Waiting' },
      { scope: 'user.', leaf: 'byId', status: 'OK' },
    ],
  },
  {
    at: '404 ms',
    note: 'team.report fills in. Chrome drops this body once the link cancels the request, so without Live it never shows.',
    rows: [
      { scope: 'team.', leaf: 'report', status: 'OK' },
      { scope: 'user.', leaf: 'byId', status: 'OK' },
    ],
  },
];

const TIMELINE_DRAW_S = 0.9;

function StatusLabel({ status }: { status: Status }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={status}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.25 }}
        className={cn('text-dim', status === 'Waiting' && 'text-signal')}
      >
        {status}
      </motion.span>
    </AnimatePresence>
  );
}

export function LiveTimeline() {
  const [hasArrived, setHasArrived] = useState(false);

  function statusAt(momentIndex: number, row: Row): Status {
    const isLastMoment = momentIndex === moments.length - 1;
    if (isLastMoment && `${row.scope}${row.leaf}` === SLOW_ROW && !hasArrived) return 'Waiting';
    return row.status;
  }

  return (
    <motion.ol
      aria-label="One streamed tRPC batch, as Live shows it"
      initial="pending"
      whileInView="drawn"
      viewport={{ once: true, amount: 0.5 }}
      className="relative m-0 grid list-none grid-cols-1 gap-7 p-0 md:grid-cols-2 md:gap-5"
    >
      <motion.span
        aria-hidden="true"
        variants={{ pending: { scaleX: 0 }, drawn: { scaleX: 1, transition: { duration: TIMELINE_DRAW_S, ease: EASE_OUT_EXPO } } }}
        className="absolute inset-x-0 top-0 hidden h-px origin-left bg-line md:block"
      />
      {moments.map((moment, momentIndex) => (
        <motion.li
          key={moment.at}
          variants={{
            pending: { opacity: momentIndex === 0 ? 1 : 0.35 },
            drawn: { opacity: 1, transition: { delay: momentIndex * TIMELINE_DRAW_S * 0.7, duration: 0.4 } },
          }}
          onAnimationComplete={(definition) => definition === 'drawn' && momentIndex === moments.length - 1 && setHasArrived(true)}
          className="relative md:pt-4.5 md:before:absolute md:before:-top-1.25 md:before:left-0 md:before:h-2.25 md:before:w-px md:before:bg-ash"
        >
          <span className="mb-3.5 block font-mono text-[13px] font-semibold text-bone">{moment.at}</span>
          <div className="overflow-hidden rounded-card border border-line bg-graphite">
            {moment.rows.map((row) => (
              <div key={row.leaf} className="flex justify-between gap-3 border-rule px-3.5 py-2.25 font-mono text-[13px] not-first:border-t">
                <span className="text-ash">
                  {row.scope}
                  <span className="text-trpc">{row.leaf}</span>
                </span>
                <StatusLabel status={statusAt(momentIndex, row)} />
              </div>
            ))}
          </div>
          <p className="mt-3.5 max-w-copy text-[15px] text-pretty text-dim">{moment.note}</p>
        </motion.li>
      ))}
    </motion.ol>
  );
}
