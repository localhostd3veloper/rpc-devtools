import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getMDXComponents } from '@/components/mdx';
import { changelogSource } from '@/lib/source';
import { appName } from '@/lib/shared';
import { formatPostDate } from '../../blog/post-date';

type Release = ReturnType<typeof changelogSource.getPages>[number];

const newestFirst = () => [...changelogSource.getPages()].sort((a, b) => new Date(b.data.date).getTime() - new Date(a.data.date).getTime());

function ReleaseLink({ release, label }: { release?: Release; label: string }) {
  if (!release) return <span />;
  return (
    <Link href={`/changelog/${release.data.version}`} className="group flex flex-col gap-1 rounded-card border border-line p-4 transition-colors hover:border-fd-primary">
      <span className="text-xs text-ash">{label}</span>
      <span className="font-mono text-sm font-medium group-hover:text-fd-primary">{release.data.version}</span>
    </Link>
  );
}

export default async function Page(props: PageProps<'/changelog/[version]'>) {
  const { version } = await props.params;
  const releases = newestFirst();
  const at = releases.findIndex((release) => release.data.version === version);
  const release = releases[at];
  if (!release) notFound();

  const MDX = release.data.body;
  return (
    <article className="mx-auto w-full max-w-[760px] px-4 py-12">
      <Link href={`/changelog#${version}`} className="text-sm text-ash hover:text-fd-primary">
        All releases
      </Link>
      <div className="mt-8 flex flex-wrap items-center gap-2">
        <time dateTime={new Date(release.data.date).toISOString()} className="text-sm text-ash">
          {formatPostDate(release.data.date)}
        </time>
        {at === 0 && <span className="rounded-md border border-line px-1.5 py-0.5 text-xs text-dim">Latest</span>}
      </div>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-balance">
        {appName} {version}
      </h1>
      {release.data.description && <p className="mt-4 text-lg text-pretty text-dim">{release.data.description}</p>}
      <div className="prose mt-10 border-t border-line pt-10">
        <MDX components={getMDXComponents()} />
      </div>
      <nav aria-label="Other releases" className="mt-12 grid grid-cols-2 gap-4 border-t border-line pt-8 [&>a:last-child]:text-right">
        <ReleaseLink release={releases[at + 1]} label="Previous release" />
        <ReleaseLink release={releases[at - 1]} label="Next release" />
      </nav>
    </article>
  );
}

export function generateStaticParams() {
  return changelogSource.getPages().map((release) => ({ version: release.data.version }));
}

export async function generateMetadata(props: PageProps<'/changelog/[version]'>): Promise<Metadata> {
  const { version } = await props.params;
  const release = changelogSource.getPages().find((page) => page.data.version === version);
  if (!release) notFound();

  const title = `${version} release notes`;
  return {
    title,
    description: release.data.description,
    alternates: { canonical: `/changelog/${version}` },
    openGraph: { type: 'article', url: `/changelog/${version}`, title, description: release.data.description, publishedTime: new Date(release.data.date).toISOString() },
  };
}
