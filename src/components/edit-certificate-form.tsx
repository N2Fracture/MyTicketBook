'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { Certificate } from '@/lib/types';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from './ui/textarea';
import { Button } from './ui/button';
import { Crop, RefreshCcw } from 'lucide-react';
import Image from 'next/image';
import { Dialog, DialogContent } from './ui/dialog';
import ImageManualCropper from './image-manual-cropper';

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
  type: z.enum(['Orientation', 'Certification']),
  notes: z.string().optional().nullable(),
  imageUrl: z.string(),
});

interface EditCertificateFormProps {
  certificate: Certificate;
  onUpdate: (certificate: Certificate) => void;
}

export default function EditCertificateForm({ certificate, onUpdate }: EditCertificateFormProps) {
  const [isCropping, setIsCropping] = useState(false);
  
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
        title: '',
        expiryDate: '',
        type: 'Certification',
        notes: '',
        imageUrl: '',
    }
  });

  useEffect(() => {
    let formattedExpiryDate = '';
    if (certificate.expiryDate) { // YYYY-MM-DD
        const [year, month, day] = certificate.expiryDate.split('-');
        if (year && month && day) {
            formattedExpiryDate = `${day}/${month}/${year}`;
        }
    }
    form.reset({
      title: certificate.title,
      expiryDate: formattedExpiryDate,
      type: certificate.type,
      notes: certificate.notes || '',
      imageUrl: certificate.imageUrl,
    });
  }, [certificate, form]);

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    const updatedCertificate: Certificate = {
      ...certificate,
      title: values.title,
      type: values.type,
      expiryDate: values.expiryDate ? values.expiryDate.split('/').reverse().join('-') : null,
      notes: values.notes || null,
      imageUrl: values.imageUrl,
    };
    onUpdate(updatedCertificate);
  };

  const handleCropComplete = (croppedImage: string) => {
    form.setValue('imageUrl', croppedImage, { shouldDirty: true });
    setIsCropping(false);
  };

  return (
    <>
      <Form {...form}>
        <div className="flex-1 overflow-y-auto">
          <form id="edit-cert-form" onSubmit={form.handleSubmit(onSubmit)} className="p-6 space-y-6">
              <div className="space-y-4">
                <FormLabel className="text-base">Certificate Image</FormLabel>
                <div className="relative aspect-[1.6/1] w-full rounded-lg overflow-hidden border bg-slate-900 group">
                  <Image 
                    src={form.watch('imageUrl')} 
                    alt="Current certificate" 
                    fill 
                    className="object-contain" 
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Button 
                      type="button" 
                      variant="secondary" 
                      size="sm"
                      onClick={() => setIsCropping(true)}
                    >
                      <Crop className="mr-2 h-4 w-4" /> Recrop Image
                    </Button>
                  </div>
                </div>
              </div>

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
                name="type"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <FormLabel>Type</FormLabel>
                    <FormControl>
                      <RadioGroup
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        className="flex space-x-4"
                      >
                        <FormItem className="flex items-center space-x-2 space-y-0">
                          <FormControl>
                            <RadioGroupItem value="Certification" />
                          </FormControl>
                          <FormLabel className="font-normal">
                            Certification
                          </FormLabel>
                        </FormItem>
                        <FormItem className="flex items-center space-x-2 space-y-0">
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
                      <FormLabel className="text-base">Expiry Date (Optional)</FormLabel>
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
                                  if (digitsOnly.length > 0) {
                                      formatted = digitsOnly.slice(0, 2);
                                  }
                                  if (digitsOnly.length > 2) {
                                      formatted += '/' + digitsOnly.slice(2, 4);
                                  }
                                  if (digitsOnly.length > 4) {
                                      formatted += '/' + digitsOnly.slice(4, 8);
                                  }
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
                        <FormLabel className="text-base">Notes (URL, Phone, etc.)</FormLabel>
                        <FormControl>
                            <Textarea
                              placeholder="e.g., Company: ACME Inc., Phone: 555-1234"
                              className="min-h-[80px] resize-y"
                              {...field}
                              value={field.value ?? ''}
                            />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                )}
              />
          </form>
        </div>
      </Form>

      <Dialog open={isCropping} onOpenChange={setIsCropping}>
        <DialogContent className="sm:max-w-4xl w-full p-0 h-[80vh] overflow-hidden">
          <ImageManualCropper 
            imageSrc={certificate.imageUrl} 
            onCropComplete={handleCropComplete}
            onCancel={() => setIsCropping(false)}
            initialAspectRatio={certificate.type === 'Certification' ? 'card' : 'page'}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
