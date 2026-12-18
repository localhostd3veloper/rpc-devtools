'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { EASE_OUT_EXPO } from './motion-tokens';
import { Segmented } from './segmented';

type StopId = 'trpc' | 'connect' | 'grpc-web' | 'send';

type Stop = {
  id: StopId;
  label: string;
  caption: string;
  src: string;
  alt: string;
  height: number;
};

const SHOT_WIDTH = 2560;

const stops: Stop[] = [
  {
    id: 'trpc',
    label: 'tRPC',
    caption:
      'v10 and v11 batches split into one row per procedure, streamed or not. superjson Dates, Maps, Sets and BigInts show as values, and error envelopes show their code.',
    src: '/screenshots/trpc-batch-dark.png',
    alt: 'A tRPC batch split into three rows, with the decoded output of team.list',
    height: 1240,
  },
  {
    id: 'connect',
    label: 'Connect',
    caption:
      'Binary protobuf is read straight from the wire, before you add a schema. Field numbers are exact and types are guessed, so the call is tagged inferred. JSON, GET and server streams too.',
    src: '/screenshots/connect-inferred-dark.png',
    alt: 'A binary Connect call decoded without a schema, tagged inferred',
    height: 1440,
  },
  {
    id: 'grpc-web',
    label: 'gRPC-web',
    caption:
      'A call that fails behind an HTTP 200 still shows as an error, with the code, message and details from its trailers. Binary, text and JSON modes.',
    src: '/screenshots/grpc-web-error-dark.png',
    alt: 'A gRPC-web call that returned HTTP 200 with NOT_FOUND in its trailers',
    height: 1040,
  },
  {
    id: 'send',
    label: 'Send again',
    caption: 'Repeat a call from the page with its cookies, or edit the input as JSON first. With a schema loaded, binary calls are re-encoded for you.',
    src: '/screenshots/connect-edit-dark.png',
    alt: 'Send › Edit open on a binary Connect call, with the id changed from 7 to 2 and field names from the loaded schema',
    height: 1440,
  },
];

const TOUR_PANEL_ID = 'tour-panel';

export function Tour() {
  const [activeId, setActiveId] = useState<StopId>('trpc');
  const active = stops.find((stop) => stop.id === activeId) ?? stops[0];

  return (
    <div>
      <Segmented
        label="Panel tour"
        options={stops.map((stop) => ({ value: stop.id, label: stop.label, tabId: `tour-tab-${stop.id}` }))}
        value={activeId}
        onChange={setActiveId}
        controls={TOUR_PANEL_ID}
      />
      <AnimatePresence mode="wait" initial={false}>
        <motion.figure
          key={active.id}
          id={TOUR_PANEL_ID}
          role="tabpanel"
          aria-labelledby={`tour-tab-${active.id}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
        >
          <figcaption className="mt-5 mb-6 min-h-[3.2em] max-w-[68ch] text-pretty text-dim">{active.caption}</figcaption>
          <div className="overflow-x-auto overscroll-x-contain rounded-card border border-line bg-shot shadow-float md:overflow-hidden">
            <img
              src={active.src}
              alt={active.alt}
              width={SHOT_WIDTH}
              height={active.height}
              decoding="async"
              className="block h-auto w-240 max-w-none md:w-full md:max-w-full"
            />
          </div>
        </motion.figure>
      </AnimatePresence>
    </div>
  );
}
