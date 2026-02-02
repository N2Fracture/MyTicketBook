'use client';

import Image from 'next/image';
import { Card, CardTitle } from '@/components/ui/card';
import type { Certificate } from '@/lib/types';
import { Clock, Pin } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getDaysUntilExpiry, getFormattedExpiryDate } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

interface CertificateCardProps {
  certificate: Certificate;
  onThumbnailClick: () => void;
}

export default function CertificateCard({ certificate, onThumbnailClick }: CertificateCardProps) {
  const getExpiryInfo = (expiryDate: string | null | undefined) => {
    if (!expiryDate) return null;

    const diffDays = getDaysUntilExpiry(expiryDate);

    if (diffDays === null) {
      return { text: 'Check Expiry', isExpiring: true };
    }

    if (diffDays < 0) {
      return { text: 'Expired', isExpiring: true };
    }
    if (diffDays <= 30) {
      return { text: `Expires in ${diffDays}d`, isExpiring: true };
    }

    const formattedDate = getFormattedExpiryDate(expiryDate);
    if (formattedDate === 'Check Expiry') {
      return { text: 'Check Expiry', isExpiring: true };
    }
    return { text: `Expires on ${formattedDate}`, isExpiring: false };
  };
  
  const expiryInfo = getExpiryInfo(certificate.expiryDate);

  const handleThumbnailClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onThumbnailClick();
  };

  return (
    <Card 
        className={cn(
          "relative cursor-pointer transition-all duration-200 group-hover:shadow-lg group-hover:-translate-y-px h-full",
          "flex flex-row items-center gap-4 p-4",
          expiryInfo?.isExpiring && "border-l-[3px] border-l-destructive shadow-[inset_0_0_10px_rgba(255,0,0,0.1)]"
        )}
    >
      {certificate.pinned && (
         <div className="absolute top-1 right-1 bg-primary/80 backdrop-blur-sm p-1 rounded-full shadow-lg z-10">
            <Pin className="h-3 w-3 text-primary-foreground" />
         </div>
       )}

      <div
        onClick={handleThumbnailClick}
        className="w-24 h-[60px] shrink-0 relative cursor-pointer transition-transform duration-200 group-hover:scale-105"
      >
        <Image
          src={certificate.imageUrl}
          alt={`Thumbnail for ${certificate.title}`}
          data-ai-hint={certificate.imageHint}
          fill
          className="object-cover rounded-lg"
        />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-start gap-2 mb-1.5">
            <CardTitle className="text-base font-bold leading-tight truncate" title={certificate.title}>
                {certificate.title}
            </CardTitle>
            <Badge
                className={cn(
                    'shrink-0 text-white text-[10px] px-1.5 py-0.5',
                     certificate.type === 'Certification'
                    ? 'bg-[#3b82f6] hover:bg-[#3b82f6]/80'
                    : 'bg-[#10b981] hover:bg-[#10b981]/80'
                )}
            >
                {certificate.type}
            </Badge>
        </div>
        
        {expiryInfo && (
          <div className={cn("flex items-center text-sm font-mono", expiryInfo.isExpiring ? "text-destructive" : "text-muted-foreground")}>
            <Clock className="h-3 w-3 mr-1.5 shrink-0" />
            <span>{expiryInfo.text}</span>
          </div>
        )}
      </div>
    </Card>
  );
}
