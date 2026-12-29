import type { Registry } from '@bufbuild/protobuf';
import { Fragment, useEffect, useState } from 'react';
import { Pin, X } from 'lucide-react';
import { redactUrl } from '@/lib/redact';
import { ActionMenu } from './ActionMenu';
import { copyText } from './copy';
import { copyFormats } from './copy-formats';
import { Replay } from './Replay';
import { canSend } from './resend';
import { duration, failed, isStillOpen, nameOf, PROTOCOL, shortUrl, statusOf, type Row } from './rows';
import { viewsOf, type View } from './views';

const COPIED_MS = 1500;

const VIEW_TEXT: Record<View, { label: string; title: string }> = {
  decoded: { label: 'Decoded', title: 'Show the decoded call' },
  raw: { label: 'Raw', title: 'Show the request as it went over the wire' },
  timing: { label: 'Timing', title: 'Show where the time went' },
};

function CopyMenu({ row, reveal }: { row: Row; reveal: boolean }) {
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [isCopied]);

  const label = (
    <span className="swap" data-on={isCopied}>
      <span>Copy</span>
      <span aria-hidden={!isCopied}>Copied</span>
    </span>
  );

  return (
    <ActionMenu
      label={label}
      title="Copy this call"
      actions={copyFormats(row, reveal).map(({ label: format, title, text }) => ({ label: format, title, onSelect: () => setIsCopied(copyText(text())) }))}
    />
  );
}

const statusClass = (row: Row) => {
  if (failed(row)) return 'status bad';
  return isStillOpen(row) ? 'status live' : 'status';
};

type Props = {
  row: Row;
  reveal: boolean;
  view: View;
  onView: (view: View) => void;
  onClose: () => void;
  isPinned: boolean;
  onPin: () => void;
  registry: Registry;
  editVersion: number;
};

export function DetailHead({ row, reveal, view, onView, onClose, isPinned, onPin, registry, editVersion }: Props) {
  const { call, req } = row;
  const views = viewsOf(row);
  const status = statusOf(row);
  const isPlainHttpStatus = status === String(row.httpStatus);
  return (
    <div className="detail-head">
      <div className="detail-title">
        <h2>
          {nameOf(row)
            .split(/(?<=[./])/)
            .map((part, i) => (
              <Fragment key={i}>
                {part}
                <wbr />
              </Fragment>
            ))}
        </h2>
        <button
          type="button"
          className="tool icon pin"
          aria-label="Pin"
          aria-pressed={isPinned}
          onClick={onPin}
          title={isPinned ? 'Stop comparing against this call' : 'Pin this call, then select another to see what changed'}
        >
          <Pin size={14} />
        </button>
        <button type="button" className="tool icon close" aria-label="Close details" title="Close (Esc)" onClick={onClose}>
          <X size={14} />
        </button>
      </div>
      <div className="detail-actions">
        {views.length > 1 && (
          <div className="segmented" role="group" aria-label="View">
            {views.map((option) => (
              <button key={option} type="button" aria-pressed={view === option} title={VIEW_TEXT[option].title} onClick={() => onView(option)}>
                {VIEW_TEXT[option].label}
              </button>
            ))}
          </div>
        )}
        <CopyMenu row={row} reveal={reveal} />
        {canSend(row) && <Replay key={editVersion} row={row} startsEditing={editVersion > 0} registry={registry} />}
      </div>
      <p className="meta">
        {!isPlainHttpStatus && (
          <span className={statusClass(row)}>
            {isStillOpen(row) && <span className="live-dot" aria-hidden="true" />}
            {status}
          </span>
        )}
        <span className={isPlainHttpStatus ? statusClass(row) : undefined}>
          {req.method} {row.httpStatus}
        </span>
        <span>{duration(row.time)}</span>
        {call && <span>{PROTOCOL[call.protocol].label}</span>}
        {row.batch && (
          <span>
            {row.batch.index + 1} of {row.batch.size} in batch
          </span>
        )}
      </p>
      <p className="url" title={reveal ? req.url : redactUrl(req.url)}>
        {shortUrl(row, reveal)}
      </p>
    </div>
  );
}
