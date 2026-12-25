import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { StreamEvent } from '@/lib/call';
import { redact } from '@/lib/redact';
import { Value } from './Json';
import { duration } from './rows';

const PREVIEW_LENGTH = 240;

const preview = (data: unknown, reveal: boolean) => (JSON.stringify(reveal ? data : redact(data)) ?? 'No data').slice(0, PREVIEW_LENGTH);

type Props = { event: StreamEvent; previousAt?: number; position: number; label: string; reveal: boolean; defaultOpen: boolean };

export function EventItem({ event, previousAt, position, label, reveal, defaultOpen }: Props) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const gapTitle = event.at !== undefined && previousAt !== undefined ? `${duration(event.at - previousAt)} after the one before` : undefined;
  return (
    <li>
      <details className="event" open={isOpen} onToggle={(e) => setIsOpen(e.currentTarget.open)}>
        <summary>
          <ChevronRight className="event-chevron" size={12} aria-hidden="true" />
          <span className="event-position">{position}</span>
          {event.at !== undefined && (
            <span className="event-at" title={gapTitle}>
              +{duration(event.at)}
            </span>
          )}
          {event.id && <code title="Tracked event id">id {event.id}</code>}
          <span className="event-preview">{!isOpen && preview(event.data, reveal)}</span>
        </summary>
        {isOpen && <Value value={event.data} label={`${label} ${position}`} reveal={reveal} />}
      </details>
    </li>
  );
}
