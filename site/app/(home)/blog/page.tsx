import type { Metadata } from 'next';
import Link from 'next/link';
import { blogSource } from '@/lib/source';
import { appName } from '@/lib/shared';
import { formatPostDate } from './post-date';

export const metadata: Metadata = {
  title: 'Blog',
  description: `Writing about RPC protocols and debugging them, from the makers of ${appName}.`,
  alternates: { canonical: '/blog' },
};

export default function Page() {
  const posts = [...blogSource.getPages()].sort((a, b) => new Date(b.data.date).getTime() - new Date(a.data.date).getTime());

  return (
    <div className="mx-auto flex w-full max-w-[900px] flex-col gap-10 px-4 py-12">
      <h1 className="text-4xl font-bold tracking-tight">Blog</h1>
      <ul className="m-0 grid list-none gap-10 p-0">
        {posts.map((post) => (
          <li key={post.url}>
            <Link href={post.url} className="group grid gap-5 no-underline md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:items-center md:gap-8">
              <img src={post.data.image} alt="" width={1200} height={630} className="w-full rounded-card border border-line" />
              <div>
                <time dateTime={new Date(post.data.date).toISOString()} className="text-sm text-ash">
                  {formatPostDate(post.data.date)}
                </time>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-balance group-hover:text-signal">{post.data.title}</h2>
                <p className="mt-3 text-pretty text-dim">{post.data.description}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
