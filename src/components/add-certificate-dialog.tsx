// v1.2.0 - Ergonomics and Presentation Update.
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
import { Loader2, Camera, RefreshCcw, Check, Pencil, Upload, ArrowRight, Smartphone } from 'lucide-react';
import { processCertificateImage, ProcessCertificateImageOutput } from '@/ai/flows/summarize-certificate-content';
import { useToast } from '@/hooks/use-toast';
import type { Certificate } from '@/lib/types';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { addCertificate } from '@/lib/db';
import { useOrientation } from '@/hooks/use-orientation';
import { AnimatePresence, motion } from 'framer-motion';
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
  const [showRotateNudge, setShowRotateNudge] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const router = useRouter();
  const isLandscape = useOrientation();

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
    let nudgeTimer: NodeJS.Timeout | undefined;
    if (open && step === 'scan') {
      startCamera();
      if (!isLandscape) {
          setShowRotateNudge(true);
          nudgeTimer = setTimeout(() => {
              setShowRotateNudge(false);
          }, 3000);
      } else {
          setShowRotateNudge(false);
      }
    } else if (!open || step !== 'scan') {
      // Cleanup camera stream when dialog is closed or step changes
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    }
    return () => {
        if (nudgeTimer) clearTimeout(nudgeTimer);
    };
  }, [open, step, startCamera, isLandscape]);


    const handleCapture = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video && canvas) {
            // Crop a 1.6:1 landscape rectangle from the center of the video feed.
            const sourceWidth = video.videoWidth; // e.g. 1280
            const sourceHeight = video.videoHeight; // e.g. 720
            const targetAspectRatio = 1.6;

            let cropWidth, cropHeight, cropX, cropY;

            // Determine crop dimensions based on the video's aspect ratio
            if ((sourceWidth / sourceHeight) > targetAspectRatio) {
                // Video is wider than target, so crop the width
                cropHeight = sourceHeight;
                cropWidth = sourceHeight * targetAspectRatio;
                cropX = (sourceWidth - cropWidth) / 2;
                cropY = 0;
            } else {
                // Video is taller than target, so crop the height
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

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
        if (!isOpen) {
            document.body.style.pointerEvents = 'auto';
        }
        onOpenChange(isOpen);
    }}>
      <DialogContent className="sm:max-w-xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add a New Certificate</DialogTitle>
        </DialogHeader>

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
          <div className="space-y-4 relative">
            <div className="relative w-full aspect-video bg-black rounded-md overflow-hidden">
              <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
               <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-black/50 text-white text-xs px-2 py-1 rounded">
                Align Certificate Horizontally
              </div>
              <AnimatePresence>
                {showRotateNudge && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/60 text-white px-3 py-1.5 rounded-lg z-20 text-sm flex items-center gap-2"
                    >
                        <Smartphone />
                        <span>Rotate for landscape scan</span>
                    </motion.div>
                )}
              </AnimatePresence>
              {!hasCameraPermission && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/90 p-4 text-center">
                      <p className="text-destructive font-medium mb-4">Camera access denied.</p>
                      <Button onClick={startCamera}>Try Again</Button>
                  </div>
              )}
            </div>
            <div className={cn("flex", isLandscape ? "justify-start" : "justify-between")}>
              <Button variant="outline" onClick={() => setStep('method')}>Back</Button>
               {!isLandscape && (
                <Button onClick={handleCapture} disabled={!hasCameraPermission}>
                    <Camera className="mr-2" />
                    Capture
                </Button>
               )}
            </div>
             {isLandscape && (
                <div className="absolute right-6 top-1/2 -translate-y-1/2 z-10 flex items-center justify-center">
                    <Button 
                        onClick={handleCapture} 
                        disabled={!hasCameraPermission}
                        className="w-20 h-20 rounded-full bg-white/80 hover:bg-white focus:ring-4 focus:ring-white/50 border-4 border-white shadow-2xl p-0"
                        aria-label="Capture photo"
                    >
                        <div className="w-full h-full rounded-full border-2 border-slate-800" />
                    </Button>
                </div>
            )}
            <canvas ref={canvasRef} className="hidden" />
          </div>
        )}

        {step === 'confirm' && capturedImage && (
          <div className="space-y-4">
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
           <div className="space-y-4">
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
