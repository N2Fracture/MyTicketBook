'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import type { Ticket } from '@/lib/types';
import { getTicket, updateTicket, deleteTicket } from '@/lib/db';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Edit, Trash2, Pin, PinOff, X, FileText } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import EditTicketForm from '@/components/edit-certificate-form';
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

export default function TicketDetailsPage() {
    const [ticket, setTicket] = useState<Ticket | null>(null);
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const params = useParams();
    const router = useRouter();
    const { toast } = useToast();
    const id = params.id as string;
    const isLandscape = useOrientation();

    const fetchTicket = useCallback(async () => {
        if (id) {
            try {
                const decodedId = decodeURIComponent(id);
                const foundTicket = await getTicket(decodedId);
                if (foundTicket) {
                    setTicket(foundTicket);
                } else {
                    toast({ variant: 'destructive', title: 'Error', description: 'Ticket not found.' });
                    router.push('/');
                }
            } catch (error) {
                console.error("Failed to read from IndexedDB", error);
                router.push('/');
            }
        }
    }, [id, router, toast]);

    useEffect(() => {
        fetchTicket();
    }, [fetchTicket]);

    const handleUpdate = async (updatedTicket: Ticket) => {
        try {
            await updateTicket(updatedTicket);
            setTicket(updatedTicket);
            setIsSheetOpen(false);
            toast({ title: 'Success!', description: 'Your ticket has been updated.' });
        } catch (e) {
            toast({ variant: 'destructive', title: 'Error', description: 'Could not update ticket.' });
        }
    };

    const handleDelete = async () => {
        if (ticket) {
            try {
                await deleteTicket(ticket.id);
                toast({
                    title: "Ticket Deleted",
                    description: `"${ticket?.title}" has been removed from your vault.`,
                });
                router.push('/');
            } catch (e) {
                toast({ variant: 'destructive', title: 'Error', description: 'Could not delete ticket.' });
            }
        }
    };

    const handleTogglePin = async () => {
        if (!ticket) return;
        const updatedTicket = { ...ticket, pinned: !ticket.pinned };
        try {
            await updateTicket(updatedTicket);
            setTicket(updatedTicket);
            toast({
                title: updatedTicket.pinned ? 'Ticket Pinned' : 'Ticket Unpinned',
                description: `"${updatedTicket.title}" is now ${updatedTicket.pinned ? 'pinned to the top' : 'unpinned'}.`,
            });
        } catch (e) {
            toast({ variant: 'destructive', title: 'Error', description: 'Could not update pin status.' });
        }
    };

    if (!ticket) {
        return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
    }

    if (isLandscape) {
        return (
            <div className="fixed inset-0 bg-black z-50 flex items-center justify-center">
                <Image
                    src={ticket.imageUrl}
                    alt={ticket.title}
                    data-ai-hint={ticket.imageHint}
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
                "bg-card/70 backdrop-blur-xl sticky top-0 z-50 pt-[env(safe-area-inset-top)] border-b dark:border-white/10 shadow-sm"
            )}>
                <div className="flex items-center justify-between h-20">
                    <Button variant="ghost" onClick={() => router.back()} className="h-full w-[70px] rounded-none flex-shrink-0">
                        <ArrowLeft className="h-7 w-7" strokeWidth={2.5} />
                        <span className="sr-only">Back</span>
                    </Button>
                    <div className="flex items-center self-stretch shrink-0">
                         <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
                            <SheetTrigger asChild>
                                <Button variant="ghost" className="h-full w-[70px] rounded-none flex-shrink-0 border-l">
                                    <Edit className="h-7 w-7" strokeWidth={2.5} />
                                    <span className="sr-only">Edit Ticket</span>
                                </Button>
                            </SheetTrigger>
                            <SheetContent className="sm:max-w-lg w-[90vw] p-0 flex flex-col">
                                <SheetHeader className="p-6 border-b flex flex-row justify-between items-center shrink-0 sticky top-0 bg-background z-10">
                                    <SheetTitle>Edit Ticket</SheetTitle>
                                    <Button type="submit" form="edit-ticket-form" size="lg">Save</Button>
                                </SheetHeader>
                                <EditTicketForm
                                    ticket={ticket}
                                    onUpdate={handleUpdate}
                                />
                            </SheetContent>
                        </Sheet>

                        <Button variant="ghost" onClick={handleTogglePin} className="h-full w-[70px] rounded-none flex-shrink-0 border-l">
                            {ticket.pinned ? <PinOff className="h-7 w-7" strokeWidth={2.5} /> : <Pin className="h-7 w-7" strokeWidth={2.5} />}
                            <span className="sr-only">{ticket.pinned ? 'Unpin' : 'Pin'}</span>
                        </Button>

                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <Button variant="ghost" className="h-full w-[70px] rounded-none flex-shrink-0 border-l">
                                    <Trash2 className="h-7 w-7" strokeWidth={2.5} />
                                    <span className="sr-only">Delete Ticket</span>
                                </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                                <AlertDialogHeader>
                                <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                <AlertDialogDescription>
                                    This action cannot be undone. This will permanently delete the ticket
                                    &quot;{ticket.title}&quot; from your vault.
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
                        <h1 className="text-3xl md:text-4xl font-bold mb-2">{ticket.title}</h1>
                        {ticket.expiryDate ? (
                            <p className="text-muted-foreground text-lg mb-6">
                                Expires on {getFormattedExpiryDate(ticket.expiryDate)}
                            </p>
                        ) : (
                             <p className="text-muted-foreground text-lg mb-6 italic">
                                No expiry date provided
                            </p>
                        )}
                    </div>
                    <div className="w-full rounded-lg overflow-hidden border mt-4 bg-slate-900">
                       <Image
                            src={ticket.imageUrl}
                            alt={ticket.title}
                            data-ai-hint={ticket.imageHint}
                            width={1920}
                            height={1080}
                            className="w-full h-auto"
                            priority
                        />
                    </div>
                    
                    {ticket.pdfUrl && (
                        <div className="mt-4">
                            <Button asChild variant="outline" className="w-full h-12 text-base">
                                <a href={ticket.pdfUrl} target="_blank" rel="noopener noreferrer">
                                    <FileText className="mr-2 h-5 w-5" /> View Original PDF
                                </a>
                            </Button>
                        </div>
                    )}

                    <div className="mt-8">
                        <h2 className="text-xl font-semibold mb-2 border-b border-border dark:border-white/[.05] pb-2">Notes</h2>
                        {ticket.notes ? (
                            <p className="text-muted-foreground whitespace-pre-wrap mt-4">{ticket.notes}</p>
                        ) : (
                            <p className="text-muted-foreground italic mt-4">No notes provided.</p>
                        )}
                    </div>
                </div>
            </div>
        </main>
    );
}