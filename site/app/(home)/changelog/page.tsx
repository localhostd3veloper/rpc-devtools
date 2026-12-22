import type { Metadata } from 'next';
import { changelogSource } from '@/lib/source';
import { getMDXComponents } from '@/components/mdx';
import { ChangelogTimeline, type ChangelogTimelineEntry } from '@/components/changelog';
import { appName } from '@/lib/shared';

export const metadata: Metadata = {
  title: 'Changelog',
  description: `What changed in each release of ${appName}.`,
  alternates: { canonical: '/changelog' },
};

export default function Page() {
  const entries: ChangelogTimelineEntry[] = changelogSource.getPages().map((page) => {
    const MDX = page.data.body;
    return {
      id: page.data.version,
      url: `/changelog/${page.data.version}`,
      title: page.data.title,
      date: new Date(page.data.date),
      versions: [{ name: 'rpc-devtools', version: page.data.version }],
      body: <MDX components={getMDXComponents()} />,
    };
  });

  return (
    <div className="mx-auto flex w-full max-w-[900px] flex-col gap-10 px-4 py-12">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Changelog</h1>
        <p className="mt-3 text-fd-muted-foreground">What changed in each release of {appName}.</p>
      </div>
      <ChangelogTimeline entries={entries} />
    </div>
  );
}
