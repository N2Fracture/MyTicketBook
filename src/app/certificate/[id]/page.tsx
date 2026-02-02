'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import type { Certificate } from '@/lib/types';
import { getCertificate, updateCertificate, deleteCertificate } from '@/lib/db';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Edit, Trash2, Pin, PinOff, MoreVertical, X } from 'lucide-react';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { useOrientation } from '@/hooks/use-orientation';
import { getFormattedExpiryDate } from '@/lib/utils';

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
                    router.push('/'); // not found, redirect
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
            setCertificate(updatedCertificate); // update state on this page
            setIsSheetOpen(false);
            toast({ title: 'Success!', description: 'Your certificate has been updated.' });
        } catch (e) {
            console.error("Failed to update certificate", e);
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
                 console.error("Failed to delete certificate", e);
                toast({ variant: 'destructive', title: 'Error', description: 'Could not delete certificate.' });
            }
        }
    };

    const handleTogglePin = async () => {
        if (!certificate) return;
        const updatedCert = { ...certificate, pinned: !certificate.pinned };
        try {
            await updateCertificate(updatedCert);
            setCertificate(updatedCert); // update state on this page
            toast({
                title: updatedCert.pinned ? 'Certificate Pinned' : 'Certificate Unpinned',
                description: `"${updatedCert.title}" is now ${updatedCert.pinned ? 'pinned to the top' : 'unpinned'}.`,
            });
        } catch (e) {
            console.error("Failed to pin certificate", e);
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
                    <X />
                    <span className="sr-only">Close</span>
                </Button>
            </div>
        );
    }

    return (
        <main className="min-h-screen bg-background">
            <header className="bg-card shadow-sm sticky top-0 z-40">
                <div className="container mx-auto px-4">
                    <div className="flex justify-between items-center py-4">
                        <Button variant="outline" size="icon" onClick={() => router.back()}>
                            <ArrowLeft />
                            <span className="sr-only">Back</span>
                        </Button>
                        <div className="flex gap-2">
                             <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
                                <SheetTrigger asChild>
                                    <Button>
                                        <Edit className="mr-2" />
                                        Edit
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

                            <Button variant="ghost" size="icon" onClick={handleTogglePin}>
                                {certificate.pinned ? <PinOff /> : <Pin />}
                                <span className="sr-only">{certificate.pinned ? 'Unpin' : 'Pin'}</span>
                            </Button>

                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-12 w-12 -m-2">
                                        <MoreVertical />
                                        <span className="sr-only">More actions</span>
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <AlertDialog>
                                        <AlertDialogTrigger asChild>
                                            <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive focus:bg-destructive/10 focus:text-destructive">
                                                <Trash2 className="h-4 w-4" />
                                                <span>Delete</span>
                                            </DropdownMenuItem>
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
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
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
