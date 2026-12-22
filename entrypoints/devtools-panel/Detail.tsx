import type { Registry } from '@bufbuild/protobuf';
import { DecodedCall, RawExchange } from './CallBody';
import { Compare } from './Compare';
import { DetailHead } from './DetailHead';
import type { Row } from './rows';
import { Timing } from './Timing';

type Props = {
  row: Row;
  reveal: boolean;
  raw: boolean;
  onRaw: (raw: boolean) => void;
  onClose: () => void;
  onSchemas: () => void;
  pinned?: Row;
  onPin: () => void;
  onShowPinned: () => void;
  registry: Registry;
};

export function Detail({ row, reveal, raw, onRaw, onClose, onSchemas, pinned, onPin, onShowPinned, registry }: Props) {
  const isPinned = pinned?.id === row.id;
  const { call, req } = row;
  return (
    <>
      <DetailHead row={row} reveal={reveal} raw={raw} onRaw={onRaw} onClose={onClose} isPinned={isPinned} onPin={onPin} registry={registry} />
      {pinned && !isPinned && <Compare pinned={pinned} row={row} reveal={reveal} onShow={onShowPinned} />}
      {call && !raw ? <DecodedCall call={call} req={req} reveal={reveal} onSchemas={onSchemas} /> : <RawExchange req={req} reveal={reveal} />}
      {row.timings && <Timing timings={row.timings} />}
    </>
  );
}
