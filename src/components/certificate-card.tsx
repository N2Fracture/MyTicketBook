'use client';

import * as React from 'react';
import Image from 'next/image';
import { Card, CardTitle } from '@/components/ui/card';
import type { Certificate } from '@/lib/types';
import { Clock, AlertTriangle, ShieldCheck, HardHat } from 'lucide-react';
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

  const rivetClasses = "absolute w-2 h-2 rounded-full bg-gradient-to-br from-slate-200 to-slate-400 pointer-events-none z-20 shadow-[inset_1px_1px_2px_rgba(255,255,255,0.7),_1px_1px_2px_rgba(0,0,0,0.6)]";

  return (
    <Card 
        className={cn(
          "relative cursor-pointer transition-all duration-200 group-hover:shadow-lg group-hover:-translate-y-px",
          "p-4 min-h-[120px]",
          expiryInfo?.status && expiryInfo.status !== 'safe' && "border-l-[3px]",
          expiryInfo?.status === 'critical' && "border-l-red-600 dark:border-l-red-500 shadow-[inset_0_0_10px_rgba(220,38,38,0.1)] dark:shadow-[inset_0_0_15px_rgba(239,68,68,0.2)]",
          expiryInfo?.status === 'warning' && "border-l-amber-500 dark:border-l-amber-400 shadow-[inset_0_0_10px_rgba(245,158,11,0.1)] dark:shadow-[inset_0_0_15px_rgba(251,191,36,0.15)]",
          certificate.pinned && "dark:bg-background"
        )}
    >
       {certificate.pinned && (
        <>
            <div className={`${rivetClasses} top-[6px] left-[6px]`} />
            <div className={`${rivetClasses} top-[6px] right-[6px]`} />
            <div className={`${rivetClasses} bottom-[6px] left-[6px]`} />
            <div className={`${rivetClasses} bottom-[6px] right-[6px]`} />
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
          <CardTitle className="text-[1.1rem] font-bold leading-normal text-white" title={certificate.title}>
              {certificate.title}
          </CardTitle>
        </div>

        {/* UTILITY LANE */}
        <div className="flex flex-col items-end gap-2 shrink-0">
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

          {expiryInfo && ExpiryIcon && expiryInfo.status !== 'safe' ? (
            <div className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-1.5 py-0.5 text-[11px] font-semibold font-mono",
              expiryDisplay[expiryInfo.status].classes
            )}>
              <ExpiryIcon className="h-3 w-3 shrink-0" />
              <span>{expiryInfo.text}</span>
            </div>
          ) : certificate.expiryDate && getFormattedExpiryDate(certificate.expiryDate) !== 'Check Expiry' ? (
              <p className="text-xs text-muted-foreground font-mono whitespace-nowrap">
                  {getFormattedExpiryDate(certificate.expiryDate)}
              </p>
          ) : null}
        </div>
      </div>
    </Card>
  );
}

export default React.memo(CertificateCard);
