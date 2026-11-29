import type { Metadata, Viewport } from 'next';
import '@/src/styles/base.tokens.css';
import './globals.css';
import { BOOT_SCRIPT } from '@/src/core/boot';

export const metadata: Metadata = {
  title: 'المنيو الإلكتروني — الدليل',
  description: 'منيو إلكتروني بواسطة الدليل · Digital menu by El-Daleel',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

/**
 * Static shell for every menu URL (plan §2.7). The inline boot script sets
 * the motion tier and restores a returning visitor's dir/lang/template/brand
 * before first paint (plan §2.3); `suppressHydrationWarning` lets React keep
 * those <html> attributes.
 */
export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
        <link rel="preconnect" href="https://data.menu.eldaleel.online" crossOrigin="anonymous" />
      </head>
      <body>{children}</body>
    </html>
  );
}
