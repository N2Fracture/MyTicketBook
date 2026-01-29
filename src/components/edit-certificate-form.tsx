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
      const today = new Date();
      today.setHours(0,0,0,0);
      return date >= today;
    } catch {
      return false;
    }
  }, { message: 'Please enter a valid future date in DD/MM/YYYY format.' }),
  category: z.enum(['Orientation', 'Certification']),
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
        category: 'Certification',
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
      category: certificate.category,
    });
  }, [certificate, form.reset]);

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    const updatedCertificate: Certificate = {
      ...certificate,
      title: values.title,
      category: values.category,
      expiryDate: values.expiryDate ? values.expiryDate.split('/').reverse().join('-') : null,
    };
    onUpdate(updatedCertificate);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="h-full flex flex-col">
        <div className="p-6 space-y-6 flex-1">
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
              name="category"
              render={({ field }) => (
                <FormItem className="space-y-3">
                  <FormLabel>Category</FormLabel>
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
        </div>
        <DialogFooter className="p-6 pt-0 bg-card sticky bottom-0 border-t">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit">Save Changes</Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
