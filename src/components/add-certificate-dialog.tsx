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
import { Loader2, Camera, RefreshCcw, Check, Pencil, Upload, ArrowRight, X, WifiOff, Wand2 } from 'lucide-react';
import { processCertificateImage } from '@/ai/flows/summarize-certificate-content';
import { straightenCertificate } from '@/ai/flows/straighten-certificate';
import { useToast } from '@/hooks/use-toast';
import type { Certificate } from '@/lib/types';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { addCertificate } from '@/lib/db';
import { cn } from '@/lib/utils';
import { Textarea } from '@/components/ui/textarea';
import ImageManualCropper from './image-manual-cropper';
import * as pdfjs from 'pdfjs-dist';

// Set worker source for PDF.js
pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;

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

const generatePdfThumbnailFallback = (): string => {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 250;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.roundRect(160, 50, 80, 110, 8);
    ctx.fill();
    
    ctx.fillStyle = 'white';
    ctx.font = 'bold 24px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PDF', 200, 110);
    
    ctx.font = '14px Inter, sans-serif';
    ctx.fillText('Document', 200, 135);
    
    return canvas.toDataURL('image/png');
};

const getPdfPreview = async (dataUri: string): Promise<string> => {
  try {
    const loadingTask = pdfjs.getDocument(dataUri);
    const pdf = await loadingTask.promise;
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 1.5 });
    
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas context failed');
    
    canvas.height = viewport.height;
    canvas.width = viewport.width;
    
    await page.render({ 
      canvasContext: context, 
      viewport: viewport 
    }).promise;
    
    return canvas.toDataURL('image/webp', 0.8);
  } catch (e) {
    console.error('PDF rendering failed:', e);
    return generatePdfThumbnailFallback();
  }
};

export function AddCertificateDialog({ open, onOpenChange, onCertificateAdded, initialImage }: AddCertificateDialogProps) {
  const [step, setStep] = useState<'method' | 'scan' | 'manual-crop' | 'confirm' | 'confirm-expiry' | 'finalize'>('method');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isStraightening, setIsStraightening] = useState(false);
  const [isFileReading, setIsFileReading] = useState(false);
  const [hasCameraPermission, setHasCameraPermission] = useState(true);
  const [rawImage, setRawImage] = useState<string | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [extractedText, setExtractedText] = useState<string | null>(null);
  const [processingMessage, setProcessingMessage] = useState('Analyzing your document...');
  const [showFlash, setShowFlash] = useState(false);
  const formId = 'add-cert-form';

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { toast } = useToast();
  const router = useRouter();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { title: '', expiryDate: '', type: 'Certification', notes: '' },
  });

  const resetAll = (closeDialog: boolean = true) => {
    setStep('method');
    setIsProcessing(false);
    setIsStraightening(false);
    setIsFileReading(false);
    setRawImage(null);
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
        const handleInitialFile = async () => {
            if (initialImage.startsWith('data:application/pdf')) {
                setIsFileReading(true);
                setRawImage(initialImage);
                const preview = await getPdfPreview(initialImage);
                setCapturedImage(preview);
                setIsFileReading(false);
                setStep('confirm');
            } else {
                setRawImage(initialImage);
                setStep('manual-crop');
            }
        };
        handleInitialFile();
    }
  }, [initialImage, open]);

  const startCamera = useCallback(async () => {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: 'environment',
                width: { ideal: 1920 },
                height: { ideal: 1080 },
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

        if (video && canvas) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;

            const context = canvas.getContext('2d');
            if(context){
                context.drawImage(video, 0, 0);
                setShowFlash(true);

                setTimeout(() => {
                    const dataUri = canvas.toDataURL('image/webp', 0.9);
                    setRawImage(dataUri);
                    setStep('manual-crop');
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
      reader.onload = async (e) => {
        const dataUri = e.target?.result as string;
        if (file.type === 'application/pdf') {
            setRawImage(dataUri);
            const preview = await getPdfPreview(dataUri);
            setCapturedImage(preview);
            setStep('confirm');
        } else {
            setRawImage(dataUri);
            setStep('manual-crop');
        }
        setIsFileReading(false);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleManualCropComplete = (croppedDataUri: string) => {
    setCapturedImage(croppedDataUri);
    setStep('confirm');
  };
  
   const handleManualFallback = useCallback((reason?: string) => {
        toast({
            title: 'Manual Mode Enabled',
            description: reason ? `${reason}. AI processing skipped.` : 'Please enter details manually.',
            variant: 'default',
            duration: 5000,
        });
        setExtractedText(reason ? `Analysis skipped: ${reason}.` : 'Manual entry.');
        form.reset({ title: '', expiryDate: '', type: 'Certification', notes: '' });
        setIsProcessing(false);
        setStep('finalize');
    }, [toast, form]);

  const handleProcessImage = async () => {
    if (!capturedImage || !rawImage) return;

    setIsProcessing(true);
    setProcessingMessage('Analyzing your document...');
    setStep('finalize');
    
    // Check if offline
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
        handleManualFallback('Offline mode detected');
        return;
    }

    try {
        const dataToProcess = rawImage.startsWith('data:application/pdf') ? rawImage : capturedImage;
        const result = await processCertificateImage({ imageDataUri: dataToProcess });

        if (result.error || !result.extractedText) {
            handleManualFallback(result.error || "Analysis failed");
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
        handleManualFallback('Unable to reach AI server');
    }
  };

  const handleAutoStraighten = async () => {
    if (!rawImage || rawImage.startsWith('data:application/pdf')) return;

    setIsStraightening(true);
    try {
      const result = await straightenCertificate({ imageDataUri: rawImage });
      if (result.straightenedImageUrl) {
        setCapturedImage(result.straightenedImageUrl);
        setRawImage(result.straightenedImageUrl); // Use the cleaner version as base for further actions if needed
        toast({
          title: 'Auto-Straighten Complete',
          description: 'Document has been digitized and straightened.',
        });
      } else {
        toast({
          variant: 'destructive',
          title: 'Straightening Failed',
          description: result.error || 'The AI could not straighten this image.',
        });
      }
    } catch (e) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to connect to straightening service.',
      });
    } finally {
      setIsStraightening(false);
    }
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!capturedImage || !extractedText || !rawImage) {
        toast({ variant: 'destructive', title: 'Error', description: 'Missing certificate data.' });
        return;
    }
    const isPdf = rawImage.startsWith('data:application/pdf');
    const newCertificate: Certificate = {
      id: crypto.randomUUID(),
      title: values.title,
      imageUrl: capturedImage,
      imageHint: isPdf ? 'pdf document page 1' : 'scanned certificate',
      extractedText,
      type: values.type,
      expiryDate: values.expiryDate ? values.expiryDate.split('/').reverse().join('-') : null,
      notes: values.notes || null,
      pinned: false,
      notifiedSteps: [],
      pdfUrl: isPdf ? rawImage : null,
    };
    
    try {
        const newId = await addCertificate(newCertificate);
        onCertificateAdded();
        toast({ title: 'Success!', description: 'Your certificate has been added.' });
        resetAll(true);
        router.push(`/certificate/${encodeURIComponent(newId)}`);
    } catch (e) {
        toast({ variant: 'destructive', title: 'Error', description: 'Could not save certificate.' });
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
      <DialogContent className={cn(
          "sm:max-w-xl max-h-[90vh] p-0 flex flex-col overflow-hidden", 
          (step === 'scan' || step === 'manual-crop') && 'sm:max-w-4xl w-full sm:p-0 h-[85vh]'
        )}>
        
        {step === 'finalize' ? (
          <DialogHeader className="p-6 border-b shrink-0 flex flex-row justify-between items-center sticky top-0 bg-background z-10">
            <DialogTitle>Finalize Certificate</DialogTitle>
            <Button type="submit" form={formId} size="lg">Save</Button>
          </DialogHeader>
        ) : (step !== 'scan' && step !== 'manual-crop') && (
            <DialogHeader className="p-6 pb-4 border-b shrink-0">
              <DialogTitle>Add a New Certificate</DialogTitle>
            </DialogHeader>
        )}

        {step === 'scan' ? (
          <div className="w-full h-full flex flex-col bg-black overflow-hidden relative">
                <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" autoPlay playsInline muted />
                
                {showFlash && <div className="absolute inset-0 z-50 bg-white" />}
                
                <div className="absolute inset-0 z-10 pointer-events-none border-[40px] border-black/40" />

                <div className="absolute bottom-0 left-0 right-0 z-20 bg-black/50 backdrop-blur-md flex items-center justify-around p-8">
                    <Button variant="ghost" size="icon" className="text-white h-12 w-12" onClick={() => setStep('method')}>
                        <X size={32} />
                    </Button>
                    <button
                        onClick={handleCapture}
                        disabled={!hasCameraPermission}
                        className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center active:scale-95 transition-transform"
                    >
                        <div className="w-16 h-16 rounded-full bg-white" />
                    </button>
                    <div className="w-12 h-12" />
                </div>

                {!hasCameraPermission && (
                    <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-background/90 p-4 text-center">
                        <p className="text-destructive font-medium mb-4">Camera access denied.</p>
                        <Button onClick={startCamera}>Try Again</Button>
                    </div>
                )}
            <canvas ref={canvasRef} className="hidden" />
          </div>
        ) : step === 'manual-crop' && rawImage ? (
            <ImageManualCropper 
              imageSrc={rawImage}
              onCropComplete={handleManualCropComplete}
              onCancel={() => setStep('method')}
            />
        ) : step === 'finalize' ? (
            <div className="flex-1 overflow-y-auto">
                {isProcessing ? (
                    <div className="flex flex-col items-center justify-center p-12 space-y-4 text-center">
                        <div className="relative">
                            <Loader2 className="h-12 w-12 animate-spin text-primary opacity-20" />
                            <div className="absolute inset-0 flex items-center justify-center">
                                <div className="h-2 w-2 rounded-full bg-primary animate-ping" />
                            </div>
                        </div>
                        <div>
                            <p className="text-lg font-medium">{processingMessage}</p>
                            <p className="text-sm text-muted-foreground mt-1">This may take a few seconds while we extract the text.</p>
                        </div>
                        <Button variant="outline" size="sm" onClick={() => handleManualFallback('Cancelled')}>
                            Skip and Enter Manually
                        </Button>
                    </div>
                ) : extractedText ? (
                    <Form {...form}>
                        <form id={formId} onSubmit={form.handleSubmit(onSubmit)} className="p-6 space-y-4">
                            <FormField
                              control={form.control}
                              name="title"
                              render={({ field }) => (
                                  <FormItem>
                                      <FormLabel className="flex items-center"><Pencil className="mr-2 h-4 w-4"/> Certificate Title</FormLabel>
                                      <FormControl>
                                          <Input placeholder="e.g., Site Safety Ticket" {...field} />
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
                        <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*,application/pdf" className="hidden" />
                        
                        {typeof navigator !== 'undefined' && !navigator.onLine && (
                            <div className="flex items-center justify-center gap-2 p-3 bg-muted rounded-md text-sm text-muted-foreground mt-4">
                                <WifiOff size={16} />
                                <span>You are currently offline. AI analysis is unavailable.</span>
                            </div>
                        )}
                    </div>
                )}
                 {step === 'confirm' && capturedImage && (
                  <div className="space-y-4">
                    <div className="relative aspect-[1.6/1] w-full border rounded-md overflow-hidden bg-slate-900">
                      <Image src={capturedImage} alt="Captured certificate" fill className="object-contain" />
                      {isStraightening && (
                        <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center z-20">
                           <Loader2 className="h-10 w-10 animate-spin text-white mb-2" />
                           <p className="text-white text-sm font-medium">Straightening...</p>
                        </div>
                      )}
                    </div>
                    <DialogDescription>
                      {rawImage?.startsWith('data:application/pdf') ? "PDF document detected. Ready to process." : "This is how your certificate will be stored."}
                    </DialogDescription>
                    <div className="flex flex-wrap justify-end gap-2">
                      {!rawImage?.startsWith('data:application/pdf') && (
                        <>
                          <Button 
                            variant="secondary" 
                            onClick={handleAutoStraighten} 
                            disabled={isStraightening || (typeof navigator !== 'undefined' && !navigator.onLine)}
                          >
                             {isStraightening ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
                             Auto-Straighten
                          </Button>
                          <Button variant="outline" onClick={() => setStep('manual-crop')} disabled={isStraightening}>
                              <RefreshCcw className="mr-2 h-4 w-4" /> Recrop
                          </Button>
                        </>
                      )}
                      <Button onClick={handleProcessImage} disabled={isStraightening}>
                        <Check className="mr-2 h-4 w-4" /> 
                        {typeof navigator !== 'undefined' && !navigator.onLine ? 'Continue Manually' : 'Analyze & Save'}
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
                        <div className="relative aspect-[1.6/1] w-full border rounded-md overflow-hidden bg-slate-900">
                          <Image src={capturedImage} alt="Captured certificate" fill className="object-contain" />
                        </div>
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
                                    <ArrowRight className="ml-2 h-4 w-4" />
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
