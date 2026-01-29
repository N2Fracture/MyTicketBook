'use client';

import { Smartphone } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export default function QRCodeInstructions() {
  return (
    <Alert className="mb-8 bg-blue-100 border-blue-200 text-blue-900 dark:bg-blue-950 dark:border-blue-900 dark:text-blue-200 [&>svg]:text-blue-900 dark:[&>svg]:text-blue-200">
      <Smartphone />
      <AlertTitle className="font-bold">Test Camera Features on Your Phone</AlertTitle>
      <AlertDescription>
        Look for the QR code in the Firebase Studio preview panel. Scan it with your phone's camera to open this app and test the certificate scanner.
      </AlertDescription>
    </Alert>
  );
}
