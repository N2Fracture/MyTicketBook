'use client';

import Image from 'next/image';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { Certificate } from '@/lib/types';
import { Calendar, Clock, Pin } from 'lucide-react';
import { Badge } from './ui/badge';
import { cn } from '@/lib/utils';
import { getDaysUntilExpiry } from '@/lib/utils';

interface CertificateCardProps {
  certificate: Certificate;
}

export default function CertificateCard({ certificate }: CertificateCardProps) {
  const getFormattedExpiryDate = (expiryDate: string) => {
    const parts = expiryDate.split('-').map(p => parseInt(p, 10));
    const expiry = new Date(parts[0], parts[1] - 1, parts[2]);
    return expiry.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  };

  const getExpiryInfo = (expiryDate: string | null | undefined) => {
    if (!expiryDate) return null;

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const parts = expiryDate.split('-').map(p => parseInt(p, 10));
    const expiry = new Date(parts[0], parts[1] - 1, parts[2]);
    expiry.setHours(0, 0, 0, 0);

    const diffTime = expiry.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return { text: 'Expired', variant: 'secondary' as const };
    }
    if (diffDays <= 30) {
      return { text: `Expires in ${diffDays}d`, variant: 'destructive' as const };
    }
    return { text: `Expires on ${getFormattedExpiryDate(expiryDate)}`, variant: 'default' as const };
  };
  
  const expiryInfo = getExpiryInfo(certificate.expiryDate);

  const daysUntilExpiry = certificate.expiryDate ? getDaysUntilExpiry(certificate.expiryDate) : null;
  const isExpiringCert = daysUntilExpiry !== null && daysUntilExpiry >= 0 && daysUntilExpiry <= 60 && certificate.type === 'Certification';

  return (
    <Card 
        className={cn(
          "overflow-hidden cursor-pointer transition-all duration-300 hover:shadow-xl hover:-translate-y-1 h-full flex flex-col",
          isExpiringCert
            ? "border-2 border-[hsl(var(--chart-4))]"
            : certificate.type === 'Certification'
            ? "border-2 border-primary"
            : "border-2 border-border"
        )}
    >
      <CardHeader className="p-0">
        <div className="aspect-[3/2] w-full relative">
          <Image
            src={certificate.imageUrl}
            alt={`Thumbnail for ${certificate.title}`}
            data-ai-hint={certificate.imageHint}
            fill
            className="object-cover"
          />
           {certificate.pinned && (
             <div className="absolute top-2 left-2 bg-primary/80 backdrop-blur-sm p-1.5 rounded-full shadow-lg">
                <Pin className="h-4 w-4 text-primary-foreground" />
             </div>
           )}
           {expiryInfo && (
            <Badge variant={expiryInfo.variant} className="absolute top-3 right-3">
              <Clock className="h-3 w-3 mr-1" />
              {expiryInfo.text}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="p-4 flex-grow flex flex-col justify-between">
        <div>
            <Badge 
              variant={certificate.type === 'Certification' ? 'default' : 'secondary'}
              className="mb-2 font-normal"
            >
              {certificate.type}
            </Badge>
            <CardTitle className="text-lg font-semibold leading-tight mb-2 truncate" title={certificate.title}>
                {certificate.title}
            </CardTitle>
        </div>
        <div className="h-5" />
      </CardContent>
    </Card>
  );
}

    