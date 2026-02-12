'use client';

import { WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function OfflinePage() {
  const handleRetry = () => {
    window.location.reload();
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background text-foreground p-6 text-center">
      <WifiOff className="h-20 w-20 text-muted-foreground mb-6" />
      <h1 className="text-4xl font-bold mb-3">You are Currently Offline</h1>
      <p className="text-lg text-muted-foreground max-w-md mb-8">
        While your stored certificates are safe, the application shell cannot be loaded without an internet connection.
      </p>
      <Button onClick={handleRetry} size="lg">
        Retry Connection
      </Button>
    </div>
  );
}
