'use client';

import { useState, useRef, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Loader2, Camera, RefreshCcw, Check, Sparkles, FileText, Pencil, Upload, CalendarIcon } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { extractTextFromImage } from '@/ai/flows/summarize-certificate-content';
import { summarizeCertificateContent } from '@/ai/flows/summarize-certificate-content';
import { useToast } from '@/hooks/use-toast';
import type { Certificate } from '@/lib/types';
import Image from 'next/image';
import { cn } from '@/lib/utils';

const formSchema = z.object({
  title: z.string().min(3, { message: 'Title must be at least 3 characters long.' }),
  expiryDate: z.date().optional().nullable(),
  category: z.enum(['Orientation', 'Certification'], {
    required_error: 'You must select a category.',
  }),
});

interface AddCertificateDialogProps {
  addCertificate: (newCertificate: Certificate) => void;
  children: React.ReactNode;
}

export function AddCertificateDialog({ addCertificate, children }: AddCertificateDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState<'method' | 'scan' | 'confirm' | 'finalize'>('method');
  const [isProcessing, setIsProcessing] = useState(false);
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [extractedText, setExtractedText] = useState<string | null>(null);
  const [processingError, setProcessingError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { title: '', expiryDate: null },
  });

  useEffect(() => {
    if (isOpen && step === 'scan') {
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
          setStep('method'); // Go back to method selection
        }
      };
      getCameraPermission();
    } else if (!isOpen) {
      // Cleanup when dialog closes
      const stream = videoRef.current?.srcObject as MediaStream;
      stream?.getTracks().forEach(track => track.stop());
    }
  }, [isOpen, step, toast]);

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
  
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUri = e.target?.result as string;
        setCapturedImage(dataUri);
        setStep('confirm');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleProcessImage = async () => {
    if (!capturedImage) return;
    setIsProcessing(true);
    setProcessingError(null);
    setStep('finalize');
    try {
      const { text } = await extractTextFromImage({ imageDataUri: capturedImage });
      setExtractedText(text);

      const { name, expiry } = await summarizeCertificateContent({ text });
      if (name) {
        form.setValue('title', name, { shouldValidate: true });
      }
      if (expiry) {
        try {
            const dateParts = expiry.split('-').map(part => parseInt(part, 10));
            if (dateParts.length === 3 && !isNaN(dateParts[0]) && !isNaN(dateParts[1]) && !isNaN(dateParts[2])) {
                const date = new Date(dateParts[0], dateParts[1] - 1, dateParts[2]);
                if (!isNaN(date.getTime())) {
                    form.setValue('expiryDate', date);
                }
            }
        } catch (e) {
            console.error("Error parsing date from AI:", e);
        }
      }
    } catch (error) {
      console.error('Error processing certificate image:', error);
      console.log('Image data URI that failed processing:', capturedImage);
      const errorMessage = 'Could not extract text from the image. Please try again with a clearer picture.';
      setProcessingError(errorMessage);
      toast({
        variant: 'destructive',
        title: 'Processing Failed',
        description: errorMessage,
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRetake = () => {
    setCapturedImage(null);
    setExtractedText(null);
    setProcessingError(null);
    form.reset();
    setStep('method');
  };

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    if (!capturedImage || !extractedText) {
        toast({ variant: 'destructive', title: 'Error', description: 'Missing certificate data.' });
        return;
    }
    const newCertificate: Certificate = {
      id: new Date().toISOString(),
      title: values.title,
      dateAdded: new Date().toISOString().split('T')[0],
      imageUrl: capturedImage,
      imageHint: 'scanned certificate',
      extractedText,
      category: values.category,
      expiryDate: values.expiryDate ? format(values.expiryDate, 'yyyy-MM-dd') : null,
    };
    addCertificate(newCertificate);
    toast({ title: 'Success!', description: 'Your certificate has been added.' });
    setIsOpen(false);
  };
  
  const resetAll = () => {
    handleRetake();
    setIsProcessing(false);
  }

  return (
    <Dialog open={isOpen} onOpenChange={open => {
        setIsOpen(open);
        if (!open) resetAll();
    }}>
      <DialogTrigger asChild>{children}</DialogTrigger>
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
                    <Button variant="outline" size="lg" className="h-24 flex-col" onClick={() => fileInputRef.current?.click()}>
                        <Upload className="h-8 w-8 mb-2" />
                        Upload from File
                    </Button>
                </div>
                <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />
            </div>
        )}

        {step === 'scan' && (
          <div className="space-y-4">
            <div className="relative w-full aspect-video bg-muted rounded-md overflow-hidden flex items-center justify-center">
              <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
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
            <Image src={capturedImage} alt="Captured certificate" width={1280} height={720} className="rounded-md" />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={handleRetake}>
                <RefreshCcw className="mr-2" /> Retake
              </Button>
              <Button onClick={handleProcessImage}>
                <Check className="mr-2" /> Use Photo
              </Button>
            </div>
          </div>
        )}

        {step === 'finalize' && (
           <div className="space-y-6">
            {capturedImage && <Image src={capturedImage} alt="Captured certificate" width={1280} height={720} className="rounded-md" />}
            
            {isProcessing && (
                <div className="flex items-center justify-center p-8 space-x-2 text-muted-foreground bg-muted/50 rounded-md">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>Analyzing your document...</span>
                </div>
            )}

            {processingError && !isProcessing && (
              <>
                <Alert variant="destructive">
                    <AlertTitle>Processing Failed</AlertTitle>
                    <AlertDescription>{processingError}</AlertDescription>
                </Alert>
                <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={handleRetake}>
                        <RefreshCcw className="mr-2" /> Try Again
                    </Button>
                </div>
              </>
            )}

            {!isProcessing && !processingError && extractedText && (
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
                          name="category"
                          render={({ field }) => (
                            <FormItem className="space-y-3">
                              <FormLabel>Category</FormLabel>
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
                                    <FormLabel className="font-normal">
                                      Certification
                                    </FormLabel>
                                  </FormItem>
                                  <FormItem className="flex items-center space-x-3 space-y-0">
                                    <FormControl>
                                      <RadioGroupItem value="Orientation" />
                                    </FormControl>
                                    <FormLabel className="font-normal">
                                      Orientation
                                    </FormLabel>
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
                              <Popover>
                                <PopoverTrigger asChild>
                                  <FormControl>
                                    <Button
                                      variant={"outline"}
                                      className={cn(
                                        "w-[240px] pl-3 text-left font-normal",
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
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={handleRetake}>
                                Add Another
                            </Button>
                            <Button type="submit">Save Certificate</Button>
                        </DialogFooter>
                    </form>
                </Form>
                 <div className="space-y-2">
                    <h3 className="text-sm font-medium flex items-center text-muted-foreground"><FileText className="mr-2"/> Full Extracted Text</h3>
                    <p className="text-xs text-muted-foreground whitespace-pre-wrap font-mono bg-secondary/50 p-3 rounded-md border max-h-32 overflow-y-auto">{extractedText}</p>
                 </div>
                </>
            )}
           </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
