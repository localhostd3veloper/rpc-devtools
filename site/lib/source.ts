import { llms, loader } from 'fumadocs-core/source';
import { docsRoute } from './shared';
import { defineCollections, defineDocs } from 'fumadocs-mdx/macro';
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema';
import { z } from 'zod';

const docs = defineDocs({
  dir: 'content/docs',
  docs: {
    schema: pageSchema,
  },
  meta: {
    schema: metaSchema,
  },
});

const changelog = defineCollections({
  type: 'doc',
  dir: 'content/changelog',
  async: false,
  schema: pageSchema.extend({
    date: z.iso.date().or(z.iso.datetime()).or(z.date()),
    version: z.string(),
  }),
});

const blog = defineCollections({
  type: 'doc',
  dir: 'content/blog',
  async: false,
  schema: pageSchema.extend({
    date: z.iso.date().or(z.date()),
    image: z.string(),
  }),
});

export const source = loader({
  baseUrl: docsRoute,
  source: docs.toFumadocsSource(),
  plugins: [],
});

export const changelogSource = loader({
  baseUrl: '/changelog',
  source: changelog.toFumadocsSource(),
});

export const blogSource = loader({
  baseUrl: '/blog',
  source: blog.toFumadocsSource(),
});

export const docsLlms = llms(source, {
  renderPage: async (page) => `# ${page.data.title} (${page.url})

${await page.data.getText('processed')}`,
  renderUrl: (item) => (/^\/.*\.(md|txt)$/.test(item.url) ? `/llms.mdx${item.url}` : item.url),
});
