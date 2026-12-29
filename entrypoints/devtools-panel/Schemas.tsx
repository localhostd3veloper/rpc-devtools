import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { browser } from 'wxt/browser';
import { BSR_ORIGIN, fetchModule, parseModule } from '@/lib/bsr';
import { toBase64 } from '@/lib/envelope';
import type { SchemaSource } from '@/lib/schema';

const ACCEPT = '.proto,.binpb,.pb,.desc,.protoset';

const readSource = async (file: File): Promise<SchemaSource> =>
  file.name.endsWith('.proto') ? { name: file.name, text: await file.text() } : { name: file.name, base64: toBase64(new Uint8Array(await file.arrayBuffer())) };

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
  const [moduleName, setModuleName] = useState('');
  const [token, setToken] = useState('');
  const [fetching, setFetching] = useState(false);
  const [registryError, setRegistryError] = useState('');

  const fetchFromRegistry = (e: FormEvent) => {
    e.preventDefault();
    const ref = parseModule(moduleName);
    if (!ref) {
      setRegistryError('Enter a module as buf.build/owner/module, with :label or :commit after it for a version other than the default.');
      return;
    }
    setFetching(true);
    setRegistryError('');
    browser.permissions
      .request({ origins: [BSR_ORIGIN] })
      .then((granted) => {
        if (!granted) throw new Error('The panel needs access to buf.build to fetch a module.');
        return fetchModule(ref, token.trim());
      })
      .then((source) => {
        onAdd([source]);
        setModuleName('');
        setToken('');
      })
      .catch((err: unknown) =>
        setRegistryError(err instanceof TypeError ? `Couldn't reach buf.build. ${err.message}` : err instanceof Error ? err.message : String(err)),
      )
      .finally(() => setFetching(false));
  };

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
        <button type="button" className="tool icon close" aria-label="Close schemas" onClick={onClose}>
          <X size={14} />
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
      <form className="registry" onSubmit={fetchFromRegistry}>
        <h3>From the Buf Schema Registry</h3>
        <div className="registry-fields">
          <input
            type="text"
            className="filter"
            aria-label="Module"
            placeholder="buf.build/owner/module"
            spellCheck={false}
            value={moduleName}
            onChange={(e) => setModuleName(e.target.value)}
          />
          <input
            type="password"
            className="filter"
            aria-label="Token for private modules"
            placeholder="Token, for private modules"
            autoComplete="off"
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
          <button type="submit" className="tool primary" disabled={fetching || !moduleName.trim()}>
            {fetching ? 'Fetching…' : 'Fetch'}
          </button>
        </div>
        <p className="muted">
          Fetching sends the module name, and the token if you give one, to buf.build. The browser asks for access to buf.build
          the first time. The token is used for that request only and isn't saved. Fetch a module again to update it.
        </p>
        {registryError && (
          <p className="schemas-error" role="alert">
            {registryError}
          </p>
        )}
      </form>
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
