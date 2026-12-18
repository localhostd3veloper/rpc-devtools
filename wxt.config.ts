import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';
import type { Plugin } from 'vite';
import { BSR_ORIGIN } from './lib/bsr';

const CODEGEN = '\0protobufjs-codegen';
const LIVE_ORIGINS = '*://*/*';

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
  manifest: ({ browser, manifestVersion }) => ({
    name: 'RPC Devtools',
    permissions: ['scripting'],
    ...(manifestVersion === 2 ? { optional_permissions: [BSR_ORIGIN, LIVE_ORIGINS] } : { optional_host_permissions: [BSR_ORIGIN, LIVE_ORIGINS] }),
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
