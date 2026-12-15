import type { Metadata } from 'next';
import './globals.css';
import { ToastProvider } from '@/components/ui/toast';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { PUMPTEK_X_HANDLE } from '@/components/profiles/x-account-link';

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  title: {
    default: 'PumpTek — Where Technology Meets Crypto.',
    template: '%s | PumpTek',
  },
  description:
    'The Web3 collaboration ecosystem connecting technology developers and Pump.fun creators around transparent agreements and earned reputation.',
  metadataBase: new URL(appUrl),
  openGraph: {
    title: 'PumpTek — Where Technology Meets Crypto.',
    description:
      'Build technology. Launch culture. Connect software builders with Pump.fun creators around transparent agreements and earned reputation.',
    siteName: 'PumpTek',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    site: `@${PUMPTEK_X_HANDLE}`,
    creator: `@${PUMPTEK_X_HANDLE}`,
    title: 'PumpTek — Where Technology Meets Crypto.',
    description:
      'Build technology. Launch culture. Connect software builders with Pump.fun creators around transparent agreements and earned reputation.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-ink text-foreground antialiased">
        <ToastProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </ToastProvider>
      </body>
    </html>
  );
}
