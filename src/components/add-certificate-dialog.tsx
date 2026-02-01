// v1.3.0 - Implemented Adaptive Crop for Card/Page formats.
'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Loader2, Camera, RefreshCcw, Check, Pencil, Upload, ArrowRight, RectangleHorizontal, RectangleVertical, X } from 'lucide-react';
import { processCertificateImage, ProcessCertificateImageOutput } from '@/ai/flows/summarize-certificate-content';
import { useToast } from '@/hooks/use-toast';
import type { Certificate } from '@/lib/types';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { addCertificate } from '@/lib/db';
import { cn } from '@/lib/utils';

const formSchema = z.object({
  title: z.string().min(3, { message: 'Title must be at least 3 characters long.' }),
  expiryDate: z.string().optional().nullable().refine((val) => {
      if (!val || val === '') return true;
      const regex = /^(0[1-9]|[12][0-9]|3[01])\/(0[1-9]|1[0-2])\/\d{4}$/;
      if(!regex.test(val)) return false;
      const [day, month, year] = val.split('/').map(Number);
      try {
        const date = new Date(year, month - 1, day);
        if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
          return false;
        }
        return true;
      } catch {
        return false;
      }
    }, { message: 'Please enter a valid date in DD/MM/YYYY format.' }),
  type: z.enum(['Orientation', 'Certification'], {
    required_error: 'You must select a type.',
  }),
});

interface AddCertificateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCertificateAdded: () => void;
  initialImage?: string | null;
}

export function AddCertificateDialog({ open, onOpenChange, onCertificateAdded, initialImage }: AddCertificateDialogProps) {
  const [step, setStep] = useState<'method' | 'scan' | 'confirm' | 'confirm-expiry' | 'finalize'>('method');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isFileReading, setIsFileReading] = useState(false);
  const [hasCameraPermission, setHasCameraPermission] = useState(true);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [extractedText, setExtractedText] = useState<string | null>(null);
  const [processingMessage, setProcessingMessage] = useState('Analyzing your document...');
  const [cropMode, setCropMode] = useState<'card' | 'page'>('card');

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const router = useRouter();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { title: '', expiryDate: '', type: 'Certification' },
  });

  const resetAll = (closeDialog: boolean = true) => {
    setStep('method');
    setIsProcessing(false);
    setIsFileReading(false);
    setCapturedImage(null);
    setExtractedText(null);
    setProcessingMessage('Analyzing your document...');
    form.reset();
    if (closeDialog) {
        onOpenChange(false);
    }
  };
  
  useEffect(() => {
    if (initialImage && open) {
        setCapturedImage(initialImage);
        setStep('confirm');
    }
  }, [initialImage, open]);

  const startCamera = useCallback(async () => {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: 'environment',
                width: { ideal: 1280 },
                height: { ideal: 720 },
            },
        });
        setHasCameraPermission(true);
        if (videoRef.current) {
            videoRef.current.srcObject = stream;
        }
    } catch (error) {
        console.error('Error accessing camera:', error);
        setHasCameraPermission(false);
        toast({
            variant: 'destructive',
            title: 'Camera access denied',
            description: 'Please grant camera permission in your browser settings.',
        });
    }
  }, [toast]);

  useEffect(() => {
    if (open && step === 'scan') {
      startCamera();
    } else if (!open || step !== 'scan') {
      // Cleanup camera stream when dialog is closed or step changes
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    }
  }, [open, step, startCamera]);


    const handleCapture = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video && canvas) {
            const sourceWidth = video.videoWidth; // e.g., 1280
            const sourceHeight = video.videoHeight; // e.g., 720
            
            const targetAspectRatio = cropMode === 'card' ? 1.6 : (1 / 1.4);

            let cropWidth, cropHeight, cropX, cropY;

            const sourceAspectRatio = sourceWidth / sourceHeight;

            if (sourceAspectRatio > targetAspectRatio) {
                // Source is wider than target crop, so we crop the width.
                cropHeight = sourceHeight;
                cropWidth = sourceHeight * targetAspectRatio;
                cropX = (sourceWidth - cropWidth) / 2;
                cropY = 0;
            } else {
                // Source is taller than target crop (or same ratio)
                cropWidth = sourceWidth;
                cropHeight = sourceWidth / targetAspectRatio;
                cropX = 0;
                cropY = (sourceHeight - cropHeight) / 2;
            }
            
            canvas.width = cropWidth;
            canvas.height = cropHeight;

            const context = canvas.getContext('2d');
            if(context){
                // Use 9-argument drawImage to crop from the center
                context.drawImage(
                    video,
                    cropX,      // source x
                    cropY,      // source y
                    cropWidth,  // source width
                    cropHeight, // source height
                    0,          // destination x
                    0,          // destination y
                    cropWidth,  // destination width
                    cropHeight  // destination height
                );
                const dataUri = canvas.toDataURL('image/webp', 0.8);
                setCapturedImage(dataUri);
                setStep('confirm');
            }
        }
    };
  
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setIsFileReading(true);
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUri = e.target?.result as string;
        setCapturedImage(dataUri);
        setStep('confirm');
        setIsFileReading(false);
      };
      reader.readAsDataURL(file);
    }
  };
  
  const handleProcessImage = async () => {
    if (!capturedImage) return;

    setIsProcessing(true);
    setProcessingMessage('Analyzing your document...');
    setStep('finalize');

    const fallbackToManual = (reason: string) => {
        toast({
            title: 'Scan Failed',
            description: `${reason} Switching to manual entry.`,
            variant: 'destructive'
        });
        setExtractedText('AI processing failed. Please enter details manually.');
        form.setValue('title', 'New Certificate');
        setIsProcessing(false);
        setStep('finalize');
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
        fallbackToManual('You are offline.');
        return;
    }

    try {
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('AI processing timed out after 8 seconds.')), 8000)
      );

      const result = await Promise.race([
        processCertificateImage({ imageDataUri: capturedImage }),
        timeoutPromise
      ]) as ProcessCertificateImageOutput;


      if (result.error || !result.extractedText) {
          throw new Error(result.error || "AI processing failed with no message.");
      }
      
      const { name, expiry, extractedText, type } = result;
      setExtractedText(extractedText);
      if (name) form.setValue('title', name, { shouldValidate: true });
      if (type) form.setValue('type', type);
      
      let expiryFound = false;
      if (expiry) {
        try {
            const [year, month, day] = expiry.split('-');
            if (year && month && day) {
                form.setValue('expiryDate', `${day}/${month}/${year}`);
                expiryFound = true;
            }
        } catch (e) {
            console.error("Error parsing date from AI:", e);
        }
      }
      
      setIsProcessing(false);
      if (!expiryFound) {
          setStep('confirm-expiry');
      }

    } catch (error: any) {
      console.error('Error processing certificate image:', error);
      fallbackToManual(error.message || 'An unexpected error occurred.');
    }
  };

  const handleRetake = () => {
    setCapturedImage(null);
    setExtractedText(null);
    form.reset();
    setStep('scan');
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!capturedImage || !extractedText) {
        toast({ variant: 'destructive', title: 'Error', description: 'Missing certificate data.' });
        return;
    }
    const newCertificate: Certificate = {
      id: crypto.randomUUID(),
      title: values.title,
      imageUrl: capturedImage,
      imageHint: 'scanned certificate',
      extractedText,
      type: values.type,
      expiryDate: values.expiryDate ? values.expiryDate.split('/').reverse().join('-') : null,
      pinned: false,
      notifiedSteps: [],
    };
    
    try {
        const newId = await addCertificate(newCertificate);
        onCertificateAdded();
        toast({ title: 'Success!', description: 'Your certificate has been added.' });
        resetAll(true);
        router.push(`/certificate/${encodeURIComponent(newId)}`);
    } catch (e) {
        toast({ variant: 'destructive', title: 'Error', description: 'Could not save certificate. Please try again.' });
        console.error("Failed to save certificate to DB", e);
        resetAll(true);
    }
  };
  
  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
        document.body.style.pointerEvents = 'auto';
    }
    onOpenChange(isOpen);
  };


  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className={cn("sm:max-w-xl max-h-[90vh] overflow-y-auto", step === 'scan' && 'sm:max-w-4xl w-full p-0 sm:p-0')}>
        
        {step !== 'scan' && (
            <DialogHeader>
              <DialogTitle>Add a New Certificate</DialogTitle>
            </DialogHeader>
        )}

        {step === 'method' && (
            <div className="p-8 text-center space-y-4">
                <h3 className="text-lg font-medium">How would you like to add your certificate?</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Button variant="outline" size="lg" className="h-24 flex-col" onClick={() => setStep('scan')}>
                        <Camera className="h-8 w-8 mb-2" />
                        Scan with Camera
                    </Button>
                    <Button variant="outline" size="lg" className="h-24 flex-col" onClick={() => fileInputRef.current?.click()} disabled={isFileReading}>
                       {isFileReading ? <Loader2 className="h-8 w-8 animate-spin" /> : <Upload className="h-8 w-8 mb-2" />}
                        Upload from File
                    </Button>
                </div>
                <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*" className="hidden" />
            </div>
        )}

        {step === 'scan' && (
          <div className="space-y-0">
            <div className="relative w-full aspect-video bg-black sm:rounded-t-lg overflow-hidden">
                <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover z-10" autoPlay playsInline muted />
    
                {/* Container for overlays, which allows clicks to pass through */}
                <div className="absolute inset-0 z-20 pointer-events-none">
                    {/* The viewfinder frame */}
                    <div
                    className={cn(
                        "absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 border-2 border-white/90 shadow-[0_0_15px_rgba(0,0,0,0.7)] transition-all duration-300",
                        cropMode === 'card' ? 'w-[85%] aspect-[1.6/1]' : 'h-[85%] aspect-[1/1.4]'
                    )}
                    />
                </div>

                {/* Left side: Format Toggle Buttons */}
                <div className="absolute z-30 left-6 top-1/2 -translate-y-1/2 flex flex-col gap-4">
                    <Button
                        variant={cropMode === 'card' ? 'secondary' : 'ghost'}
                        onClick={() => setCropMode('card')}
                        className="h-16 w-16 p-0 text-white bg-black/40 hover:bg-black/60 border-white/50 backdrop-blur-sm pointer-events-auto"
                        aria-label="Card Format"
                    >
                        <RectangleHorizontal size={32} />
                    </Button>
                    <Button
                        variant={cropMode === 'page' ? 'secondary' : 'ghost'}
                        onClick={() => setCropMode('page')}
                        className="h-16 w-16 p-0 text-white bg-black/40 hover:bg-black/60 border-white/50 backdrop-blur-sm pointer-events-auto"
                        aria-label="Page Format"
                    >
                        <RectangleVertical size={32} />
                    </Button>
                </div>

                {/* Right side: Shutter button */}
                <div className="absolute z-30 right-6 top-1/2 -translate-y-1/2">
                    <Button
                        onClick={handleCapture}
                        disabled={!hasCameraPermission}
                        className="group w-20 h-20 rounded-full bg-white/30 backdrop-blur-sm p-1.5 pointer-events-auto active:bg-white/50"
                        aria-label="Capture photo"
                    >
                        <div className="w-full h-full rounded-full bg-white transition-transform duration-100 ease-in-out group-active:scale-90" />
                    </Button>
                </div>

                {/* Top right: Close button */}
                <Button variant="ghost" size="icon" className="absolute top-4 right-4 z-30 pointer-events-auto text-white bg-black/40 hover:bg-black/60" onClick={() => setStep('method')}>
                    <X />
                    <span className="sr-only">Close Camera</span>
                </Button>

                {/* Fallback for no camera permission */}
                {!hasCameraPermission && (
                    <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-background/90 p-4 text-center pointer-events-auto">
                        <p className="text-destructive font-medium mb-4">Camera access denied.</p>
                        <Button onClick={startCamera}>Try Again</Button>
                    </div>
                )}
            </div>
            <canvas ref={canvasRef} className="hidden" />
          </div>
        )}

        {step === 'confirm' && capturedImage && (
          <div className="space-y-4 pt-6">
            <Image src={capturedImage} alt="Captured certificate" width={1280} height={720} className="rounded-md" />
            <DialogDescription>
              A preview of your captured image. If it looks correct, confirm to process.
            </DialogDescription>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={handleRetake}>
                <RefreshCcw className="mr-2" /> Retake
              </Button>
              <Button onClick={handleProcessImage}>
                <Check className="mr-2" /> Confirm and Process
              </Button>
            </div>
          </div>
        )}

        {step === 'confirm-expiry' && capturedImage && (
            <div className="space-y-4 pt-4">
                 <DialogHeader>
                    <DialogTitle>Confirm Expiry Date</DialogTitle>
                    <DialogDescription>
                        We couldn&apos;t detect an expiry date. Please enter one or select an option below.
                    </DialogDescription>
                </DialogHeader>
                <Image src={capturedImage} alt="Captured certificate" width={1280} height={720} className="rounded-md" />
                 <Form {...form}>
                     <form onSubmit={(e) => { e.preventDefault(); setStep('finalize'); }} className="space-y-2">
                         <FormField
                            control={form.control}
                            name="expiryDate"
                            render={({ field }) => (
                                <FormItem className="flex flex-col">
                                <FormLabel>Expiry Date</FormLabel>
                                <FormControl>
                                    <Input
                                        placeholder="DD / MM / YYYY"
                                        inputMode="numeric"
                                        {...field}
                                        value={field.value ?? ''}
                                        onChange={(e) => {
                                            const inputVal = e.target.value;
                                            const digitsOnly = inputVal.replace(/\D/g, '');
                                            let formatted = '';
                                            if (digitsOnly.length > 0) formatted = digitsOnly.slice(0, 2);
                                            if (digitsOnly.length > 2) formatted += '/' + digitsOnly.slice(2, 4);
                                            if (digitsOnly.length > 4) formatted += '/' + digitsOnly.slice(4, 8);
                                            field.onChange(formatted);
                                        }}
                                    />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                         <Button type="submit" className="w-full">
                            Confirm Date &amp; Continue
                            <ArrowRight className="ml-2" />
                        </Button>
                     </form>
                 </Form>
                 <div className="relative py-2">
                    <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
                    <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-background px-2 text-muted-foreground">Or</span>
                    </div>
                </div>
                 <div className="grid grid-cols-2 gap-2">
                     <Button variant="secondary" onClick={() => { form.setValue('expiryDate', null); setStep('finalize'); }}>
                        N/A (No Expiry)
                    </Button>
                     <Button variant="secondary" onClick={() => { form.setValue('expiryDate', '31/12/9999'); setStep('finalize'); }}>
                        Permanent
                    </Button>
                 </div>
            </div>
        )}

        {step === 'finalize' && (
           <div className="space-y-4 pt-6">
            {isProcessing && (
                <div className="flex items-center justify-center p-8 space-x-2 text-muted-foreground bg-muted/50 rounded-md">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>{processingMessage}</span>
                </div>
            )}

            {!isProcessing && extractedText && (
                <>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        <FormField
                          control={form.control}
                          name="title"
                          render={({ field }) => (
                              <FormItem>
                                  <FormLabel className="flex items-center"><Pencil className="mr-2"/> Certificate Title</FormLabel>
                                  <FormControl>
                                      <Input placeholder="e.g., B.S. in Computer Science" {...field} />
                                  </FormControl>
                                  <FormMessage />
                              </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="type"
                          render={({ field }) => (
                            <FormItem className="space-y-3">
                              <FormLabel>Type</FormLabel>
                              <FormControl>
                                <RadioGroup
                                  onValueChange={field.onChange}
                                  defaultValue={field.value}
                                  className="flex flex-col space-y-1"
                                >
                                  <FormItem className="flex items-center space-x-3 space-y-0">
                                    <FormControl>
                                      <RadioGroupItem value="Certification" />
                                    </FormControl>
                                    <FormLabel className="font-normal">Certification</FormLabel>
                                  </FormItem>
                                  <FormItem className="flex items-center space-x-3 space-y-0">
                                    <FormControl>
                                      <RadioGroupItem value="Orientation" />
                                    </FormControl>
                                    <FormLabel className="font-normal">Orientation</FormLabel>
                                  </FormItem>
                                </RadioGroup>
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
                                <FormLabel>Expiry Date (Optional)</FormLabel>
                                <FormControl>
                                    <Input
                                        placeholder="DD / MM / YYYY"
                                        inputMode="numeric"
                                        {...field}
                                        value={field.value ?? ''}
                                        onChange={(e) => {
                                            const inputVal = e.target.value;
                                            const digitsOnly = inputVal.replace(/\D/g, '');
                                            let formatted = '';
                                            if (digitsOnly.length > 0) formatted = digitsOnly.slice(0, 2);
                                            if (digitsOnly.length > 2) formatted += '/' + digitsOnly.slice(2, 4);
                                            if (digitsOnly.length > 4) formatted += '/' + digitsOnly.slice(4, 8);
                                            field.onChange(formatted);
                                        }}
                                    />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => resetAll(false)}>
                                Add Another
                            </Button>
                            <Button type="submit">Save Certificate</Button>
                        </DialogFooter>
                    </form>
                </Form>
                </>
            )}
           </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
