'use client';

import { useEffect, useRef, useState } from 'react';
import { getAllCertificates, updateCertificate } from '@/lib/db';
import { processCertificateImage } from '@/ai/flows/summarize-certificate-content';
import { straightenCertificate } from '@/ai/flows/straighten-certificate';
import { useToast } from '@/hooks/use-toast';
import { Loader2, RefreshCw } from 'lucide-react';

export default function BackgroundProcessor() {
  const [isProcessing, setIsProcessing] = useState(false);
  const [queueLength, setQueueLength] = useState(0);
  const isSyncingRef = useRef(false);
  const { toast } = useToast();

  const runSync = async () => {
    if (isSyncingRef.current || !navigator.onLine) return;
    isSyncingRef.current = true;
    setIsProcessing(true);

    try {
      const certs = await getAllCertificates();
      const pending = certs.filter(c => c.status === 'pending' || c.status === 'failed');
      setQueueLength(pending.length);

      for (const cert of pending) {
        // Double check online status inside loop
        if (!navigator.onLine) break;

        try {
          // Update status to processing
          await updateCertificate({ ...cert, status: 'processing' });

          const imageToProcess = cert.rawImageUrl || cert.imageUrl;
          
          // 1. Attempt to straighten if it's a raw image capture (not PDF)
          let finalImageUrl = cert.imageUrl;
          if (cert.rawImageUrl && !cert.rawImageUrl.startsWith('data:application/pdf')) {
            const straightenResult = await straightenCertificate({ imageDataUri: cert.rawImageUrl });
            if (straightenResult.straightenedImageUrl) {
              finalImageUrl = straightenResult.straightenedImageUrl;
            }
          }

          // 2. Extract Data
          const aiResult = await processCertificateImage({ imageDataUri: imageToProcess });

          if (aiResult.error) {
            throw new Error(aiResult.error);
          }

          // 3. Update Record
          await updateCertificate({
            ...cert,
            title: aiResult.name || cert.title,
            type: aiResult.type || cert.type,
            notes: aiResult.notes || cert.notes,
            extractedText: aiResult.extractedText || cert.extractedText,
            expiryDate: aiResult.expiry ? aiResult.expiry.split('-').reverse().join('-') : cert.expiryDate,
            imageUrl: finalImageUrl,
            status: 'completed',
            lastError: null
          });

          toast({
            title: "Auto-Processed",
            description: `"${aiResult.name || cert.title}" has been digitized.`,
          });
        } catch (e: any) {
          console.error("Sync error for cert:", cert.id, e);
          await updateCertificate({ 
            ...cert, 
            status: 'failed', 
            lastError: e.message || "Network Error" 
          });
        }
      }
    } catch (error) {
      console.error("Global Sync Error:", error);
    } finally {
      setIsProcessing(false);
      isSyncingRef.current = false;
      setQueueLength(0);
    }
  };

  useEffect(() => {
    // Initial check
    runSync();

    // Listen for reconnection
    window.addEventListener('online', runSync);
    
    // Periodic check every 5 minutes in case 'online' event is missed
    const interval = setInterval(runSync, 5 * 60 * 1000);

    return () => {
      window.removeEventListener('online', runSync);
      clearInterval(interval);
    };
  }, []);

  if (!isProcessing || queueLength === 0) return null;

  return (
    <div className="fixed bottom-6 left-6 z-[100] bg-primary text-primary-foreground px-4 py-2 rounded-full shadow-2xl flex items-center gap-3 animate-in slide-in-from-bottom-10">
      <Loader2 className="h-4 w-4 animate-spin" />
      <span className="text-xs font-bold uppercase tracking-widest">Digitizing {queueLength} {queueLength === 1 ? 'Doc' : 'Docs'}...</span>
    </div>
  );
}
