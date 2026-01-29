'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Loader2, FilePlus, Upload } from 'lucide-react';
import { summarizeCertificateContent } from '@/ai/flows/summarize-certificate-content';
import { useToast } from '@/hooks/use-toast';
import type { Certificate } from '@/lib/types';
import Image from 'next/image';

const formSchema = z.object({
  title: z.string().min(3, { message: 'Title must be at least 3 characters long.' }),
  file: z.instanceof(FileList).refine(files => files?.length === 1, 'Certificate image is required.'),
});

interface AddCertificateDialogProps {
  addCertificate: (newCertificate: Certificate) => void;
}

export function AddCertificateDialog({ addCertificate }: AddCertificateDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const { toast } = useToast();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: '',
      file: undefined,
    },
  });

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setPreviewUrl(URL.createObjectURL(file));
      form.setValue('file', event.target.files as FileList);
    } else {
        setPreviewUrl(null);
    }
  };

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsProcessing(true);
    try {
      // Simulate text extraction
      const extractedText = `This is a sample extracted text for the certificate titled "${values.title}". It includes details about the recipient, the issuing authority, and the date of issue. This text would normally be extracted from the uploaded document image using OCR technology.`;

      // Call GenAI flow to summarize
      const result = await summarizeCertificateContent({ text: extractedText });
      
      const newCertificate: Certificate = {
        id: new Date().toISOString(),
        title: values.title,
        dateAdded: new Date().toISOString().split('T')[0],
        imageUrl: previewUrl!,
        imageHint: 'custom upload',
        extractedText,
        summary: result.summary,
      };

      addCertificate(newCertificate);
      toast({
        title: 'Success!',
        description: 'Your certificate has been added to the vault.',
      });
      setIsOpen(false);
    } catch (error) {
      console.error('Error processing certificate:', error);
      toast({
        variant: 'destructive',
        title: 'Uh oh! Something went wrong.',
        description: 'There was a problem processing your certificate. Please try again.',
      });
    } finally {
      setIsProcessing(false);
    }
  }

  const resetForm = () => {
    form.reset();
    setPreviewUrl(null);
  };

  return (
    <Dialog open={isOpen} onOpenChange={isOpen => {
        setIsOpen(isOpen);
        if(!isOpen) resetForm();
    }}>
      <DialogTrigger asChild>
        <Button>
          <FilePlus className="mr-2" />
          Add Certificate
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Add a New Certificate</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Certificate Title</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g., B.S. in Computer Science" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="file"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Certificate Image</FormLabel>
                  <FormControl>
                    <div className="flex items-center justify-center w-full">
                        <label htmlFor="dropzone-file" className="flex flex-col items-center justify-center w-full h-48 border-2 border-dashed rounded-lg cursor-pointer bg-muted/50 hover:bg-muted">
                            {previewUrl ? (
                                <div className="relative w-full h-full">
                                    <Image src={previewUrl} alt="Certificate preview" layout="fill" objectFit="contain" className="rounded-lg p-2" />
                                </div>
                            ) : (
                                <div className="flex flex-col items-center justify-center pt-5 pb-6">
                                    <Upload className="w-8 h-8 mb-4 text-muted-foreground" />
                                    <p className="mb-2 text-sm text-muted-foreground"><span className="font-semibold">Click to upload</span> or drag and drop</p>
                                    <p className="text-xs text-muted-foreground">PNG, JPG, or GIF (MAX. 800x400px)</p>
                                </div>
                            )}
                            <Input id="dropzone-file" type="file" className="hidden" accept="image/*" onChange={handleFileChange} />
                        </label>
                    </div> 
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline" disabled={isProcessing}>
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" disabled={isProcessing}>
                {isProcessing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  'Save Certificate'
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
