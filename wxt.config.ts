import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: { name: 'RPC Devtools' },
  vite: () => ({ plugins: [tailwindcss()] }),
});
