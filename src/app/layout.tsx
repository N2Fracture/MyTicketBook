'use client'; // This needs to be a client component to use useEffect

import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { cn } from '@/lib/utils';
import { useEffect } from 'react'; // import useEffect

export const metadata: Metadata = {
  title: 'Certificate Vault',
  description: 'Your secure and simple certificate manager.',
  manifest: '/manifest.webmanifest',
  icons: {
    apple: 'https://placehold.co/180x180/0a192f/ffffff?text=V',
  },
};

export const viewport: Viewport = {
  themeColor: '#0a192f',
};

async function registerPeriodicSync() {
    const registration = await navigator.serviceWorker.ready;
    try {
        // @ts-ignore
        await registration.periodicSync.register('check-expirations', {
            minInterval: 24 * 60 * 60 * 1000, // 24 hours
        });
        console.log('Periodic sync registered!');
    } catch (e) {
        console.error('Periodic background sync could not be registered.', e);
    }
}


export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .then(registration => {
          console.log('Service Worker registered with scope:', registration.scope);
          
          // Check for periodic sync permission
          // @ts-ignore
          navigator.permissions.query({name: 'periodic-background-sync'}).then(status => {
            if (status.state === 'granted') {
                registerPeriodicSync();
            } else {
                console.log('Periodic background sync permission not granted.');
                // You might want to prompt the user here if it's critical.
            }
          });

        }).catch(error => {
          console.error('Service Worker registration failed:', error);
        });
    }

    if ('Notification' in window && Notification.permission !== 'granted') {
        Notification.requestPermission().then(permission => {
            if (permission === 'granted') {
                console.log('Notification permission granted.');
            }
        });
    }
  }, []);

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
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className={cn('font-body antialiased', 'h-full bg-background')}>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
