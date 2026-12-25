import type { Registry } from '@bufbuild/protobuf';
import { Fragment, useEffect, useState } from 'react';
import { toCurl } from '@/lib/curl';
import { redactUrl } from '@/lib/redact';
import { asJson, forAi } from './call-text';
import { copyText } from './copy';
import { Replay } from './Replay';
import { duration, failed, isStillOpen, nameOf, shortUrl, statusOf, type Row } from './rows';

const COPIED_MS = 1500;

const VIEWS = [
  [false, 'Decoded', 'Show the decoded call'],
  [true, 'Raw', 'Show the request as it went over the wire'],
] as const;

function CopyButtons({ row, reveal }: { row: Row; reveal: boolean }) {
  const [copied, setCopied] = useState('');

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(''), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const formats = [
    ['AI', 'Copy for AI: a short summary to paste into a chat', () => forAi(row, reveal)],
    ['JSON', 'Copy the decoded call as JSON', () => asJson(row, reveal)],
    ['cURL', 'Copy the request as a cURL command', () => toCurl(row.req, reveal)],
  ] as const;

  return (
    <div className="segmented" role="group" aria-label="Copy">
      <span className="segmented-label">Copy</span>
      {formats
        .filter(([label]) => label !== 'cURL' || row.call?.transport !== 'websocket')
        .map(([label, title, text]) => (
          <button key={label} type="button" title={title} onClick={() => setCopied(copyText(text()) ? label : '')}>
            <span className="swap" data-on={copied === label}>
              <span>{label}</span>
              <span aria-hidden={copied !== label}>Copied</span>
            </span>
          </button>
        ))}
    </div>
  );
}

const statusClass = (row: Row) => {
  if (failed(row)) return 'status bad';
  return isStillOpen(row) ? 'status live' : 'status';
};

type Props = {
  row: Row;
  reveal: boolean;
  raw: boolean;
  onRaw: (raw: boolean) => void;
  onClose: () => void;
  isPinned: boolean;
  onPin: () => void;
  registry: Registry;
};

export function DetailHead({ row, reveal, raw, onRaw, onClose, isPinned, onPin, registry }: Props) {
  const { call, req } = row;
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
        <button type="button" className="tool close" aria-label="Close details" title="Close (Esc)" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="detail-actions">
        {call && (
          <div className="segmented" role="group" aria-label="View">
            {VIEWS.map(([value, label, title]) => (
              <button key={label} type="button" aria-pressed={raw === value} title={title} onClick={() => onRaw(value)}>
                {label}
              </button>
            ))}
          </div>
        )}
        <CopyButtons row={row} reveal={reveal} />
        <div className="segmented">
          <button type="button" aria-pressed={isPinned} onClick={onPin} title={isPinned ? 'Stop comparing against this call' : 'Pin this call, then select another to see what changed'}>
            {isPinned ? 'Pinned' : 'Pin'}
          </button>
        </div>
        {!call?.transport && <Replay key={row.id} req={req} call={call} index={row.batch?.index ?? 0} registry={registry} />}
      </div>
      <p className="meta">
        <span className={statusClass(row)}>
          {isStillOpen(row) && <span className="live-dot" aria-hidden="true" />}
          {statusOf(row)}
        </span>
        <span>
          {req.method} {row.httpStatus}
        </span>
        <span>{duration(row.time)}</span>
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
