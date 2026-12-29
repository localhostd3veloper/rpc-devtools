import type { Registry } from '@bufbuild/protobuf';
import { useState, type KeyboardEvent } from 'react';
import type { Call, RawRequest } from '@/lib/call';
import { ActionMenu } from './ActionMenu';
import { batchIndexOf, canEdit, editedOrError, sendFromPage } from './resend';
import type { Row } from './rows';

type Props = { row: Row; startsEditing: boolean; registry?: Registry };

const inputText = (call: Call | undefined) => JSON.stringify(call?.input ?? null, null, 2);

export function Replay({ row, startsEditing, registry }: Props) {
  const { req, call } = row;
  const isEditable = canEdit(row, registry);
  const [draft, setDraft] = useState(() => (startsEditing && isEditable ? inputText(call) : undefined));
  const [note, setNote] = useState('');

  const send = (target: RawRequest) => sendFromPage(target, setNote);

  const sendDraft = () => {
    if (!call || draft === undefined) return;
    let input: unknown;
    try {
      input = draft.trim() ? JSON.parse(draft) : undefined;
    } catch (e) {
      setNote(`The input isn't valid JSON. ${e instanceof Error ? e.message : ''}`);
      return;
    }
    const target = editedOrError(req, call, batchIndexOf(row), input, registry);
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
      <ActionMenu
        label="Send"
        title="Send this call again"
        actions={[
          { label: 'Again', title: 'Send this request again from the inspected page, so its cookies apply', onSelect: () => send(req) },
          ...(isEditable
            ? [{ label: 'Edit', title: 'Change the input, then send it as a new request', onSelect: () => setDraft(inputText(call)) }]
            : []),
        ]}
      />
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
