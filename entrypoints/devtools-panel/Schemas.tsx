import { useEffect, useRef, useState, type DragEvent } from 'react';
import type { SchemaSource } from '@/lib/schema';

const ACCEPT = '.proto,.binpb,.pb,.desc,.protoset';

function toBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let at = 0; at < bytes.length; at += 0x8000) binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return btoa(binary);
}

const readSource = async (file: File): Promise<SchemaSource> =>
  file.name.endsWith('.proto') ? { name: file.name, text: await file.text() } : { name: file.name, base64: toBase64(await file.arrayBuffer()) };

type Props = {
  open: boolean;
  sources: SchemaSource[];
  services: Record<string, string[]>;
  error: string;
  onAdd: (sources: SchemaSource[]) => void;
  onRemove: (name: string) => void;
  onClose: () => void;
};

export function Schemas({ open, sources, services, error, onAdd, onRemove, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [over, setOver] = useState(false);

  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    if (!open && dialog.current?.open) dialog.current.close();
  }, [open]);

  const add = async (files: FileList | null) => {
    if (files?.length) onAdd(await Promise.all([...files].map(readSource)));
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    void add(e.dataTransfer.files);
  };

  return (
    <dialog ref={dialog} className="schemas" aria-labelledby="schemas-title" onClose={onClose}>
      <div className="schemas-head">
        <h2 id="schemas-title">Schemas</h2>
        <button type="button" className="tool close" aria-label="Close schemas" onClick={onClose}>
          ×
        </button>
      </div>
      <p className="muted">
        With a schema, gRPC-web and Connect calls show field names, enums and timestamps instead of numbered guesses. Add every
        .proto the services import at once, or one descriptor set from <code>buf build -o schema.binpb</code>. Schemas are kept in
        this browser only.
      </p>
      <label
        className="dropzone"
        data-over={over || undefined}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
      >
        <input
          type="file"
          multiple
          accept={ACCEPT}
          onChange={(e) => {
            void add(e.target.files);
            e.target.value = '';
          }}
        />
        <strong>Choose files</strong> or drop them here
        <span className="muted">.proto, .binpb, .pb, .desc</span>
      </label>
      {error && (
        <p className="schemas-error" role="alert">
          {error}
        </p>
      )}
      {sources.length > 0 && (
        <ul className="schemas-list">
          {sources.map(({ name }) => (
            <li key={name}>
              <span className="schemas-name">{name}</span>
              <span className="muted schemas-services">{services[name]?.length ? services[name].join(', ') : 'No services, only types'}</span>
              <button type="button" className="tool" onClick={() => onRemove(name)} aria-label={`Remove ${name}`}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </dialog>
  );
}
