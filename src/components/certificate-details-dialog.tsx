'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from '@/components/ui/button';
import Image from 'next/image';
import type { Certificate } from '@/lib/types';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface CertificateDetailsDialogProps {
  certificate: Certificate | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: (id: string) => void;
}

export default function CertificateDetailsDialog({ certificate, open, onOpenChange, onDelete }: CertificateDetailsDialogProps) {
  const { toast } = useToast();

  if (!certificate) return null;

  const handleDelete = () => {
    onDelete(certificate.id);
    onOpenChange(false);
    toast({
        title: "Certificate Deleted",
        description: `"${certificate.title}" has been removed from your vault.`,
      });
  }

  const getExpiryInfoText = (expiryDateString: string | null | undefined) => {
    if (!expiryDateString) return "No expiration date";

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const parts = expiryDateString.split('-').map(p => parseInt(p, 10));
    const expiry = new Date(parts[0], parts[1] - 1, parts[2]);
    
    const formattedExpiry = expiry.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
    
    expiry.setHours(0, 0, 0, 0);

    if (expiry < now) {
      return `Expired on ${formattedExpiry}`;
    }

    const diffTime = expiry.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) {
      return `Expires today`;
    }
    if (diffDays === 1) {
      return `Expires tomorrow`;
    }
    return `Expires in ${diffDays} days (${formattedExpiry})`;
};

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl p-0">
        <ScrollArea className="max-h-[90vh]">
          <div className="p-6">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold font-headline">{certificate.title}</DialogTitle>
              <DialogDescription>
                Added on {new Date(certificate.dateAdded).toLocaleDateString()}
              </DialogDescription>
            </DialogHeader>
            <div className="mt-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="bg-secondary/50 p-4 rounded-lg border">
                    <p className="font-semibold text-foreground">Date Added</p>
                    <p className="text-muted-foreground">{new Date(certificate.dateAdded).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}</p>
                </div>
                <div className="bg-secondary/50 p-4 rounded-lg border">
                    <p className="font-semibold text-foreground">Expiry Status</p>
                    <p className="text-muted-foreground">{getExpiryInfoText(certificate.expiryDate)}</p>
                </div>
              </div>

              <div className="aspect-[3/2] w-full relative rounded-lg overflow-hidden border">
                <Image
                  src={certificate.imageUrl}
                  alt={certificate.title}
                  data-ai-hint={certificate.imageHint}
                  fill
                  className="object-contain"
                />
              </div>

              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold text-foreground mb-2">AI Summary</h3>
                   <p className="text-sm text-muted-foreground bg-secondary/50 p-4 rounded-md border">{certificate.summary}</p>
                </div>
                <Separator />
                <div>
                  <h3 className="text-lg font-semibold text-foreground mb-2">Extracted Text</h3>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap font-mono bg-secondary/50 p-4 rounded-md border max-h-48 overflow-y-auto">{certificate.extractedText}</p>
                </div>
              </div>
            </div>
          </div>
        </ScrollArea>
        <DialogFooter className="p-6 pt-0 bg-card sticky bottom-0 border-t">
          <AlertDialog>
            <AlertDialogTrigger asChild>
                <Button variant="destructive" className="mr-auto">
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                <AlertDialogDescription>
                    This action cannot be undone. This will permanently delete the certificate
                    &quot;{certificate.title}&quot; from your vault.
                </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
            </AlertDialog>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
