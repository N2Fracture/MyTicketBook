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
} from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Loader2, Camera, RefreshCcw, Check, Upload, ArrowRight, X, Smartphone } from 'lucide-react';
import { processCertificateImage } from '@/ai/flows/summarize-certificate-content';
import { useToast } from '@/hooks/use-toast';
import type { Certificate } from '@/lib/types';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { addCertificate } from '@/lib/db';
import { cn } from '@/lib/utils';
import { Textarea } from '@/components/ui/textarea';
import ImageManualCropper from './image-manual-cropper';
import { useOrientation } from '@/hooks/use-orientation';

const getPdfPreview = async (dataUri: string): Promise<string> => {
  if (typeof window === 'undefined') return '';
  try {
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;
    
    const loadingTask = pdfjs.getDocument(dataUri);
    const pdf = await loadingTask.promise;
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 1.5 });
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas context failed');
    canvas.height = viewport.height;
    canvas.width = viewport.width;
    await page.render({ canvasContext: context, viewport: viewport }).promise;
    return canvas.toDataURL('image/webp', 0.8);
  } catch (e) {
    console.error('PDF preview error:', e);
    return "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
  }
};

const formSchema = z.object({
  title: z.string().min(3, { message: 'Title must be at least 3 characters long.' }),
  expiryDate: z.string().optional().nullable().refine((val) => {
      if (!val || val === '') return true;
      const regex = /^(0[1-9]|[12][0-9]|3[01])\/(0[1-9]|1[0-2])\/\d{4}$/;
      return regex.test(val);
    }, { message: 'Use DD/MM/YYYY format.' }),
  type: z.enum(['Orientation', 'Certification'], {
    required_error: 'Select a type.',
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
  const [step, setStep] = useState<'method' | 'scan' | 'manual-crop' | 'confirm' | 'confirm-expiry' | 'finalize'>('method');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isFileReading, setIsFileReading] = useState(false);
  const [rawImage, setRawImage] = useState<string | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [extractedText, setExtractedText] = useState<string | null>(null);
  const [processingMessage, setProcessingMessage] = useState('Analyzing document...');
  const [showFlash, setShowFlash] = useState(false);
  
  // Spirit level state
  const [pitch, setPitch] = useState(0);
  const [roll, setRoll] = useState(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isLandscape = useOrientation();
  const { toast } = useToast();
  const router = useRouter();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { title: '', expiryDate: '', type: 'Certification', notes: '' },
  });

  const resetAll = (closeDialog: boolean = true) => {
    setStep('method');
    setIsProcessing(false);
    setRawImage(null);
    setCapturedImage(null);
    setExtractedText(null);
    form.reset();
    if (closeDialog) onOpenChange(false);
  };
  
  // Device orientation for level indicator
  useEffect(() => {
    if (step === 'scan' && typeof window !== 'undefined') {
        const handleOrientation = (e: DeviceOrientationEvent) => {
            setPitch(e.beta || 0); // front-back tilt
            setRoll(e.gamma || 0);  // left-right tilt
        };
        window.addEventListener('deviceorientation', handleOrientation);
        return () => window.removeEventListener('deviceorientation', handleOrientation);
    }
  }, [step]);

  useEffect(() => {
    if (initialImage && open) {
        const handleInitialFile = async () => {
            try {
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
            } catch (e) {
                setIsFileReading(false);
            }
        };
        handleInitialFile();
    }
  }, [initialImage, open]);

  const startCamera = useCallback(async () => {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        if (videoRef.current) videoRef.current.srcObject = stream;
    } catch (error) {
        toast({ variant: 'destructive', title: 'Camera Access Denied' });
    }
  }, [toast]);

  useEffect(() => {
    if (open && step === 'scan') startCamera();
    return () => {
      if (videoRef.current?.srcObject) {
        (videoRef.current.srcObject as MediaStream).getTracks().forEach(track => track.stop());
      }
    };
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
                setRawImage(canvas.toDataURL('image/webp', 0.9));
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
    setExtractedText(reason || 'Manual entry.');
    form.reset({ title: '', expiryDate: '', type: 'Certification', notes: '' });
    setIsProcessing(false);
    setStep('finalize');
  }, [form]);

  const handleProcessImage = async () => {
    if (!capturedImage || !rawImage) return;
    setIsProcessing(true);
    setProcessingMessage('Analyzing document...');
    setStep('finalize');
    try {
        const result = await processCertificateImage({ imageDataUri: rawImage.startsWith('data:application/pdf') ? rawImage : capturedImage });
        if (result.error || !result.extractedText) {
            handleManualFallback(result.error);
            return;
        }
        setExtractedText(result.extractedText);
        if (result.name) form.setValue('title', result.name);
        if (result.type) form.setValue('type', result.type);
        if (result.notes) form.setValue('notes', result.notes);
        if (result.expiry) {
            const [y, m, d] = result.expiry.split('-');
            form.setValue('expiryDate', `${d}/${m}/${y}`);
            setIsProcessing(false);
        } else {
            setIsProcessing(false);
            setStep('confirm-expiry');
        }
    } catch (error: any) {
        handleManualFallback('Analysis Failed');
    }
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!capturedImage || !extractedText || !rawImage) return;
    
    const id = (typeof window !== 'undefined' && window.crypto && window.crypto.randomUUID)
      ? window.crypto.randomUUID() 
      : Math.random().toString(36).substring(2) + Date.now().toString(36);

    const isPdf = rawImage.startsWith('data:application/pdf');
    const newCert: Certificate = {
      id,
      title: values.title,
      imageUrl: capturedImage,
      imageHint: 'scanned document',
      extractedText,
      type: values.type,
      expiryDate: values.expiryDate ? values.expiryDate.split('/').reverse().join('-') : null,
      notes: values.notes || null,
      pinned: false,
      notifiedSteps: [],
      pdfUrl: isPdf ? rawImage : null,
    };
    try {
        const newId = await addCertificate(newCert);
        onCertificateAdded();
        toast({ title: 'Certificate Saved' });
        resetAll(true);
        router.push(`/certificate/${encodeURIComponent(newId)}`);
    } catch (e) {
        toast({ variant: 'destructive', title: 'Save Failed' });
    }
  };

  // Level indicator logic
  const isLevel = Math.abs(pitch) < 3 && Math.abs(roll) < 3;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && resetAll(false)}>
      <DialogContent className={cn(
          "sm:max-w-xl max-h-[90vh] p-0 flex flex-col overflow-hidden", 
          (step === 'scan' || step === 'manual-crop') && 'sm:max-w-5xl w-full h-[85vh] sm:h-[90vh]'
        )}>
        
        {step === 'finalize' ? (
          <DialogHeader className="p-6 border-b shrink-0 flex flex-row justify-between items-center bg-background z-10">
            <DialogTitle>Finalize Certificate</DialogTitle>
            <Button type="submit" form="add-cert-form" size="lg">Save</Button>
          </DialogHeader>
        ) : (step !== 'scan' && step !== 'manual-crop') && (
            <DialogHeader className="p-6 pb-4 border-b shrink-0">
              <DialogTitle>Add Certificate</DialogTitle>
            </DialogHeader>
        )}

        {step === 'scan' ? (
          <div className="w-full h-full flex flex-col bg-black overflow-hidden relative">
                <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" autoPlay playsInline muted />
                
                {showFlash && <div className="absolute inset-0 z-50 bg-white" />}
                
                {/* Viewfinder Overlay */}
                <div className="absolute inset-0 z-10 pointer-events-none flex items-center justify-center">
                    <div className={cn(
                        "transition-all duration-500 border-2 rounded-lg",
                        isLandscape ? "w-[75%] h-[55%]" : "w-[65%] h-[75%]",
                        isLevel ? "border-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.5)] scale-105" : "border-white/30"
                    )} />
                </div>

                {/* Spirit Level Bubble */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none">
                    <div className="relative w-16 h-16 border border-white/20 rounded-full">
                        <div 
                            className={cn(
                                "absolute w-4 h-4 rounded-full transition-colors",
                                isLevel ? "bg-emerald-400" : "bg-white/40"
                            )}
                            style={{
                                top: `calc(50% + ${pitch}px)`,
                                left: `calc(50% + ${roll}px)`,
                                transform: 'translate(-50%, -50%)'
                            }}
                        />
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1 h-1 bg-white/60 rounded-full" />
                    </div>
                </div>

                {/* Landscape Prompt */}
                {!isLandscape && (
                    <div className="absolute top-10 left-1/2 -translate-x-1/2 z-30 bg-black/60 backdrop-blur px-4 py-2 rounded-full border border-white/10 flex items-center gap-2 animate-bounce">
                        <Smartphone className="h-4 w-4 rotate-90" />
                        <span className="text-[10px] font-bold uppercase tracking-widest">Landscape recommended</span>
                    </div>
                )}

                {/* Controls */}
                <div className={cn(
                    "absolute z-20 transition-all duration-300",
                    isLandscape 
                        ? "top-0 right-0 bottom-0 w-24 bg-black/50 backdrop-blur-md flex flex-col items-center justify-around py-8"
                        : "bottom-0 left-0 right-0 h-32 bg-black/50 backdrop-blur-md flex items-center justify-around p-8"
                )}>
                    <Button 
                        variant="ghost" 
                        size="icon" 
                        className={cn("text-white h-12 w-12 transition-transform", isLandscape && "-rotate-90")} 
                        onClick={() => setStep('method')}
                    >
                        <X size={24} />
                    </Button>
                    
                    <button 
                        onClick={handleCapture} 
                        className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center active:scale-95 transition-transform"
                    >
                        <div className={cn("w-16 h-16 rounded-full transition-colors", isLevel ? "bg-emerald-400" : "bg-white")} />
                    </button>
                    
                    <div className="w-12 h-12" />
                </div>
            <canvas ref={canvasRef} className="hidden" />
          </div>
        ) : step === 'manual-crop' && rawImage ? (
            <ImageManualCropper imageSrc={rawImage} onCropComplete={handleManualCropComplete} onCancel={() => setStep('method')} />
        ) : step === 'finalize' ? (
            <div className="flex-1 overflow-y-auto">
                {isProcessing ? (
                    <div className="flex flex-col items-center justify-center p-12 space-y-4 text-center">
                        <Loader2 className="h-12 w-12 animate-spin text-emerald-600 opacity-20" />
                        <p className="text-lg font-medium">{processingMessage}</p>
                        <Button variant="outline" size="sm" onClick={() => handleManualFallback('Cancelled')}>Skip Analysis</Button>
                    </div>
                ) : (
                    <Form {...form}>
                        <form id="add-cert-form" onSubmit={form.handleSubmit(onSubmit)} className="p-6 space-y-4">
                            <FormField control={form.control} name="title" render={({ field }) => (
                                <FormItem><FormLabel>Name</FormLabel><FormControl><Input placeholder="e.g., Fall Protection" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField control={form.control} name="type" render={({ field }) => (
                                <FormItem className="space-y-3">
                                  <FormLabel>Category</FormLabel>
                                  <FormControl>
                                    <RadioGroup onValueChange={field.onChange} defaultValue={field.value} className="flex flex-col space-y-1">
                                      <FormItem className="flex items-center space-x-3 space-y-0">
                                        <FormControl><RadioGroupItem value="Certification" /></FormControl>
                                        <FormLabel className="font-normal">Certification</FormLabel>
                                      </FormItem>
                                      <FormItem className="flex items-center space-x-3 space-y-0">
                                        <FormControl><RadioGroupItem value="Orientation" /></FormControl>
                                        <FormLabel className="font-normal">Orientation</FormLabel>
                                      </FormItem>
                                    </RadioGroup>
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                            )} />
                             <FormField control={form.control} name="expiryDate" render={({ field }) => (
                                <FormItem className="flex flex-col"><FormLabel>Expiry Date (Optional)</FormLabel><FormControl><Input placeholder="DD / MM / YYYY" inputMode="numeric" {...field} value={field.value ?? ''} onChange={(e) => {
                                    const d = e.target.value.replace(/\D/g, '');
                                    let f = d.slice(0, 2);
                                    if (d.length > 2) f += '/' + d.slice(2, 4);
                                    if (d.length > 4) f += '/' + d.slice(4, 8);
                                    field.onChange(f);
                                }} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField control={form.control} name="notes" render={({ field }) => (
                                <FormItem><FormLabel>Notes</FormLabel><FormControl><Textarea placeholder="e.g., Company, ID#, Phone" className="min-h-[60px]" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
                            )} />
                        </form>
                    </Form>
                )}
            </div>
        ) : (
            <div className="flex-1 overflow-y-auto p-6">
                {step === 'method' && (
                    <div className="pt-2 text-center space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <Button variant="outline" size="lg" className="h-24 flex-col border-emerald-500/10 hover:border-emerald-500/30 hover:bg-emerald-50/5" onClick={() => setStep('scan')}><Camera className="h-8 w-8 mb-2 text-emerald-600" />Scan Camera</Button>
                            <Button variant="outline" size="lg" className="h-24 flex-col" onClick={() => fileInputRef.current?.click()} disabled={isFileReading}>
                               {isFileReading ? <Loader2 className="h-8 w-8 animate-spin" /> : <Upload className="h-8 w-8 mb-2" />}Upload File
                            </Button>
                        </div>
                        <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*,application/pdf" className="hidden" />
                    </div>
                )}
                 {step === 'confirm' && capturedImage && (
                  <div className="space-y-4">
                    <div className="relative aspect-[1.6/1] w-full border rounded-md overflow-hidden bg-slate-950">
                      <Image src={capturedImage} alt="Preview" fill className="object-contain" />
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                      {!rawImage?.startsWith('data:application/pdf') && (
                        <Button variant="outline" onClick={() => setStep('manual-crop')}><RefreshCcw className="mr-2 h-4 w-4" />Recrop</Button>
                      )}
                      <Button onClick={handleProcessImage} className="bg-emerald-600 hover:bg-emerald-500"><Check className="mr-2 h-4 w-4" />Analyze & Save</Button>
                    </div>
                  </div>
                )}
                {step === 'confirm-expiry' && capturedImage && (
                    <div className="space-y-4">
                         <div className="relative aspect-[1.6/1] w-full border rounded-md overflow-hidden bg-slate-950">
                          <Image src={capturedImage} alt="Preview" fill className="object-contain" />
                        </div>
                         <Form {...form}>
                             <form onSubmit={(e) => { e.preventDefault(); setStep('finalize'); }} className="space-y-2">
                                 <FormField control={form.control} name="expiryDate" render={({ field }) => (
                                    <FormItem className="flex flex-col"><FormLabel>Confirm Expiry Date</FormLabel><FormControl><Input placeholder="DD / MM / YYYY" inputMode="numeric" {...field} value={field.value ?? ''} onChange={(e) => {
                                        const d = e.target.value.replace(/\D/g, '');
                                        let f = d.slice(0, 2);
                                        if (d.length > 2) f += '/' + d.slice(2, 4);
                                        if (d.length > 4) f += '/' + d.slice(4, 8);
                                        field.onChange(f);
                                    }} /></FormControl><FormMessage /></FormItem>
                                )} />
                                 <Button type="submit" className="w-full">Continue <ArrowRight className="ml-2 h-4 w-4" /></Button>
                             </form>
                         </Form>
                    </div>
                )}
            </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
