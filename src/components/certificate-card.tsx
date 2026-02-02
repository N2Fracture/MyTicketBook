'use client';

import * as React from 'react';
import Image from 'next/image';
import { Card, CardTitle } from '@/components/ui/card';
import type { Certificate } from '@/lib/types';
import { Clock, AlertTriangle, ShieldCheck, HardHat } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getDaysUntilExpiry, getFormattedExpiryDate, isValidDateString } from '@/lib/utils';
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
    const getExpiryInfo = (expiryDate: string | null | undefined): { text: string; status: 'warning' | 'critical' | 'safe' } | null => {
    if (!isValidDateString(expiryDate)) return null;

    const diffDays = getDaysUntilExpiry(expiryDate);
    if (diffDays === null) return null;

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
    if (diffDays > 30) {
      return { text: getFormattedExpiryDate(expiryDate), status: 'safe' };
    }
    
    return null;
  };
  
  const expiryInfo = getExpiryInfo(certificate.expiryDate);

  const expiryDisplay = {
    warning: { icon: Clock, classes: 'bg-amber-950 text-amber-500 border border-amber-500/60 shadow-inner' },
    critical: { icon: AlertTriangle, classes: 'bg-red-950 text-red-500 border border-red-500/60 shadow-inner' },
    safe: { icon: null, classes: 'bg-slate-600 text-slate-200 border border-slate-400/50 shadow-inner' },
  };

  const ExpiryIcon = expiryInfo ? expiryDisplay[expiryInfo.status].icon : null;

  const handleThumbnailClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onThumbnailClick();
  };
  
  const TypeIcon = certificate.type === 'Certification' ? ShieldCheck : HardHat;
  const typeTooltip = certificate.type === 'Certification' ? 'Trade Certification' : 'Site Orientation';

  const rivetClasses = "absolute w-[6px] h-[6px] rounded-full bg-gradient-to-br from-slate-600 to-slate-800 pointer-events-none z-20 shadow-[inset_1px_1px_1px_rgba(255,255,255,0.1),1px_1px_3px_rgba(0,0,0,0.8)] opacity-80";

  return (
    <Card 
        className={cn(
          "relative cursor-pointer transition-transform duration-200 group-hover:-translate-y-px",
          "p-5 min-h-[120px] border border-solid border-white/5"
        )}
    >
       {certificate.pinned && (
        <>
            <div className={`${rivetClasses} top-2.5 left-2.5`} />
            <div className={`${rivetClasses} top-2.5 right-2.5`} />
            <div className={`${rivetClasses} bottom-2.5 left-2.5`} />
            <div className={`${rivetClasses} bottom-2.5 right-2.5`} />
        </>
       )}

      <div className="flex items-start gap-4">
        {/* THUMBNAIL */}
        <div
          onClick={handleThumbnailClick}
          className="w-24 shrink-0 aspect-[1.6/1] relative cursor-pointer transition-transform duration-200 group-hover:scale-105"
        >
          <Image
            src={certificate.imageUrl}
            alt={`Thumbnail for ${certificate.title}`}
            data-ai-hint={certificate.imageHint}
            fill
            className="object-cover rounded-md"
          />
        </div>

        {/* TITLE */}
        <div className="flex-1 min-w-0">
          <CardTitle className="text-[1.1rem] font-bold leading-normal text-foreground" title={certificate.title}>
              {certificate.title}
          </CardTitle>
        </div>

        {/* UTILITY LANE */}
        <div className="flex flex-col items-end gap-2 shrink-0">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center justify-center shrink-0 h-6 w-6 rounded-md bg-white/[.05] border border-white/[.2]">
                  <TypeIcon className="h-4 w-4 text-muted-foreground" />
                </div>
              </TooltipTrigger>
              <TooltipContent side="top">
                <p>{typeTooltip}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {expiryInfo && (
            <div className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold",
              expiryDisplay[expiryInfo.status].classes
            )}>
              {ExpiryIcon && <ExpiryIcon className="h-3 w-3 shrink-0" />}
              <span>{expiryInfo.text}</span>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

export default React.memo(CertificateCard);
