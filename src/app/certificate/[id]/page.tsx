'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import type { Certificate } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Edit, Trash2, Pin, PinOff } from 'lucide-react';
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

const CERTIFICATES_STORAGE_KEY = 'certificate_vault_app';

export default function CertificateDetailsPage() {
    const [certificate, setCertificate] = useState<Certificate | null>(null);
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const params = useParams();
    const router = useRouter();
    const { toast } = useToast();
    const id = params.id as string;

    useEffect(() => {
        if (id) {
            try {
                const decodedId = decodeURIComponent(id);
                const storedCerts = localStorage.getItem(CERTIFICATES_STORAGE_KEY);
                if (storedCerts) {
                    const certs: Certificate[] = JSON.parse(storedCerts);
                    const foundCert = certs.find(c => c.id === decodedId);
                    if (foundCert) {
                        setCertificate(foundCert);
                    } else {
                        toast({ variant: 'destructive', title: 'Error', description: 'Certificate not found.' });
                        router.push('/'); // not found, redirect
                    }
                } else {
                    router.push('/');
                }
            } catch (error) {
                console.error("Failed to read from localStorage", error);
                router.push('/');
            }
        }
    }, [id, router, toast]);

    const updateCertificateInStorage = (updatedCerts: Certificate[]) => {
        try {
            localStorage.setItem(CERTIFICATES_STORAGE_KEY, JSON.stringify(updatedCerts));
        } catch (error) {
            console.error("Failed to write to localStorage", error);
        }
    }

    const handleUpdate = (updatedCertificate: Certificate) => {
        const storedCerts = localStorage.getItem(CERTIFICATES_STORAGE_KEY);
        if (storedCerts) {
            const certs: Certificate[] = JSON.parse(storedCerts);
            const newCerts = certs.map(c => c.id === updatedCertificate.id ? updatedCertificate : c);
            updateCertificateInStorage(newCerts);
            setCertificate(updatedCertificate); // update state on this page
        }
        setIsSheetOpen(false);
        toast({ title: 'Success!', description: 'Your certificate has been updated.' });
    };

    const handleDelete = () => {
        const storedCerts = localStorage.getItem(CERTIFICATES_STORAGE_KEY);
        if (storedCerts && certificate) {
            const certs: Certificate[] = JSON.parse(storedCerts);
            const newCerts = certs.filter(c => c.id !== certificate.id);
            updateCertificateInStorage(newCerts);
        }
        toast({
            title: "Certificate Deleted",
            description: `"${certificate?.title}" has been removed from your vault.`,
        });
        router.push('/');
    };

    const handleTogglePin = () => {
        if (!certificate) return;
        const updatedCert = { ...certificate, pinned: !certificate.pinned };

        const storedCerts = localStorage.getItem(CERTIFICATES_STORAGE_KEY);
        if (storedCerts) {
            const certs: Certificate[] = JSON.parse(storedCerts);
            const newCerts = certs.map(c => c.id === updatedCert.id ? updatedCert : c);
            updateCertificateInStorage(newCerts);
            setCertificate(updatedCert); // update state on this page
            toast({
                title: updatedCert.pinned ? 'Certificate Pinned' : 'Certificate Unpinned',
                description: `"${updatedCert.title}" is now ${updatedCert.pinned ? 'pinned to the top' : 'unpinned'}.`,
            });
        }
    };

    if (!certificate) {
        return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
    }

    const getFormattedExpiryDate = (expiryDate: string) => {
        const parts = expiryDate.split('-').map(p => parseInt(p, 10));
        const expiry = new Date(parts[0], parts[1] - 1, parts[2]);
        return expiry.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
    };

    return (
        <main className="min-h-screen bg-background">
            <header className="bg-card shadow-sm sticky top-0 z-40">
                <div className="container mx-auto px-4">
                    <div className="flex justify-between items-center py-4">
                        <Button variant="outline" asChild>
                            <Link href="/">
                                <ArrowLeft className="mr-2" />
                                Back to Vault
                            </Link>
                        </Button>
                        <div className="flex gap-2">
                             <Button variant="outline" onClick={handleTogglePin}>
                                {certificate.pinned ? <PinOff className="mr-2 h-4 w-4" /> : <Pin className="mr-2 h-4 w-4" />}
                                {certificate.pinned ? 'Unpin' : 'Pin'}
                            </Button>
                             <AlertDialog>
                                <AlertDialogTrigger asChild>
                                    <Button variant="destructive">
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
                            <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
                                <SheetTrigger asChild>
                                    <Button>
                                        <Edit className="mr-2" />
                                        Edit
                                    </Button>
                                </SheetTrigger>
                                <SheetContent className="sm:max-w-lg w-[90vw] p-0">
                                    <SheetHeader className="p-6 pb-0">
                                        <SheetTitle>Edit Certificate</SheetTitle>
                                    </SheetHeader>
                                    <EditCertificateForm
                                        certificate={certificate}
                                        onUpdate={handleUpdate}
                                        onCancel={() => setIsSheetOpen(false)}
                                    />
                                </SheetContent>
                            </Sheet>
                        </div>
                    </div>
                </div>
            </header>

            <div className="container mx-auto p-4 md:p-8">
                <div className="max-w-4xl mx-auto">
                    <h1 className="text-3xl md:text-4xl font-bold mb-2">{certificate.title}</h1>
                    {certificate.expiryDate && (
                        <p className="text-muted-foreground text-lg mb-6">
                            Expires on {getFormattedExpiryDate(certificate.expiryDate)}
                        </p>
                    )}
                    <div className="aspect-[4/3] w-full relative rounded-lg overflow-hidden border">
                        <Image
                            src={certificate.imageUrl}
                            alt={certificate.title}
                            data-ai-hint={certificate.imageHint}
                            fill
                            className="object-contain"
                        />
                    </div>
                </div>
            </div>
        </main>
    );
}
