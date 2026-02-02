'use client';

import * as React from 'react';
import Image from 'next/image';
import { Card, CardTitle } from '@/components/ui/card';
import type { Certificate } from '@/lib/types';
import { Clock, Pin, AlertTriangle, ShieldCheck, HardHat } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getDaysUntilExpiry, getFormattedExpiryDate } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

interface CertificateCardProps {
  certificate: Certificate;
  onThumbnailClick: () => void;
}

function CertificateCard({ certificate, onThumbnailClick }: CertificateCardProps) {
  const getExpiryInfo = (expiryDate: string | null | undefined): { text: string; status: 'safe' | 'warning' | 'critical' } | null => {
    if (!expiryDate) return null;

    const diffDays = getDaysUntilExpiry(expiryDate);

    if (diffDays === null) {
      return { text: 'Check Expiry', status: 'critical' };
    }

    if (diffDays < 0) {
      return { text: 'Expired', status: 'critical' };
    }
    if (diffDays === 0) {
      return { text: 'Expires today', status: 'critical' };
    }
    if (diffDays <= 7) {
      return { text: `${diffDays}d`, status: 'critical' };
    }
    if (diffDays <= 30) {
      return { text: `${diffDays}d`, status: 'warning' };
    }

    const formattedDate = getFormattedExpiryDate(expiryDate);
    if (formattedDate === 'Check Expiry') {
      return { text: 'Check Expiry', status: 'critical' };
    }
    return { text: `Expires on ${formattedDate}`, status: 'safe' };
  };
  
  const expiryInfo = getExpiryInfo(certificate.expiryDate);

  const expiryDisplay = {
    safe: { icon: ShieldCheck, classes: 'bg-green-500/10 text-green-400 border-green-500/30' },
    warning: { icon: Clock, classes: 'bg-amber-400/10 text-amber-400 border-amber-500/30' },
    critical: { icon: AlertTriangle, classes: 'bg-red-500/10 text-red-400 border-red-500/30' },
  };

  const ExpiryIcon = expiryInfo ? expiryDisplay[expiryInfo.status].icon : null;

  const handleThumbnailClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onThumbnailClick();
  };
  
  const TypeIcon = certificate.type === 'Certification' ? ShieldCheck : HardHat;
  const typeTooltip = certificate.type === 'Certification' ? 'Trade Certification' : 'Site Orientation';

  return (
    <Card 
        className={cn(
          "relative cursor-pointer transition-all duration-200 group-hover:shadow-lg group-hover:-translate-y-px h-full",
          "flex flex-row items-center gap-4 p-4",
          expiryInfo?.status !== 'safe' && "border-l-[3px]",
          expiryInfo?.status === 'critical' && "border-l-red-600 dark:border-l-red-500 shadow-[inset_0_0_10px_rgba(220,38,38,0.1)] dark:shadow-[inset_0_0_15px_rgba(239,68,68,0.2)]",
          expiryInfo?.status === 'warning' && "border-l-amber-500 dark:border-l-amber-400 shadow-[inset_0_0_10px_rgba(245,158,11,0.1)] dark:shadow-[inset_0_0_15px_rgba(251,191,36,0.15)]"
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
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center justify-center shrink-0 h-6 w-6 rounded-md bg-white/[.05] border border-white/[.2]">
                    <TypeIcon className="h-4 w-4 text-slate-300" />
                  </div>
                </TooltipTrigger>
                <TooltipContent side="top">
                  <p>{typeTooltip}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
        </div>
        
        {expiryInfo && ExpiryIcon && (
          <div className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-1.5 py-0.5 text-[11px] font-semibold font-mono",
            expiryDisplay[expiryInfo.status].classes
          )}>
            <ExpiryIcon className="h-3 w-3 shrink-0" />
            <span>{expiryInfo.text}</span>
          </div>
        )}
      </div>
    </Card>
  );
}

export default React.memo(CertificateCard);
