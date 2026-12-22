import type { MetadataRoute } from 'next';
import { blogSource, changelogSource, source } from '@/lib/source';
import { siteUrl } from '@/lib/shared';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: siteUrl },
    { url: `${siteUrl}/changelog` },
    { url: `${siteUrl}/blog` },
    ...changelogSource.getPages().map((page) => ({ url: `${siteUrl}/changelog/${page.data.version}`, lastModified: page.data.date })),
    ...blogSource.getPages().map((page) => ({ url: `${siteUrl}${page.url}`, lastModified: page.data.date })),
    ...source.getPages().map((page) => ({ url: `${siteUrl}${page.url}` })),
  ];
}
