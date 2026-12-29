import type { Registry } from '@bufbuild/protobuf';
import { DecodedInput, DecodedOutput, RawRequestBody, RawResponseBody } from './CallBody';
import { Compare } from './Compare';
import { DetailHead } from './DetailHead';
import { DetailPanes } from './DetailPanes';
import type { Row } from './rows';
import { Timing } from './Timing';
import type { Live } from './use-live';
import { viewFor, type View } from './views';

type Props = {
  row: Row;
  reveal: boolean;
  live: Live;
  wantedView: View;
  onView: (view: View) => void;
  onClose: () => void;
  onSchemas: () => void;
  pinned?: Row;
  onPin: () => void;
  onShowPinned: () => void;
  registry: Registry;
  editVersion: number;
};

export function Detail({ row, reveal, live, wantedView, onView, onClose, onSchemas, pinned, onPin, onShowPinned, registry, editVersion }: Props) {
  const isPinned = pinned?.id === row.id;
  const { call, req } = row;
  const view = viewFor(row, wantedView);
  const compare = pinned && !isPinned && <Compare pinned={pinned} row={row} reveal={reveal} onShow={onShowPinned} />;

  const body = () => {
    if (view === 'timing') return <Timing timings={row.timings} />;
    if (view === 'decoded' && call) {
      return (
        <DetailPanes
          key={view}
          requestLabel="Input"
          request={
            <>
              {compare}
              <DecodedInput call={call} reveal={reveal} onSchemas={onSchemas} />
            </>
          }
          responseLabel="Output"
          response={<DecodedOutput call={call} req={req} reveal={reveal} live={live} onSchemas={onSchemas} />}
        />
      );
    }
    return (
      <DetailPanes
        key={view}
        requestLabel="Request"
        request={
          <>
            {compare}
            <RawRequestBody req={req} reveal={reveal} />
          </>
        }
        responseLabel="Response"
        response={<RawResponseBody req={req} reveal={reveal} live={live} />}
      />
    );
  };

  return (
    <>
      <DetailHead row={row} reveal={reveal} view={view} onView={onView} onClose={onClose} isPinned={isPinned} onPin={onPin} registry={registry} editVersion={editVersion} />
      {body()}
    </>
  );
}
