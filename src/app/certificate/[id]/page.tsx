'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import type { Certificate } from '@/lib/types';
import { getCertificate, updateCertificate, deleteCertificate } from '@/lib/db';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Edit, Trash2, Pin, PinOff, X, FileText } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import EditCertificateForm from '@/components/edit-certificate-form';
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
import { useToast } from '@/hooks/use-toast';
import { useOrientation } from '@/hooks/use-orientation';
import { getFormattedExpiryDate } from '@/lib/utils';
import { cn } from '@/lib/utils';

export default function CertificateDetailsPage() {
    const [certificate, setCertificate] = useState<Certificate | null>(null);
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const params = useParams();
    const router = useRouter();
    const { toast } = useToast();
    const id = params.id as string;
    const isLandscape = useOrientation();

    const fetchCertificate = useCallback(async () => {
        if (id) {
            try {
                const decodedId = decodeURIComponent(id);
                const foundCert = await getCertificate(decodedId);
                if (foundCert) {
                    setCertificate(foundCert);
                } else {
                    toast({ variant: 'destructive', title: 'Error', description: 'Certificate not found.' });
                    router.push('/');
                }
            } catch (error) {
                console.error("Failed to read from IndexedDB", error);
                router.push('/');
            }
        }
    }, [id, router, toast]);

    useEffect(() => {
        fetchCertificate();
    }, [fetchCertificate]);

    const handleUpdate = async (updatedCertificate: Certificate) => {
        try {
            await updateCertificate(updatedCertificate);
            setCertificate(updatedCertificate);
            setIsSheetOpen(false);
            toast({ title: 'Success!', description: 'Your certificate has been updated.' });
        } catch (e) {
            toast({ variant: 'destructive', title: 'Error', description: 'Could not update certificate.' });
        }
    };

    const handleDelete = async () => {
        if (certificate) {
            try {
                await deleteCertificate(certificate.id);
                toast({
                    title: "Certificate Deleted",
                    description: `"${certificate?.title}" has been removed from your vault.`,
                });
                router.push('/');
            } catch (e) {
                toast({ variant: 'destructive', title: 'Error', description: 'Could not delete certificate.' });
            }
        }
    };

    const handleTogglePin = async () => {
        if (!certificate) return;
        const updatedCert = { ...certificate, pinned: !certificate.pinned };
        try {
            await updateCertificate(updatedCert);
            setCertificate(updatedCert);
            toast({
                title: updatedCert.pinned ? 'Certificate Pinned' : 'Certificate Unpinned',
                description: `"${updatedCert.title}" is now ${updatedCert.pinned ? 'pinned to the top' : 'unpinned'}.`,
            });
        } catch (e) {
            toast({ variant: 'destructive', title: 'Error', description: 'Could not update pin status.' });
        }
    };

    if (!certificate) {
        return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
    }

    if (isLandscape) {
        return (
            <div className="fixed inset-0 bg-black z-50 flex items-center justify-center">
                <Image
                    src={certificate.imageUrl}
                    alt={certificate.title}
                    data-ai-hint={certificate.imageHint}
                    fill
                    className="object-contain"
                    priority
                />
                 <Button 
                    variant="ghost" 
                    size="icon" 
                    onClick={() => router.back()}
                    className="absolute top-4 right-4 bg-black/50 hover:bg-black/70 text-white hover:text-white rounded-full h-12 w-12"
                >
                    <X className="h-6 w-6" />
                    <span className="sr-only">Close</span>
                </Button>
            </div>
        );
    }

    return (
        <main className="min-h-screen bg-background">
            <header className={cn(
                "bg-card/70 backdrop-blur-xl dark:bg-gradient-to-b dark:from-white/[.03] dark:to-transparent sticky top-0 z-50 pt-[env(safe-area-inset-top)] [transform:translateZ(0)] border-b dark:border-white/10",
                "shadow-sm dark:shadow-md dark:shadow-black/20"
            )}>
                <div className="flex items-center justify-between h-20">
                    <Button variant="ghost" onClick={() => router.back()} className="h-full w-[70px] rounded-none flex-shrink-0 transition-colors hover:bg-black/5 active:bg-black/10 dark:hover:bg-white/5 dark:active:bg-white/10">
                        <ArrowLeft className="h-7 w-7" strokeWidth={2.5} />
                        <span className="sr-only">Back</span>
                    </Button>
                    <div className="flex items-center self-stretch shrink-0">
                         <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
                            <SheetTrigger asChild>
                                <Button variant="ghost" className="h-full w-[70px] rounded-none flex-shrink-0 border-l transition-colors hover:bg-black/5 active:bg-black/10 dark:hover:bg-white/5 dark:active:bg-white/10">
                                    <Edit className="h-7 w-7" strokeWidth={2.5} />
                                    <span className="sr-only">Edit Certificate</span>
                                </Button>
                            </SheetTrigger>
                            <SheetContent className="sm:max-w-lg w-[90vw] p-0 flex flex-col">
                                <SheetHeader className="p-6 border-b flex flex-row justify-between items-center shrink-0 sticky top-0 bg-background z-10">
                                    <SheetTitle>Edit Certificate</SheetTitle>
                                    <Button type="submit" form="edit-cert-form" size="lg">Save</Button>
                                </SheetHeader>
                                <EditCertificateForm
                                    certificate={certificate}
                                    onUpdate={handleUpdate}
                                />
                            </SheetContent>
                        </Sheet>

                        <Button variant="ghost" onClick={handleTogglePin} className="h-full w-[70px] rounded-none flex-shrink-0 border-l transition-colors hover:bg-black/5 active:bg-black/10 dark:hover:bg-white/5 dark:active:bg-white/10">
                            {certificate.pinned ? <PinOff className="h-7 w-7" strokeWidth={2.5} /> : <Pin className="h-7 w-7" strokeWidth={2.5} />}
                            <span className="sr-only">{certificate.pinned ? 'Unpin' : 'Pin'}</span>
                        </Button>

                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <Button variant="ghost" className="h-full w-[70px] rounded-none flex-shrink-0 border-l transition-colors hover:bg-black/5 active:bg-black/10 dark:hover:bg-white/5 dark:active:bg-white/10">
                                    <Trash2 className="h-7 w-7" strokeWidth={2.5} />
                                    <span className="sr-only">Delete Certificate</span>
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
                                <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    </div>
                </div>
            </header>

            <div className="container mx-auto p-4 md:p-8">
                <div className="max-w-4xl mx-auto">
                    <div>
                        <h1 className="text-3xl md:text-4xl font-bold mb-2">{certificate.title}</h1>
                        {certificate.expiryDate ? (
                            <p className="text-muted-foreground text-lg mb-6">
                                Expires on {getFormattedExpiryDate(certificate.expiryDate)}
                            </p>
                        ) : (
                             <p className="text-muted-foreground text-lg mb-6 italic">
                                No expiry date provided
                            </p>
                        )}
                    </div>
                    <div className="w-full rounded-lg overflow-hidden border mt-4">
                       <Image
                            src={certificate.imageUrl}
                            alt={certificate.title}
                            data-ai-hint={certificate.imageHint}
                            width={1920}
                            height={1080}
                            className="w-full h-auto"
                            priority
                        />
                    </div>
                    
                    {certificate.pdfUrl && (
                        <div className="mt-4">
                            <Button asChild variant="outline" className="w-full h-12 text-base">
                                <a href={certificate.pdfUrl} target="_blank" rel="noopener noreferrer">
                                    <FileText className="mr-2 h-5 w-5" /> View Original PDF
                                </a>
                            </Button>
                        </div>
                    )}

                    <div className="mt-8">
                        <h2 className="text-xl font-semibold mb-2 border-b border-border dark:border-white/[.05] pb-2">Notes</h2>
                        {certificate.notes ? (
                            <p className="text-muted-foreground whitespace-pre-wrap mt-4">{certificate.notes}</p>
                        ) : (
                            <p className="text-muted-foreground italic mt-4">No notes provided.</p>
                        )}
                    </div>
                </div>
            </div>
        </main>
    );
}
