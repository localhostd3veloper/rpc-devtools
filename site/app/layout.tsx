import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { Provider } from '@/components/provider';
import { appName, siteUrl } from '@/lib/shared';
import './global.css';

const jakarta = localFont({
  src: '../fonts/PlusJakartaSans-Variable.woff2',
  weight: '200 800',
  variable: '--font-jakarta',
});

const geistMono = localFont({
  src: '../fonts/GeistMono-Variable.woff2',
  weight: '100 900',
  variable: '--font-geist-mono',
});

const description =
  'A DevTools panel that decodes tRPC, gRPC-web and Connect calls: batches split per procedure, superjson unwrapped, protobuf read with or without a schema.';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${appName}: tRPC, gRPC-web and Connect calls, decoded in DevTools`,
    template: `%s | ${appName}`,
  },
  description,
  openGraph: {
    type: 'website',
    siteName: appName,
    title: appName,
    description: 'tRPC, gRPC-web and Connect calls, decoded in DevTools.',
    images: '/og.png',
  },
  twitter: { card: 'summary_large_image' },
  verification: { google: '4BSLAxZSkZPQNg3Kv1JntYbBVj-cun2YRJTI-Jcw1Lw' },
};

export const viewport: Viewport = {
  themeColor: '#0e0f11',
  colorScheme: 'dark',
};

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`dark ${jakarta.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body className="flex flex-col min-h-screen">
        <Provider>{children}</Provider>
      </body>
    </html>
  );
}
