import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getMDXComponents } from '@/components/mdx';
import { blogSource } from '@/lib/source';
import { appName, siteUrl } from '@/lib/shared';
import { formatPostDate } from '../post-date';

export default async function Page(props: PageProps<'/blog/[slug]'>) {
  const { slug } = await props.params;
  const post = blogSource.getPage([slug]);
  if (!post) notFound();

  const MDX = post.data.body;
  const publishedAt = new Date(post.data.date).toISOString();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.data.title,
    description: post.data.description,
    datePublished: publishedAt,
    image: `${siteUrl}${post.data.image}`,
    url: `${siteUrl}${post.url}`,
    publisher: { '@type': 'Organization', name: appName, url: siteUrl },
  };

  return (
    <article className="mx-auto w-full max-w-[760px] px-4 py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <time dateTime={publishedAt} className="text-sm text-ash">
        {formatPostDate(post.data.date)}
      </time>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-balance">{post.data.title}</h1>
      <p className="mt-4 text-lg text-pretty text-dim">{post.data.description}</p>
      <div className="prose mt-10 border-t border-line pt-10 [&_img]:rounded-card [&_img]:border [&_img]:border-line">
        <MDX components={getMDXComponents()} />
      </div>
    </article>
  );
}

export function generateStaticParams() {
  return blogSource.getPages().map((post) => ({ slug: post.slugs[0] }));
}

export async function generateMetadata(props: PageProps<'/blog/[slug]'>): Promise<Metadata> {
  const { slug } = await props.params;
  const post = blogSource.getPage([slug]);
  if (!post) notFound();

  return {
    title: post.data.title,
    description: post.data.description,
    alternates: { canonical: post.url },
    openGraph: {
      type: 'article',
      url: post.url,
      title: post.data.title,
      description: post.data.description,
      publishedTime: new Date(post.data.date).toISOString(),
      images: post.data.image,
    },
  };
}
