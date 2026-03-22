'use client';

import { useState, useEffect, useRef } from 'react';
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
    const isLandscape = useOrientation();
    const isMounted = useRef(true);

    const id = params.id as string;

    useEffect(() => {
        let isCurrent = true;
        const fetchCertificate = async () => {
            if (!id || id === 'undefined') return;
            
            try {
                const found = await getCertificate(id);
                
                if (!isCurrent) return;

                if (found) {
                    setCertificate(found);
                } else {
                    // Only toast if we are still on this route and didn't find the cert
                    // This prevents ghost toasts when backing out
                    if (window.location.pathname.includes(id)) {
                        toast({ 
                            variant: 'destructive', 
                            title: 'Not Found', 
                            description: 'This certificate could not be located in your vault.' 
                        });
                        router.replace('/');
                    }
                }
            } catch (error) {
                if (isCurrent) {
                    console.error("Database read error:", error);
                    router.replace('/');
                }
            }
        };

        fetchCertificate();
        return () => {
            isCurrent = false;
        };
    }, [id, router, toast]);

    const handleUpdate = async (updated: Certificate) => {
        try {
            await updateCertificate(updated);
            setCertificate(updated);
            setIsSheetOpen(false);
            toast({ title: 'Updated', description: 'Certificate details saved successfully.' });
        } catch (e) {
            toast({ variant: 'destructive', title: 'Error', description: 'Failed to update certificate.' });
        }
    };

    const handleDelete = async () => {
        if (certificate) {
            try {
                await deleteCertificate(certificate.id);
                toast({
                    title: "Deleted",
                    description: `"${certificate?.title}" removed from vault.`,
                });
                router.push('/');
            } catch (e) {
                toast({ variant: 'destructive', title: 'Error', description: 'Could not delete certificate.' });
            }
        }
    };

    const handleTogglePin = async () => {
        if (!certificate) return;
        const updated = { ...certificate, pinned: !certificate.pinned };
        try {
            await updateCertificate(updated);
            setCertificate(updated);
            toast({
                title: updated.pinned ? 'Pinned' : 'Unpinned',
                description: `"${updated.title}" ${updated.pinned ? 'is now at the top' : 'unpinned'}.`,
            });
        } catch (e) {
            toast({ variant: 'destructive', title: 'Error', description: 'Could not update status.' });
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
                    onClick={() => router.push('/')}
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
                "bg-card/70 backdrop-blur-xl sticky top-0 z-50 pt-[env(safe-area-inset-top)] border-b dark:border-white/10 shadow-sm"
            )}>
                <div className="flex items-center justify-between h-20">
                    <Button variant="ghost" onClick={() => router.push('/')} className="h-full w-[70px] rounded-none flex-shrink-0">
                        <ArrowLeft className="h-7 w-7" strokeWidth={2.5} />
                        <span className="sr-only">Back</span>
                    </Button>
                    <div className="flex items-center self-stretch shrink-0">
                         <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
                            <SheetTrigger asChild>
                                <Button variant="ghost" className="h-full w-[70px] rounded-none flex-shrink-0 border-l">
                                    <Edit className="h-7 w-7" strokeWidth={2.5} />
                                    <span className="sr-only">Edit</span>
                                </Button>
                            </SheetTrigger>
                            <SheetContent className="sm:max-w-lg w-[90vw] p-0 flex flex-col" side="right">
                                <SheetHeader className="p-6 border-b flex flex-row justify-between items-center shrink-0 sticky top-0 bg-background z-10">
                                    <SheetTitle>Edit Certificate</SheetTitle>
                                    <Button type="submit" form="edit-cert-form" size="sm">Save</Button>
                                </SheetHeader>
                                <EditCertificateForm
                                    certificate={certificate}
                                    onUpdate={handleUpdate}
                                />
                            </SheetContent>
                        </Sheet>

                        <Button variant="ghost" onClick={handleTogglePin} className="h-full w-[70px] rounded-none flex-shrink-0 border-l">
                            {certificate.pinned ? <PinOff className="h-7 w-7" strokeWidth={2.5} /> : <Pin className="h-7 w-7" strokeWidth={2.5} />}
                            <span className="sr-only">{certificate.pinned ? 'Unpin' : 'Pin'}</span>
                        </Button>

                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <Button variant="ghost" className="h-full w-[70px] rounded-none flex-shrink-0 border-l">
                                    <Trash2 className="h-7 w-7" strokeWidth={2.5} />
                                    <span className="sr-only">Delete</span>
                                </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                                <AlertDialogHeader>
                                <AlertDialogTitle>Delete Certificate?</AlertDialogTitle>
                                <AlertDialogDescription>
                                    This will permanently remove &quot;{certificate.title}&quot; from your local vault.
                                </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    </div>
                </div>
            </header>

            <div className="container mx-auto p-4 md:p-8">
                <div className="max-w-4xl mx-auto">
                    <div className="mb-6">
                        <h1 className="text-3xl md:text-4xl font-bold mb-2">{certificate.title}</h1>
                        <div className="flex items-center gap-2">
                             <span className={cn(
                                "text-xs font-bold uppercase tracking-widest px-2 py-0.5 rounded",
                                certificate.type === 'Certification' ? "bg-primary/10 text-primary" : "bg-accent/10 text-accent-foreground"
                            )}>
                                {certificate.type}
                            </span>
                            {certificate.expiryDate ? (
                                <p className="text-muted-foreground text-sm">
                                    Expires: {getFormattedExpiryDate(certificate.expiryDate)}
                                </p>
                            ) : (
                                <p className="text-muted-foreground text-sm italic">No expiry set</p>
                            )}
                        </div>
                    </div>
                    
                    <div className="w-full rounded-xl overflow-hidden border shadow-sm bg-slate-900">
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
                        <h2 className="text-xl font-semibold mb-4 border-b pb-2">Notes</h2>
                        {certificate.notes ? (
                            <p className="text-muted-foreground whitespace-pre-wrap text-lg leading-relaxed">{certificate.notes}</p>
                        ) : (
                            <p className="text-muted-foreground italic">No additional notes.</p>
                        )}
                    </div>
                </div>
            </div>
        </main>
    );
}
