'use client';

import Image from 'next/image';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { Certificate } from '@/lib/types';
import { Clock, Pin } from 'lucide-react';
import { Badge } from './ui/badge';
import { cn } from '@/lib/utils';
import { getDaysUntilExpiry, getFormattedExpiryDate } from '@/lib/utils';

interface CertificateCardProps {
  certificate: Certificate;
}

export default function CertificateCard({ certificate }: CertificateCardProps) {
  const getExpiryInfo = (expiryDate: string | null | undefined) => {
    if (!expiryDate) return null;

    const diffDays = getDaysUntilExpiry(expiryDate);

    if (diffDays === null) {
      return { text: 'Check Expiry', variant: 'destructive' as const };
    }

    if (diffDays < 0) {
      return { text: 'Expired', variant: 'destructive' as const };
    }
    if (diffDays <= 30) {
      return { text: `Expires in ${diffDays}d`, variant: 'destructive' as const };
    }

    const formattedDate = getFormattedExpiryDate(expiryDate);
    if (formattedDate === 'Check Expiry') {
      return { text: 'Check Expiry', variant: 'destructive' as const };
    }
    return { text: `Expires on ${formattedDate}`, variant: 'default' as const };
  };
  
  const expiryInfo = getExpiryInfo(certificate.expiryDate);

  return (
    <Card 
        className={cn(
          "overflow-hidden cursor-pointer transition-all duration-300 hover:shadow-xl hover:-translate-y-1 h-full flex flex-col",
          expiryInfo?.variant === 'destructive' && 'border-destructive'
        )}
    >
      <CardHeader className="p-0">
        <div className="aspect-[3/2] w-full relative bg-secondary">
          <Image
            src={certificate.imageUrl}
            alt={`Thumbnail for ${certificate.title}`}
            data-ai-hint={certificate.imageHint}
            fill
            className="object-contain"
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
            {certificate.notes ? (
              <p className="text-sm text-muted-foreground line-clamp-2">{certificate.notes}</p>
            ) : (
              <p className="text-sm text-muted-foreground italic">No notes provided</p>
            )}
        </div>
        <div />
      </CardContent>
    </Card>
  );
}
