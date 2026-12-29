import { createGetUrl } from 'fumadocs-core/source';

export const appName = 'RPC Devtools';
export const siteUrl = 'https://rpc-devtools.pages.dev';
export const docsRoute = '/docs';

export const gitConfig = {
  user: 'localhostd3veloper',
  repo: 'rpc-devtools',
  branch: 'main',
};

export const repoUrl = `https://github.com/${gitConfig.user}/${gitConfig.repo}`;
export const downloadUrl = `${repoUrl}/releases/latest`;
export const chromeStoreUrl = 'https://chromewebstore.google.com/detail/rpc-devtools/pehgkbgablllgkhhhpccnldejefifpgg';
export const firefoxStoreUrl = 'https://addons.mozilla.org/firefox/addon/rpc-devtools/';
export const docsImageRoute = '/og/docs';

const getImageUrl = createGetUrl(docsImageRoute);

export function getPageImageUrl(page: { slugs: string[]; locale?: string }) {
  const segments = [...page.slugs, 'image.png'];

  return { segments, url: getImageUrl(segments, page.locale) };
}
