import type { Registry } from '@bufbuild/protobuf';
import type { Call, RawRequest } from '@/lib/call';
import { replayScript, withInput } from '@/lib/replay';
import type { Row } from './rows';

export const editedOrError = (req: RawRequest, call: Call, index: number, input: unknown, registry?: Registry) => {
  try {
    return withInput(req, call, index, input, registry);
  } catch (e) {
    return e instanceof Error ? e : new Error(String(e));
  }
};

export const batchIndexOf = (row: Row) => row.batch?.index ?? 0;

export const canSend = (row: Row) => !row.call?.transport;

export const canEdit = (row: Row, registry?: Registry) =>
  canSend(row) && row.call !== undefined && editedOrError(row.req, row.call, batchIndexOf(row), row.call.input, registry) !== null;

export const sendFromPage = (req: RawRequest, onResult: (note: string) => void) =>
  chrome.devtools.inspectedWindow.eval(replayScript(req), (_, error) =>
    onResult(
      error?.isError || error?.isException
        ? `Not sent: ${String(error.value ?? error.description)}`
        : 'Sent from the inspected page. The response shows up in the list when it finishes.',
    ),
  );
