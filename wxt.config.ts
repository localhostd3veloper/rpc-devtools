import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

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
  vite: () => ({ plugins: [tailwindcss()] }),
});
