
'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import Image from 'next/image';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import type { Certificate } from '@/lib/types';
import { Clock, AlertTriangle, ShieldCheck, HardHat, CalendarDays, Loader2, Info } from 'lucide-react';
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
}

function CertificateCard({ certificate }: CertificateCardProps) {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const getExpiryInfo = (expiryDate: string | null | undefined) => {
    if (!isValidDateString(expiryDate)) return null;

    const diffDays = getDaysUntilExpiry(expiryDate);
    if (diffDays === null) return null;

    const formattedDate = getFormattedExpiryDate(expiryDate);
    let relativeText = "";
    let status: 'info' | 'warning' | 'critical' | 'safe' = 'safe';

    if (diffDays < 0) {
      relativeText = 'Expired';
      status = 'critical';
    } else if (diffDays <= 30) {
      relativeText = `${diffDays}d left`;
      status = 'critical';
    } else if (diffDays <= 60) {
      relativeText = `${diffDays}d left`;
      status = 'warning';
    } else if (diffDays <= 90) {
      relativeText = `${diffDays}d left`;
      status = 'info';
    } else {
      relativeText = `${diffDays}d left`;
      status = 'safe';
    }
    
    return { formattedDate, relativeText, status };
  };
  
  const expiryInfo = isMounted ? getExpiryInfo(certificate.expiryDate) : null;

  const expiryDisplay = {
    info: { icon: Info, classes: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
    warning: { icon: Clock, classes: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
    critical: { icon: AlertTriangle, classes: 'bg-destructive/10 text-destructive border-destructive/20' },
    safe: { icon: CalendarDays, classes: 'bg-primary/10 text-primary border-primary/20' },
  };
  
  const TypeIcon = certificate.type === 'Certification' ? ShieldCheck : HardHat;

  const rivetClasses = "absolute w-[6px] h-[6px] rounded-full bg-gradient-to-br from-slate-400 to-slate-600 pointer-events-none z-20 shadow-[inset_1px_1px_1px_rgba(255,255,255,0.2),1px_1px_2px_rgba(0,0,0,0.5)] opacity-60";

  const isPending = certificate.status === 'pending' || certificate.status === 'processing';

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
                <p>{certificate.type}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </CardHeader>

      <div className="px-4 pb-4 flex-grow flex flex-col">
        <div className="relative aspect-[1.6/1] w-full rounded-lg overflow-hidden border border-white/5 bg-slate-950 group/img">
          <Image
            src={certificate.imageUrl}
            alt={`Preview of ${certificate.title}`}
            data-ai-hint={certificate.imageHint}
            fill
            className={cn(
                "object-cover transition-transform duration-500 group-hover/img:scale-105",
                isPending && "opacity-40 grayscale"
            )}
          />
          {isPending && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/40 backdrop-blur-[2px]">
                <Loader2 className="h-8 w-8 text-white animate-spin mb-2" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-white">Analyzing...</span>
            </div>
          )}
        </div>
        
        {isMounted && expiryInfo ? (
            <div className={cn(
              "mt-3 flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-semibold backdrop-blur-sm",
              expiryDisplay[expiryInfo.status].classes
            )}>
              <div className="flex items-center gap-2">
                {React.createElement(expiryDisplay[expiryInfo.status].icon, { className: "h-3.5 w-3.5" })}
                <span>{expiryInfo.formattedDate}</span>
              </div>
              <span className="uppercase tracking-tighter opacity-80">{expiryInfo.relativeText}</span>
            </div>
        ) : isMounted && certificate.status === 'failed' ? (
            <div className="mt-3 flex items-center gap-2 px-3 py-2 rounded-lg border border-destructive/20 bg-destructive/5 text-xs font-medium text-destructive">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>Digitization Failed - Check Connection</span>
            </div>
        ) : isMounted ? (
            <div className="mt-3 flex items-center gap-2 px-3 py-2 rounded-lg border border-white/5 bg-white/[0.02] text-xs font-medium text-muted-foreground italic">
                <CalendarDays className="h-3.5 w-3.5 opacity-50" />
                <span>{isPending ? 'Calculating Expiry...' : 'No Expiry Set'}</span>
            </div>
        ) : (
            <div className="mt-3 h-8 bg-muted animate-pulse rounded-lg" />
        )}
      </div>
    </Card>
  );
}

export default React.memo(CertificateCard);
