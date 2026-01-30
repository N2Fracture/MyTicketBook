'use client';

import { useEffect } from 'react';

async function registerPeriodicSync(registration: ServiceWorkerRegistration) {
    try {
        // @ts-ignore
        await registration.periodicSync.register('check-expirations', {
            minInterval: 24 * 60 * 60 * 1000, // 24 hours
        });
        console.log('Periodic sync for expirations registered!');

        // @ts-ignore
        await registration.periodicSync.register('snooze-check', {
            minInterval: 60 * 1000, // 1 minute for testing
        });
        console.log('Periodic sync for snoozes registered!');

    } catch (e) {
        console.error('Periodic background sync could not be registered.', e);
    }
}

export default function ServiceWorkerRegistrar() {
    useEffect(() => {
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.register('/sw.js')
            .then(registration => {
              console.log('Service Worker registered with scope:', registration.scope);
              
              // @ts-ignore
              if (registration.periodicSync) {
                // Check for periodic sync permission
                // @ts-ignore
                navigator.permissions.query({name: 'periodic-background-sync'}).then(status => {
                    if (status.state === 'granted') {
                        registerPeriodicSync(registration);
                    } else {
                        console.log('Periodic background sync permission not granted.');
                    }
                });
              }
    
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

    return null;
}
