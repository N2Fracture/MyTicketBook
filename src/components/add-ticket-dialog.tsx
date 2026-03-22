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
import type { Ticket } from '@/lib/types';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { addTicket } from '@/lib/db';
import { cn } from '@/lib/utils';
import { Textarea } from '@/components/ui/textarea';
import ImageManualCropper from './image-manual-cropper';
import * as pdfjs from 'pdfjs-dist';

pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;

const formSchema = z.object({
  title: z.string().min(3, { message: 'Ticket name must be at least 3 characters long.' }),
  expiryDate: z.string().optional().nullable().refine((val) => {
      if (!val || val === '') return true;
      const regex = /^(0[1-9]|[12][0-9]|3[01])\/(0[1-9]|1[0-2])\/\d{4}$/;
      if(!regex.test(val)) return false;
      return true;
    }, { message: 'Use DD/MM/YYYY format.' }),
  type: z.enum(['Orientation', 'Certification'], {
    required_error: 'Select a ticket type.',
  }),
  notes: z.string().optional().nullable(),
});

interface AddTicketDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTicketAdded: () => void;
  initialImage?: string | null;
}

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
    await page.render({ canvasContext: context, viewport: viewport }).promise;
    return canvas.toDataURL('image/webp', 0.8);
  } catch (e) {
    return "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
  }
};

export function AddTicketDialog({ open, onOpenChange, onTicketAdded, initialImage }: AddTicketDialogProps) {
  const [step, setStep] = useState<'method' | 'scan' | 'manual-crop' | 'confirm' | 'confirm-expiry' | 'finalize'>('method');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isStraightening, setIsStraightening] = useState(false);
  const [isFileReading, setIsFileReading] = useState(false);
  const [hasCameraPermission, setHasCameraPermission] = useState(true);
  const [rawImage, setRawImage] = useState<string | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [extractedText, setExtractedText] = useState<string | null>(null);
  const [processingMessage, setProcessingMessage] = useState('Extracting ticket info...');
  const [showFlash, setShowFlash] = useState(false);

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
    setRawImage(null);
    setCapturedImage(null);
    setExtractedText(null);
    form.reset();
    if (closeDialog) onOpenChange(false);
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
            video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        setHasCameraPermission(true);
        if (videoRef.current) videoRef.current.srcObject = stream;
    } catch (error) {
        setHasCameraPermission(false);
    }
  }, []);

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
    setExtractedText(reason ? `Analysis skipped: ${reason}.` : 'Manual entry.');
    form.reset({ title: '', expiryDate: '', type: 'Certification', notes: '' });
    setIsProcessing(false);
    setStep('finalize');
  }, [form]);

  const handleProcessImage = async () => {
    if (!capturedImage || !rawImage) return;
    setIsProcessing(true);
    setProcessingMessage('Analyzing ticket...');
    setStep('finalize');
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
        handleManualFallback('Offline mode');
        return;
    }
    try {
        const dataToProcess = rawImage.startsWith('data:application/pdf') ? rawImage : capturedImage;
        const result = await processCertificateImage({ imageDataUri: dataToProcess });
        if (result.error || !result.extractedText) {
            handleManualFallback(result.error || "Analysis failed");
            return;
        }
        setExtractedText(result.extractedText);
        if (result.name) form.setValue('title', result.name, { shouldValidate: true });
        if (result.type) form.setValue('type', result.type);
        if (result.notes) form.setValue('notes', result.notes);
        if (result.expiry) {
            const [year, month, day] = result.expiry.split('-');
            form.setValue('expiryDate', `${day}/${month}/${year}`);
            setIsProcessing(false);
        } else {
            setIsProcessing(false);
            setStep('confirm-expiry');
        }
    } catch (error: any) {
        handleManualFallback('AI Unavailable');
    }
  };

  const handleAutoStraighten = async () => {
    if (!rawImage || rawImage.startsWith('data:application/pdf')) return;
    setIsStraightening(true);
    try {
      const result = await straightenCertificate({ imageDataUri: rawImage });
      if (result.straightenedImageUrl) {
        setCapturedImage(result.straightenedImageUrl);
        setRawImage(result.straightenedImageUrl);
        toast({ title: 'Ticket straightened and cleaned.' });
      }
    } finally {
      setIsStraightening(false);
    }
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!capturedImage || !extractedText || !rawImage) return;
    const isPdf = rawImage.startsWith('data:application/pdf');
    const newTicket: Ticket = {
      id: crypto.randomUUID(),
      title: values.title,
      imageUrl: capturedImage,
      imageHint: 'ticket preview',
      extractedText,
      type: values.type,
      expiryDate: values.expiryDate ? values.expiryDate.split('/').reverse().join('-') : null,
      notes: values.notes || null,
      pinned: false,
      notifiedSteps: [],
      pdfUrl: isPdf ? rawImage : null,
    };
    try {
        const newId = await addTicket(newTicket);
        onTicketAdded();
        toast({ title: 'Ticket Saved' });
        resetAll(true);
        router.push(`/ticket/${encodeURIComponent(newId)}`);
    } catch (e) {
        toast({ variant: 'destructive', title: 'Save Failed' });
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && resetAll(false)}>
      <DialogContent className={cn(
          "sm:max-w-xl max-h-[90vh] p-0 flex flex-col overflow-hidden", 
          (step === 'scan' || step === 'manual-crop') && 'sm:max-w-4xl w-full sm:p-0 h-[85vh]'
        )}>
        
        {step === 'finalize' ? (
          <DialogHeader className="p-6 border-b shrink-0 flex flex-row justify-between items-center sticky top-0 bg-background z-10">
            <DialogTitle>Finalize Ticket</DialogTitle>
            <Button type="submit" form="add-ticket-form" size="lg">Save Ticket</Button>
          </DialogHeader>
        ) : (step !== 'scan' && step !== 'manual-crop') && (
            <DialogHeader className="p-6 pb-4 border-b shrink-0">
              <DialogTitle>Add Job Site Ticket</DialogTitle>
            </DialogHeader>
        )}

        {step === 'scan' ? (
          <div className="w-full h-full flex flex-col bg-black overflow-hidden relative">
                <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" autoPlay playsInline muted />
                {showFlash && <div className="absolute inset-0 z-50 bg-white" />}
                <div className="absolute inset-0 z-10 pointer-events-none border-[40px] border-black/40" />
                <div className="absolute bottom-0 left-0 right-0 z-20 bg-black/50 backdrop-blur-md flex items-center justify-around p-8">
                    <Button variant="ghost" size="icon" className="text-white h-12 w-12" onClick={() => setStep('method')}><X size={32} /></Button>
                    <button onClick={handleCapture} className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center active:scale-95"><div className="w-16 h-16 rounded-full bg-white" /></button>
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
                        <Loader2 className="h-12 w-12 animate-spin text-primary opacity-20" />
                        <p className="text-lg font-medium">{processingMessage}</p>
                        <Button variant="outline" size="sm" onClick={() => handleManualFallback('Cancelled')}>Skip Analysis</Button>
                    </div>
                ) : (
                    <Form {...form}>
                        <form id="add-ticket-form" onSubmit={form.handleSubmit(onSubmit)} className="p-6 space-y-4">
                            <FormField control={form.control} name="title" render={({ field }) => (
                                <FormItem><FormLabel>Ticket Name</FormLabel><FormControl><Input placeholder="e.g., Fall Protection" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField control={form.control} name="type" render={({ field }) => (
                                <FormItem className="space-y-3"><FormLabel>Ticket Type</FormLabel><FormControl>
                                    <RadioGroup onValueChange={field.onChange} defaultValue={field.value} className="flex flex-col space-y-1">
                                      <FormItem className="flex items-center space-x-3 space-y-0"><FormControl><RadioGroupItem value="Certification" /></FormControl><FormLabel className="font-normal">Trade Ticket (Certificate)</FormLabel></FormItem>
                                      <FormItem className="flex items-center space-x-3 space-y-0"><FormControl><RadioGroupItem value="Orientation" /></FormControl><FormLabel className="font-normal">Site Ticket (Orientation)</FormLabel></FormItem>
                                    </RadioGroup>
                                </FormControl><FormMessage /></FormItem>
                            )} />
                             <FormField control={form.control} name="expiryDate" render={({ field }) => (
                                <FormItem className="flex flex-col"><FormLabel>Expiry Date (DD/MM/YYYY)</FormLabel><FormControl><Input placeholder="DD / MM / YYYY" inputMode="numeric" {...field} value={field.value ?? ''} onChange={(e) => {
                                    const digits = e.target.value.replace(/\D/g, '');
                                    let fmt = digits.slice(0, 2);
                                    if (digits.length > 2) fmt += '/' + digits.slice(2, 4);
                                    if (digits.length > 4) fmt += '/' + digits.slice(4, 8);
                                    field.onChange(fmt);
                                }} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField control={form.control} name="notes" render={({ field }) => (
                                <FormItem><FormLabel>Field Notes</FormLabel><FormControl><Textarea placeholder="Company, Phone, Ticket #, etc." className="min-h-[60px]" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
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
                            <Button variant="outline" size="lg" className="h-24 flex-col" onClick={() => setStep('scan')}><Camera className="h-8 w-8 mb-2" />Scan Ticket</Button>
                            <Button variant="outline" size="lg" className="h-24 flex-col" onClick={() => fileInputRef.current?.click()} disabled={isFileReading}>
                               {isFileReading ? <Loader2 className="h-8 w-8 animate-spin" /> : <Upload className="h-8 w-8 mb-2" />}Upload File
                            </Button>
                        </div>
                        <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*,application/pdf" className="hidden" />
                    </div>
                )}
                 {step === 'confirm' && capturedImage && (
                  <div className="space-y-4">
                    <div className="relative aspect-[1.6/1] w-full border rounded-md overflow-hidden bg-slate-900">
                      <Image src={capturedImage} alt="Ticket preview" fill className="object-contain" />
                      {isStraightening && <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-20"><Loader2 className="h-10 w-10 animate-spin text-white" /></div>}
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                      {!rawImage?.startsWith('data:application/pdf') && (
                        <>
                          <Button variant="secondary" onClick={handleAutoStraighten} disabled={isStraightening}><Wand2 className="mr-2 h-4 w-4" />Auto-Clean</Button>
                          <Button variant="outline" onClick={() => setStep('manual-crop')} disabled={isStraightening}><RefreshCcw className="mr-2 h-4 w-4" />Recrop</Button>
                        </>
                      )}
                      <Button onClick={handleProcessImage} disabled={isStraightening}><Check className="mr-2 h-4 w-4" />Extract Info</Button>
                    </div>
                  </div>
                )}
                {step === 'confirm-expiry' && capturedImage && (
                    <div className="space-y-4">
                         <div className="relative aspect-[1.6/1] w-full border rounded-md overflow-hidden bg-slate-900">
                          <Image src={capturedImage} alt="Ticket preview" fill className="object-contain" />
                        </div>
                         <Form {...form}>
                             <form onSubmit={(e) => { e.preventDefault(); setStep('finalize'); }} className="space-y-2">
                                 <FormField control={form.control} name="expiryDate" render={({ field }) => (
                                    <FormItem className="flex flex-col"><FormLabel>Verify Expiry Date</FormLabel><FormControl><Input placeholder="DD / MM / YYYY" inputMode="numeric" {...field} value={field.value ?? ''} onChange={(e) => {
                                        const digits = e.target.value.replace(/\D/g, '');
                                        let fmt = digits.slice(0, 2);
                                        if (digits.length > 2) fmt += '/' + digits.slice(2, 4);
                                        if (digits.length > 4) fmt += '/' + digits.slice(4, 8);
                                        field.onChange(fmt);
                                    }} /></FormControl><FormMessage /></FormItem>
                                )} />
                                 <Button type="submit" className="w-full">Continue <ArrowRight className="ml-2 h-4 w-4" /></Button>
                             </form>
                         </Form>
                         <div className="grid grid-cols-2 gap-2">
                             <Button variant="secondary" onClick={() => { form.setValue('expiryDate', null); setStep('finalize'); }}>Permanent / No Expiry</Button>
                             <Button variant="secondary" onClick={() => { form.setValue('expiryDate', '31/12/9999'); setStep('finalize'); }}>Long Term</Button>
                         </div>
                    </div>
                )}
            </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
