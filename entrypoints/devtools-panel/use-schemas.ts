import type { Registry } from '@bufbuild/protobuf';
import { useState } from 'react';
import { buildRegistry, type SchemaSource, type Schemas as Built } from '@/lib/schema';

const SCHEMAS_KEY = 'rpc-devtools:schemas';

function savedSchemas(): { sources: SchemaSource[]; built: Built } {
  try {
    const sources = JSON.parse(localStorage.getItem(SCHEMAS_KEY) ?? '[]') as SchemaSource[];
    return { sources, built: buildRegistry(sources) };
  } catch {
    return { sources: [], built: buildRegistry([]) };
  }
}

export function useSchemas() {
  const [schemas, setSchemas] = useState(savedSchemas);
  const [error, setError] = useState('');

  const update = (sources: SchemaSource[]): Registry | undefined => {
    let built: Built;
    try {
      built = buildRegistry(sources);
    } catch (e) {
      setError(`That schema didn't load: ${e instanceof Error ? e.message : String(e)}`);
      return;
    }
    setError('');
    setSchemas({ sources, built });
    try {
      localStorage.setItem(SCHEMAS_KEY, JSON.stringify(sources));
    } catch {
      setError('These schemas are too large to save, so they last only until DevTools closes.');
    }
    return built.registry;
  };

  const add = (added: SchemaSource[]) => update([...schemas.sources.filter((s) => !added.some((a) => a.name === s.name)), ...added]);
  const remove = (name: string) => update(schemas.sources.filter((s) => s.name !== name));

  return { sources: schemas.sources, built: schemas.built, error, clearError: () => setError(''), add, remove };
}
