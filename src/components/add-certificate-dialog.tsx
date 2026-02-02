// v1.4.0 - Header Actions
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
  DialogDescription,
} from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Loader2, Camera, RefreshCcw, Check, Pencil, Upload, ArrowRight, RectangleHorizontal, RectangleVertical, X } from 'lucide-react';
import { processCertificateImage } from '@/ai/flows/summarize-certificate-content';
import { useToast } from '@/hooks/use-toast';
import type { Certificate } from '@/lib/types';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { addCertificate } from '@/lib/db';
import { cn } from '@/lib/utils';
import { useOrientation } from '@/hooks/use-orientation';
import { Textarea } from '@/components/ui/textarea';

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
  notes: z.string().optional().nullable(),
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
  const [showFlash, setShowFlash] = useState(false);
  const isLandscape = useOrientation();
  const formId = 'add-cert-form';

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const viewfinderRef = useRef<HTMLDivElement>(null);

  const { toast } = useToast();
  const router = useRouter();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { title: '', expiryDate: '', type: 'Certification', notes: '' },
  });

  const resetAll = (closeDialog: boolean = true) => {
    setStep('method');
    setIsProcessing(false);
    setIsFileReading(false);
    setCapturedImage(null);
    setExtractedText(null);
    setProcessingMessage('Analyzing your document...');
    setShowFlash(false);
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
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    }
  }, [open, step, startCamera]);


    const handleCapture = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        const viewfinder = viewfinderRef.current;

        if (video && canvas && viewfinder) {
            const videoRect = video.getBoundingClientRect();
            const viewfinderRect = viewfinder.getBoundingClientRect();

            // This logic accounts for 'object-cover' behavior, where the video is
            // scaled to fill the container and centered, potentially cropping the sides or top/bottom.
            const scale = Math.max(
                videoRect.width / video.videoWidth,
                videoRect.height / video.videoHeight
            );
            
            const videoRenderedOffsetX = (videoRect.width - video.videoWidth * scale) / 2;
            const videoRenderedOffsetY = (videoRect.height - video.videoHeight * scale) / 2;
            
            const viewfinderOffsetX = viewfinderRect.left - videoRect.left;
            const viewfinderOffsetY = viewfinderRect.top - videoRect.top;
            
            // Calculate the source coordinates in the original video stream
            const sx = (viewfinderOffsetX - videoRenderedOffsetX) / scale;
            const sy = (viewfinderOffsetY - videoRenderedOffsetY) / scale;
            const sWidth = viewfinderRect.width / scale;
            const sHeight = viewfinderRect.height / scale;

            const targetWidth = cropMode === 'card' ? 2000 : 1500;
            // Preserve the aspect ratio of the viewfinder for the output
            const targetHeight = targetWidth * (viewfinderRect.height / viewfinderRect.width);

            canvas.width = targetWidth;
            canvas.height = targetHeight;

            const context = canvas.getContext('2d');
            if(context){
                // AI Contrast Prep: Make text 'pop' for OCR
                context.filter = 'contrast(1.1) saturate(1.1)';

                // Clear canvas to ensure no ghost edges remain.
                context.clearRect(0, 0, canvas.width, canvas.height);
                
                // Draw only the pixels from inside the viewfinder onto the canvas
                context.drawImage(
                    video,
                    sx, sy, sWidth, sHeight,
                    0, 0, targetWidth, targetHeight
                );

                setShowFlash(true);

                setTimeout(() => {
                    const dataUri = canvas.toDataURL('image/webp', 0.8);
                    setCapturedImage(dataUri);
                    setStep('confirm');
                    setShowFlash(false);
                }, 100);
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
  
   const handleManualFallback = useCallback((reason?: string) => {
        toast({
            title: 'AI busy',
            description: reason ? `${reason}. Please enter details manually.` : 'Please enter details manually.',
            variant: 'destructive',
            duration: 5000,
        });
        setExtractedText(reason ? `AI processing failed: ${reason}. Please enter details manually.` : 'AI processing failed. Please enter details manually.');
        form.reset({ title: '', expiryDate: '', type: 'Certification', notes: '' });
        setIsProcessing(false);
        setStep('finalize');
    }, [toast, form]);

  const handleProcessImage = async () => {
    if (!capturedImage) return;

    setIsProcessing(true);
    setProcessingMessage('Analyzing your document...');
    setStep('finalize');
    
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
        handleManualFallback('You are offline');
        return;
    }

    try {
        const result = await processCertificateImage({ imageDataUri: capturedImage });

        if (result.error || !result.extractedText) {
            const errorMessage = result.error || "AI did not return structured data.";
            console.error(`Gemini API call failed. Error:`, errorMessage);

            let specificReason = 'An unexpected error occurred';
             if (errorMessage.includes('429')) {
                specificReason = 'AI Quota Reached. Please wait and try again.';
            } else if (errorMessage.includes('400')) {
                specificReason = 'Invalid data sent to AI (Bad Request)';
            } else if (errorMessage.includes('timed out')) {
                 specificReason = 'The AI service timed out';
            }
            
            handleManualFallback(specificReason);
            return;
        }

        const { name, expiry, extractedText, type, notes } = result;
        setExtractedText(extractedText);
        if (name) form.setValue('title', name, { shouldValidate: true });
        if (type) form.setValue('type', type);
        if (notes) form.setValue('notes', notes);
        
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
        const errorMessage = error.message || 'An unknown error occurred.';
        console.error(`Client-side processing error:`, error);
        
        let specificReason = 'An unexpected error occurred';
         if (errorMessage.includes('timed out')) {
            specificReason = 'The AI service timed out';
        }
        
        handleManualFallback(specificReason);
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
      notes: values.notes || null,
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
        resetAll(false);
    }
    onOpenChange(isOpen);
  };


  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className={cn("sm:max-w-xl max-h-[90vh] p-0 flex flex-col", step === 'scan' && 'sm:max-w-4xl w-full sm:p-0 h-[85vh]')}>
        
        {step === 'finalize' ? (
          <DialogHeader className="p-6 border-b shrink-0 flex flex-row justify-between items-center sticky top-0 bg-background z-10">
            <DialogTitle>Finalize Certificate</DialogTitle>
            <Button type="submit" form={formId} size="lg">Save</Button>
          </DialogHeader>
        ) : step !== 'scan' && (
            <DialogHeader className="p-6 pb-4 border-b shrink-0">
              <DialogTitle>Add a New Certificate</DialogTitle>
            </DialogHeader>
        )}

        {step === 'scan' ? (
          <div className="w-full h-full flex flex-col bg-black sm:rounded-lg overflow-hidden">
                <div className="relative w-full flex-1 overflow-hidden pointer-events-none">
                    <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover z-0" autoPlay playsInline muted />
                    
                    {showFlash && <div className="absolute inset-0 z-50 bg-green-400/50" />}
                    
                    <div 
                        ref={viewfinderRef}
                        className={cn(
                            "absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 border-2 border-white/90 shadow-[0_0_15px_rgba(0,0,0,0.7)] transition-all duration-300",
                             cropMode === 'card' ? 'w-[85%] aspect-[1.6/1]' : 'h-[85%] aspect-[1/1.4]'
                        )}
                    />
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-black/50 text-white text-xs font-medium px-2 py-1 rounded-full">
                        Align Certificate Horizontally
                    </div>
                </div>

                <div className="w-full bg-background/10 backdrop-blur-sm flex items-center justify-around p-4 gap-4">
                    <Button variant="ghost" size="icon" className="text-white w-16 h-16 pointer-events-auto" onClick={() => setStep('method')}>
                        <X size={32} />
                        <span className="sr-only">Close Camera</span>
                    </Button>
                    <Button
                        onClick={handleCapture}
                        disabled={!hasCameraPermission}
                        className="group w-20 h-20 rounded-full bg-white/30 p-1.5 pointer-events-auto active:bg-white/50"
                        aria-label="Capture photo"
                    >
                        <div className="w-full h-full rounded-full bg-white transition-transform duration-100 ease-in-out group-active:scale-90" />
                    </Button>
                    <Button
                        variant="ghost"
                        onClick={() => setCropMode(mode => mode === 'card' ? 'page' : 'card')}
                        className="w-16 h-16 p-0 text-white pointer-events-auto"
                        aria-label="Toggle Crop Mode"
                    >
                        {cropMode === 'card' ? <RectangleHorizontal size={32}/> : <RectangleVertical size={32}/>}
                    </Button>
                </div>

                {!hasCameraPermission && (
                    <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-background/90 p-4 text-center pointer-events-auto">
                        <p className="text-destructive font-medium mb-4">Camera access denied.</p>
                        <Button onClick={startCamera}>Try Again</Button>
                    </div>
                )}
            <canvas ref={canvasRef} className="hidden" />
          </div>
        ) : step === 'finalize' ? (
            <div className="flex-1 overflow-y-auto">
                {isProcessing ? (
                    <div className="flex items-center justify-center p-8 space-x-2 text-muted-foreground bg-muted/50 rounded-md m-6">
                        <Loader2 className="h-5 w-5 animate-spin" />
                        <span>{processingMessage}</span>
                    </div>
                ) : extractedText ? (
                    <Form {...form}>
                        <form id={formId} onSubmit={form.handleSubmit(onSubmit)} className="p-6 space-y-4">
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
                            <FormField
                              control={form.control}
                              name="notes"
                              render={({ field }) => (
                                  <FormItem>
                                      <FormLabel>Notes (URL, Phone, etc.)</FormLabel>
                                      <FormControl>
                                          <Textarea
                                            placeholder="e.g., Company: ACME Inc., Phone: 555-1234"
                                            className="min-h-[60px] resize-y"
                                            {...field}
                                            value={field.value ?? ''}
                                          />
                                      </FormControl>
                                      <FormMessage />
                                  </FormItem>
                              )}
                            />
                        </form>
                    </Form>
                ) : null}
            </div>
        ) : (
            <div className="flex-1 overflow-y-auto p-6">
                {step === 'method' && (
                    <div className="pt-2 text-center space-y-4">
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
                    <div className="space-y-4">
                         <DialogHeader className="text-left px-0">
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
                            <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-white/5" /></div>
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
            </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
