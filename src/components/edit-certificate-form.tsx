'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import type { Certificate } from '@/lib/types';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { CalendarIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DialogFooter } from './ui/dialog';

const formSchema = z.object({
  title: z.string().min(3, { message: 'Title must be at least 3 characters long.' }),
  expiryDate: z.date().optional().nullable(),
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
        expiryDate: null,
        category: 'Certification',
    }
  });

  useEffect(() => {
    let expiryDate = null;
    if (certificate.expiryDate) {
      const parts = certificate.expiryDate.split('-').map(p => parseInt(p, 10));
      expiryDate = new Date(parts[0], parts[1] - 1, parts[2]);
    }
    form.reset({
      title: certificate.title,
      expiryDate: expiryDate,
      category: certificate.category,
    });
  }, [certificate, form.reset]);

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    const updatedCertificate: Certificate = {
      ...certificate,
      title: values.title,
      category: values.category,
      expiryDate: values.expiryDate ? format(values.expiryDate, 'yyyy-MM-dd') : null,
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
                  <Popover>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant={"outline"}
                          className={cn(
                            "w-[240px] pl-3 text-left font-normal text-base",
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
                        onSelect={(date) => field.onChange(date ?? null)}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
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
