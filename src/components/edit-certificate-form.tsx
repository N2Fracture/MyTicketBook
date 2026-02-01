'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import type { Certificate } from '@/lib/types';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { DialogFooter } from './ui/dialog';
import { Textarea } from './ui/textarea';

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
});

interface EditCertificateFormProps {
  certificate: Certificate;
  onUpdate: (certificate: Certificate) => void;
  onCancel: () => void;
}

export default function EditCertificateForm({ certificate, onUpdate, onCancel }: EditCertificateFormProps) {
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
        title: '',
        expiryDate: '',
        type: 'Certification',
        notes: '',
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
    });
  }, [certificate, form.reset]);

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    const updatedCertificate: Certificate = {
      ...certificate,
      title: values.title,
      type: values.type,
      expiryDate: values.expiryDate ? values.expiryDate.split('/').reverse().join('-') : null,
      notes: values.notes || null,
    };
    onUpdate(updatedCertificate);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex-1 flex flex-col overflow-hidden">
        <div className="p-6 space-y-6 flex-1 overflow-y-auto">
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
            <div className="h-5" />
        </div>
        <DialogFooter className="p-6 pt-0 bg-card border-t shrink-0">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" size="lg">Save Changes</Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
