'use client';

import Image from 'next/image';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { Certificate } from '@/lib/types';
import { Calendar, Clock } from 'lucide-react';
import { Badge } from './ui/badge';

interface CertificateCardProps {
  certificate: Certificate;
  onView: () => void;
}

export default function CertificateCard({ certificate, onView }: CertificateCardProps) {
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
    return null;
  };
  
  const getFormattedExpiryDate = (expiryDate: string) => {
      const parts = expiryDate.split('-').map(p => parseInt(p, 10));
      const expiry = new Date(parts[0], parts[1] - 1, parts[2]);
      return expiry.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  };

  const expiryInfo = getExpiryInfo(certificate.expiryDate);

  return (
    <Card 
        className="overflow-hidden cursor-pointer transition-all duration-300 hover:shadow-xl hover:-translate-y-1 h-full flex flex-col"
        onClick={onView}
        onKeyDown={(e) => e.key === 'Enter' && onView()}
        tabIndex={0}
        aria-label={`View details for ${certificate.title}`}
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
            <CardTitle className="text-lg font-semibold leading-tight mb-2 truncate" title={certificate.title}>
                {certificate.title}
            </CardTitle>
        </div>
        {certificate.expiryDate ? (
            <CardDescription className="flex items-center text-sm text-muted-foreground mt-3">
                <Calendar className="h-4 w-4 mr-1.5" />
                Expires on {getFormattedExpiryDate(certificate.expiryDate)}
            </CardDescription>
        ) : (
            <div className="mt-3 h-5" />
        )}
      </CardContent>
    </Card>
  );
}
