import type { MetadataRoute } from 'next';
import { blogSource, source } from '@/lib/source';
import { siteUrl } from '@/lib/shared';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: siteUrl },
    { url: `${siteUrl}/changelog` },
    { url: `${siteUrl}/blog` },
    ...blogSource.getPages().map((page) => ({ url: `${siteUrl}${page.url}`, lastModified: page.data.date })),
    ...source.getPages().map((page) => ({ url: `${siteUrl}${page.url}` })),
  ];
}
