'use client';

import { useEffect } from 'react';
import { useToast } from '@/hooks/use-toast';

export default function ServiceWorkerRegistrar() {
    const { toast } = useToast();

    useEffect(() => {
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.register('/sw.js')
            .then(registration => {
              console.log('Service Worker registered with scope:', registration.scope);
              
              if ('Notification' in window && Notification.permission !== 'granted') {
                 Notification.requestPermission().then(permission => {
                    if (permission === 'granted') {
                        console.log('Notification permission granted.');
                    }
                });
              }

              // @ts-ignore
              if ('PeriodicSyncManager' in window) {
                // @ts-ignore
                navigator.permissions.query({name: 'periodic-background-sync'}).then(async (status) => {
                    if (status.state === 'granted') {
                        try {
                            // @ts-ignore
                            await registration.periodicSync.register('check-expirations', {
                                minInterval: 24 * 60 * 60 * 1000, // 1 day
                            });
                            console.log('Periodic sync for expirations registered!');
                        } catch (e) {
                            console.error('Periodic background sync could not be registered.', e);
                        }
                    } else {
                        console.log('Periodic background sync permission not granted.');
                    }
                });
              }
            }).catch(error => {
              console.error('Service Worker registration failed:', error);
            });
        }
      }, [toast]);

    return null;
}
