import type { Registry } from '@bufbuild/protobuf';
import { useState, type KeyboardEvent } from 'react';
import type { Call, RawRequest } from '@/lib/call';
import { replayScript, withInput } from '@/lib/replay';

type Props = { req: RawRequest; call?: Call; index: number; registry?: Registry };

const editedOrError = (req: RawRequest, call: Call, index: number, input: unknown, registry?: Registry) => {
  try {
    return withInput(req, call, index, input, registry);
  } catch (e) {
    return e instanceof Error ? e : new Error(String(e));
  }
};

export function Replay({ req, call, index, registry }: Props) {
  const [draft, setDraft] = useState<string>();
  const [note, setNote] = useState('');
  const editable = call !== undefined && editedOrError(req, call, index, call.input, registry) !== null;

  const send = (target: RawRequest) =>
    chrome.devtools.inspectedWindow.eval(replayScript(target), (_, error) =>
      setNote(
        error?.isError || error?.isException
          ? `Not sent: ${String(error.value ?? error.description)}`
          : 'Sent from the inspected page. The response shows up in the list when it finishes.',
      ),
    );

  const sendDraft = () => {
    if (!call || draft === undefined) return;
    let input: unknown;
    try {
      input = draft.trim() ? JSON.parse(draft) : undefined;
    } catch (e) {
      setNote(`The input isn't valid JSON. ${e instanceof Error ? e.message : ''}`);
      return;
    }
    const target = editedOrError(req, call, index, input, registry);
    if (target instanceof Error) {
      setNote(`The input doesn't fit the schema. ${target.message}`);
      return;
    }
    if (!target) return;
    send(target);
    setDraft(undefined);
  };

  const onEditorKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      setDraft(undefined);
    }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) sendDraft();
  };

  return (
    <>
      <div className="segmented" role="group" aria-label="Send again">
        <span className="segmented-label">Send</span>
        <button type="button" title="Send this request again from the inspected page, so its cookies apply" onClick={() => send(req)}>
          Again
        </button>
        {editable && (
          <button
            type="button"
            aria-pressed={draft !== undefined}
            title="Change the input, then send it as a new request"
            onClick={() => setDraft(draft === undefined ? JSON.stringify(call.input ?? null, null, 2) : undefined)}
          >
            Edit
          </button>
        )}
      </div>
      {draft !== undefined && (
        <div className="replay-editor">
          <textarea
            aria-label="Input to send"
            spellCheck={false}
            autoFocus
            value={draft}
            rows={Math.min(14, draft.split('\n').length + 1)}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onEditorKey}
          />
          <div className="replay-buttons">
            <button type="button" className="tool primary" onClick={sendDraft} title="Send (Ctrl or Cmd + Enter)">
              Send
            </button>
            <button type="button" className="tool" onClick={() => setDraft(undefined)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {note && <p className="replay-note">{note}</p>}
    </>
  );
}
