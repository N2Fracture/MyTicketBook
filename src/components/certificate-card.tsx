
'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import Image from 'next/image';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import type { Certificate } from '@/lib/types';
import { Clock, AlertTriangle, ShieldCheck, HardHat, Maximize2 } from 'lucide-react';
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
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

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
  
  // Only calculate expiry info on the client to avoid hydration mismatch
  const expiryInfo = isMounted ? getExpiryInfo(certificate.expiryDate) : null;

  const expiryDisplay = {
    warning: { icon: Clock, classes: 'bg-amber-500/20 text-amber-500 border-amber-500/30' },
    critical: { icon: AlertTriangle, classes: 'bg-destructive/20 text-destructive border-destructive/30' },
    safe: { icon: null, classes: 'bg-emerald-500/20 text-emerald-500 border-emerald-500/30' },
  };

  const ExpiryIcon = expiryInfo ? expiryDisplay[expiryInfo.status].icon : null;

  const handleThumbnailClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onThumbnailClick();
  };
  
  const TypeIcon = certificate.type === 'Certification' ? ShieldCheck : HardHat;
  const typeTooltip = certificate.type === 'Certification' ? 'Trade Certification' : 'Site Orientation';

  const rivetClasses = "absolute w-[6px] h-[6px] rounded-full bg-gradient-to-br from-slate-400 to-slate-600 pointer-events-none z-20 shadow-[inset_1px_1px_1px_rgba(255,255,255,0.2),1px_1px_2px_rgba(0,0,0,0.5)] opacity-60";

  return (
    <Card 
        className={cn(
          "relative overflow-hidden flex flex-col h-full border-white/5",
          "transition-all duration-300 group-hover:border-primary/30 group-hover:shadow-lg group-hover:shadow-primary/5",
          certificate.pinned && "ring-1 ring-primary/20"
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

      <CardHeader className="p-4 pb-3 space-y-0 flex flex-row items-start justify-between">
        <div className="flex-1 min-w-0 pr-2">
           <CardTitle className="text-base font-bold leading-tight line-clamp-2 text-foreground" title={certificate.title}>
              {certificate.title}
          </CardTitle>
        </div>
        <div className="shrink-0">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center justify-center h-6 w-6 rounded-md bg-white/[.03] border border-white/[.1]">
                  <TypeIcon className="h-3.5 w-3.5 text-muted-foreground" />
                </div>
              </TooltipTrigger>
              <TooltipContent side="top">
                <p>{typeTooltip}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </CardHeader>

      <div className="px-4 pb-4 flex-grow flex flex-col">
        <div 
          onClick={handleThumbnailClick}
          className="relative aspect-[1.6/1] w-full rounded-lg overflow-hidden border border-white/5 bg-slate-950 group/img cursor-zoom-in"
        >
          <Image
            src={certificate.imageUrl}
            alt={`Preview of ${certificate.title}`}
            data-ai-hint={certificate.imageHint}
            fill
            className="object-cover transition-transform duration-500 group-hover/img:scale-105"
          />
          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
             <Maximize2 className="text-white h-6 w-6" />
          </div>
          
          {expiryInfo && (
            <div className={cn(
              "absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border backdrop-blur-md",
              expiryDisplay[expiryInfo.status].classes
            )}>
              {ExpiryIcon && <ExpiryIcon className="h-3 w-3 shrink-0" />}
              <span>{expiryInfo.text}</span>
            </div>
          )}
        </div>
        
        {certificate.notes && (
             <p className="mt-3 text-[11px] text-muted-foreground line-clamp-2 italic leading-relaxed">
                {certificate.notes}
             </p>
        )}
      </div>
    </Card>
  );
}

export default React.memo(CertificateCard);
