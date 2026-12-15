import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';
import type { Plugin } from 'vite';

const CODEGEN = '\0protobufjs-codegen';

// The panel only uses the protobufjs parser. Its code generator builds functions from strings,
// which store review flags as eval, so it is swapped for a stub that fails loudly if ever reached.
const noProtobufCodegen = (): Plugin => ({
  name: 'no-protobufjs-codegen',
  enforce: 'pre',
  resolveId: (source, importer) => (source === './util/codegen' && importer?.includes('protobufjs') ? CODEGEN : undefined),
  load: (id) => (id === CODEGEN ? `module.exports = function () { throw new Error('protobufjs code generation is disabled'); };` : undefined),
});

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: ({ browser }) => ({
    name: 'RPC Devtools',
    ...(browser === 'firefox' && {
      browser_specific_settings: {
        gecko: {
          id: 'rpc-devtools@localhostd3veloper.github.io',
          strict_min_version: '115.0',
          data_collection_permissions: { required: ['none'] },
        },
      },
    }),
  }),
  vite: () => ({ plugins: [noProtobufCodegen(), tailwindcss()] }),
});
