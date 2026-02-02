'use client';

import Image from 'next/image';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { Certificate } from '@/lib/types';
import { Award, Clock, Pin, ClipboardCheck, FileText } from 'lucide-react';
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
          "relative overflow-hidden cursor-pointer transition-all duration-300 hover:shadow-2xl hover:-translate-y-1.5 h-full flex flex-col bg-white/70 dark:bg-zinc-900/70 backdrop-blur-lg shadow-lg border border-white/20 text-card-foreground"
        )}
    >
      {expiryInfo?.variant === 'destructive' && (
        <>
          <div className="absolute inset-0 shadow-[inset_0_0_10px_rgba(255,0,0,0.1)] pointer-events-none z-10" />
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-destructive z-10" />
        </>
      )}
      <CardHeader className="p-0">
        <div className="aspect-[3/2] w-full relative bg-black/5">
          <Image
            src={certificate.imageUrl}
            alt={`Thumbnail for ${certificate.title}`}
            data-ai-hint={certificate.imageHint}
            fill
            className="object-contain"
          />
           {certificate.pinned && (
             <div className="absolute top-2 left-2 bg-primary/80 backdrop-blur-sm p-1.5 rounded-full shadow-lg z-10">
                <Pin className="h-4 w-4 text-primary-foreground" />
             </div>
           )}
           {expiryInfo && (
            <Badge variant={expiryInfo.variant} className={cn("absolute top-3 right-3 font-mono z-10", expiryInfo.variant === 'destructive' && 'text-destructive-foreground')}>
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
              {certificate.type === 'Certification' ? 
                <Award className="h-3 w-3 mr-1.5" /> : 
                <ClipboardCheck className="h-3 w-3 mr-1.5" />
              }
              {certificate.type}
            </Badge>
            <CardTitle className="text-lg font-bold leading-tight mb-2 truncate" title={certificate.title}>
                {certificate.title}
            </CardTitle>
            {certificate.notes ? (
                <div className="flex items-start text-sm text-muted-foreground leading-relaxed">
                    <FileText className="h-4 w-4 mr-2 mt-0.5 shrink-0" />
                    <p className="line-clamp-2">{certificate.notes}</p>
                </div>
            ) : (
              <p className="text-sm text-muted-foreground italic leading-relaxed">No notes provided</p>
            )}
        </div>
        <div />
      </CardContent>
    </Card>
  );
}
