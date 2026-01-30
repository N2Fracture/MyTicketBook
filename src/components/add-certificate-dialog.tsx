'use client';

import { useState, useRef, useEffect } from 'react';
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
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Loader2, Camera, RefreshCcw, Check, Pencil, Upload, ArrowRight, FileText } from 'lucide-react';
import { processCertificateImage } from '@/ai/flows/summarize-certificate-content';
import { useToast } from '@/hooks/use-toast';
import type { Certificate } from '@/lib/types';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { addCertificate } from '@/lib/db';
import { Progress } from '@/components/ui/progress';
import { parseCertificateText } from '@/lib/localParser';
import { useOnlineStatus } from '@/hooks/use-online-status';
import type Tesseract from 'tesseract.js';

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
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [extractedText, setExtractedText] = useState<string | null>(null);
  const [processingMessage, setProcessingMessage] = useState('Analyzing your document...');
  const [processingProgress, setProcessingProgress] = useState<number | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const router = useRouter();
  const isOnline = useOnlineStatus();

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
    setProcessingProgress(null);
    form.reset();
    if (closeDialog) {
        onOpenChange(false);
    }
  };
  
  useEffect(() => {
    if (initialImage) {
        setCapturedImage(initialImage);
        setStep('confirm');
    }
  }, [initialImage]);

  useEffect(() => {
    if (open && step === 'scan') {
      const getCameraPermission = async () => {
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
            title: 'Camera not available',
            description: 'Please use Gallery Import',
          });
          setStep('method');
        }
      };
      getCameraPermission();
    } else if (!open) {
      const stream = videoRef.current?.srcObject as MediaStream;
      stream?.getTracks().forEach(track => track.stop());
    }
  }, [open, step, toast]);

  const handleCapture = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (video && canvas) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d');
      context?.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
      const dataUri = canvas.toDataURL('image/jpeg');
      setCapturedImage(dataUri);
      setStep('confirm');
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

  const runTesseractOcr = async () => {
    if (!capturedImage) return;

    setIsProcessing(true);
    setProcessingMessage('Preparing local text recognition...');
    setProcessingProgress(0);
    setStep('finalize'); 

    let worker: Tesseract.Worker | null = null;
    try {
        const { createWorker } = await import('tesseract.js');
        
        const workerPromise = createWorker({
            workerPath: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.0/dist/worker.min.js',
            corePath: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.0.0/tesseract-core.wasm.js',
            langPath: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.0/dist/lang-data',
            logger: m => {
                if (m.status === 'recognizing text') {
                    setProcessingMessage(`Recognizing text (${Math.round(m.progress * 100)}%)...`);
                    setProcessingProgress(m.progress * 100);
                } else if (m.status === 'loading language model') {
                    setProcessingMessage('Loading language model...');
                    setProcessingProgress(null); 
                } else {
                    setProcessingMessage(m.status.replace(/_/g, ' ') + '...');
                }
            }
        });

        const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Tesseract initialization timed out.')), 10000)
        );

        // Race between worker creation and timeout
        worker = await Promise.race([workerPromise, timeoutPromise]) as Tesseract.Worker;

        await worker.loadLanguage('eng');
        await worker.initialize('eng');
        const { data: { text } } = await worker.recognize(capturedImage);
        
        setExtractedText(text);
        const parsedData = parseCertificateText(text);

        form.setValue('title', parsedData.title, { shouldValidate: true });
        form.setValue('type', parsedData.type);

        let expiryFound = false;
        if (parsedData.expiryDate) { // This will be YYYY-MM-DD
            try {
                const [year, month, day] = parsedData.expiryDate.split('-');
                form.setValue('expiryDate', `${day}/${month}/${year}`); // Convert to DD/MM/YYYY for form
                expiryFound = true;
            } catch (e) {
                console.error("Couldn't parse date from localParser:", e);
            }
        }

        setIsProcessing(false);
        setProcessingProgress(null);
        if (!expiryFound) {
            setStep('confirm-expiry');
        } else {
            setStep('finalize');
        }

    } catch (ocrError: any) {
        console.error("Tesseract OCR failed:", ocrError);
        toast({
            variant: 'destructive',
            title: 'Local OCR Failed',
            description: ocrError.message === 'Tesseract initialization timed out.' 
                ? 'Local engine taking too long. Please check connection or try again.'
                : "Could not extract text. Please enter details manually.",
        });
        setExtractedText('Local OCR failed. Please enter details manually.');
        form.setValue('title', 'New Certificate');
        setIsProcessing(false);
        setProcessingProgress(null);
        setStep('finalize');
    } finally {
        if (worker) {
            await worker.terminate();
        }
    }
  };

  const handleProcessImage = async () => {
    if (!capturedImage) return;

    if (!isOnline) {
      toast({
        title: 'Offline Mode',
        description: 'Using local text recognition. Results may be less accurate.',
      });
      await runTesseractOcr();
      return;
    }

    setIsProcessing(true);
    setProcessingMessage('Analyzing your document...');
    setProcessingProgress(null);
    setStep('finalize');

    try {
      const result = await processCertificateImage({ imageDataUri: capturedImage });

      if (result.error || !result.extractedText) {
          const errorMsg = result.error || "AI processing failed.";
          let useFallback = false;

          if (errorMsg.includes('429')) {
              toast({
                  title: 'AI is busy',
                  description: "Rate limit reached. Switching to local OCR.",
                  variant: 'default',
              });
              useFallback = true;
          } else if (errorMsg.toLowerCase().includes('fetch')) {
              toast({
                  title: 'Network Offline',
                  description: 'Could not connect to AI. Switching to local OCR.',
                  variant: 'default',
              });
              useFallback = true;
          }
          
          if (useFallback) {
              await runTesseractOcr();
              return;
          }

          toast({
              variant: 'destructive',
              title: 'AI Extraction Failed',
              description: "AI couldn't extract data. Switching to manual entry.",
          });
          setExtractedText('AI processing failed. Text could not be extracted.');
          form.setValue('title', 'New Certificate');
          setIsProcessing(false);
          setStep('finalize');
      } else {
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
      }
    } catch (error) {
      console.error('Error processing certificate image:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'An unexpected error occurred during processing. Trying local OCR.',
      });
      await runTesseractOcr();
    }
  };

  const handleRetake = () => {
    resetAll(false);
    setStep('method');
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
    <Dialog open={open} onOpenChange={open => {
        if (!open) resetAll(true);
        else onOpenChange(open);
    }}>
      <DialogContent className="sm:max-w-[640px]">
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
                <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*,application/pdf" className="hidden" />
            </div>
        )}

        {step === 'scan' && (
          <div className="space-y-4">
            <div className="relative w-full aspect-video bg-muted rounded-md overflow-hidden flex items-center justify-center">
              <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
              
              {hasCameraPermission && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 pointer-events-none">
                      <div className="w-[95%] h-[90%] border-4 border-dashed border-white/80 rounded-xl flex items-center justify-center">
                          <div className="text-white bg-black/50 px-4 py-2 rounded-lg">
                              <p>Align certificate within the frame</p>
                          </div>
                      </div>
                  </div>
              )}

              {hasCameraPermission === false && (
                <Alert variant="destructive" className="w-auto m-4">
                  <Camera className="h-4 w-4" />
                  <AlertTitle>Camera Access Denied</AlertTitle>
                  <AlertDescription>Please allow camera access in your browser settings.</AlertDescription>
                </Alert>
              )}
              {hasCameraPermission === null && <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />}
            </div>
            <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setStep('method')}>Back</Button>
                <Button onClick={handleCapture} disabled={!hasCameraPermission} className="w-full">
                <Camera className="mr-2" /> Capture
                </Button>
            </div>
            <canvas ref={canvasRef} className="hidden" />
          </div>
        )}

        {step === 'confirm' && capturedImage && (
          <div className="space-y-4">
             {capturedImage.startsWith('data:application/pdf') ? (
                <div className="flex flex-col items-center justify-center p-8 bg-muted rounded-md text-muted-foreground aspect-video">
                    <FileText className="h-16 w-16" />
                    <p className="mt-4 text-sm font-medium">PDF file ready for processing</p>
                </div>
            ) : (
                <Image src={capturedImage} alt="Captured certificate" width={1280} height={720} className="rounded-md" />
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={handleRetake}>
                <RefreshCcw className="mr-2" /> Retake
              </Button>
              <Button onClick={handleProcessImage}>
                <Check className="mr-2" /> {capturedImage.startsWith('data:application/pdf') ? 'Use PDF' : 'Use Photo'}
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
                <div className="w-full aspect-video rounded-lg overflow-hidden border relative">
                    {capturedImage.startsWith('data:application/pdf') ? (
                        <div className="flex flex-col items-center justify-center p-8 bg-muted rounded-md text-muted-foreground h-full">
                            <FileText className="h-16 w-16" />
                            <p className="mt-4 text-sm font-medium">PDF file</p>
                        </div>
                    ) : (
                        <Image src={capturedImage} alt="Captured certificate" fill className="object-contain" />
                    )}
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
           <div className="space-y-6">
            {capturedImage && 
                <div className="w-full aspect-video rounded-lg overflow-hidden border relative">
                     {capturedImage.startsWith('data:application/pdf') ? (
                        <div className="flex flex-col items-center justify-center p-8 bg-muted rounded-md text-muted-foreground h-full">
                            <FileText className="h-16 w-16" />
                             <p className="mt-4 text-sm font-medium">PDF file</p>
                        </div>
                    ) : (
                        <Image src={capturedImage} alt="Captured certificate" fill className="object-contain" />
                    )}
                </div>
            }
            
            {isProcessing && (
                <div className="space-y-4">
                    <div className="flex items-center justify-center p-8 space-x-2 text-muted-foreground bg-muted/50 rounded-md">
                        <Loader2 className="h-5 w-5 animate-spin" />
                        <span>{processingMessage}</span>
                    </div>
                    {processingProgress !== null && <Progress value={processingProgress} className="w-full" />}
                </div>
            )}

            {!isProcessing && extractedText && (
                <>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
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
