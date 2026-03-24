import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { cn } from '@/lib/utils';
import ServiceWorkerRegistrar from '@/components/service-worker-registrar';
import BackgroundProcessor from '@/components/background-processor';

export const metadata: Metadata = {
  title: 'My Ticket Book',
  description: 'Your simple digital certificate and orientation book.',
  manifest: '/manifest.webmanifest',
  icons: {
    apple: 'https://placehold.co/180x180/065F46/FFFFFF?text=TB',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  interactiveWidget: 'resizes-content',
  themeColor: '#065F46',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className={cn('font-sans antialiased', 'h-full bg-background')}>
        {children}
        <BackgroundProcessor />
        <Toaster />
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}
