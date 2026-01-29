'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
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
import { Trash2, CalendarIcon } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';

const formSchema = z.object({
  title: z.string().min(3, { message: 'Title must be at least 3 characters long.' }),
  expiryDate: z.date().optional().nullable(),
});

interface CertificateDetailsDialogProps {
  certificate: Certificate | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: (id: string) => void;
  onUpdate: (certificate: Certificate) => void;
}

export default function CertificateDetailsDialog({ certificate, open, onOpenChange, onDelete, onUpdate }: CertificateDetailsDialogProps) {
  const { toast } = useToast();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
        title: '',
        expiryDate: null
    }
  });

  useEffect(() => {
    if (certificate) {
      let expiryDate = null;
      if (certificate.expiryDate) {
        // Create date in local timezone to avoid off-by-one errors
        const parts = certificate.expiryDate.split('-').map(p => parseInt(p, 10));
        expiryDate = new Date(parts[0], parts[1] - 1, parts[2]);
      }
      form.reset({
        title: certificate.title,
        expiryDate: expiryDate,
      });
    }
  }, [certificate, open, form]);

  if (!certificate) return null;

  const handleDelete = () => {
    onDelete(certificate.id);
    onOpenChange(false);
    toast({
        title: "Certificate Deleted",
        description: `"${certificate.title}" has been removed from your vault.`,
      });
  }
  
  const onSubmit = (values: z.infer<typeof formSchema>) => {
    const updatedCertificate: Certificate = {
      ...certificate,
      title: values.title,
      expiryDate: values.expiryDate ? format(values.expiryDate, 'yyyy-MM-dd') : null,
    };
    onUpdate(updatedCertificate);
    toast({ title: 'Success!', description: 'Your certificate has been updated.' });
    onOpenChange(false);
  };


  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl p-0">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <ScrollArea className="max-h-[90vh]">
              <div className="p-6 space-y-6">
                <DialogHeader>
                  <DialogTitle className="text-2xl font-bold font-headline">
                    View & Edit Certificate
                  </DialogTitle>
                </DialogHeader>

                <div className="space-y-4">
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel className="text-base">
                              Certificate Title
                            </FormLabel>
                            <FormControl>
                                <Input className="text-base" placeholder="e.g., B.S. in Computer Science" {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="expiryDate"
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel className="text-base">Expiry Date (Optional)</FormLabel>
                        <Popover>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant={"outline"}
                                className={cn(
                                  "w-[240px] pl-3 text-left font-normal text-base",
                                  !field.value && "text-muted-foreground"
                                )}
                              >
                                {field.value ? (
                                  format(field.value, "PPP")
                                ) : (
                                  <span>Pick a date</span>
                                )}
                                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={field.value ?? undefined}
                              onSelect={field.onChange}
                              initialFocus
                            />
                          </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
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
              </div>
            </ScrollArea>
            <DialogFooter className="p-6 pt-0 bg-card sticky bottom-0 border-t">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                    <Button variant="destructive" type="button" className="mr-auto">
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
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit">Save Changes</Button>
            </DialogFooter>
            </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
