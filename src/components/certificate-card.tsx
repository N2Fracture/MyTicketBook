'use client';

import Image from 'next/image';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { Certificate } from '@/lib/types';
import { Calendar } from 'lucide-react';

interface CertificateCardProps {
  certificate: Certificate;
  onView: () => void;
}

export default function CertificateCard({ certificate, onView }: CertificateCardProps) {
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
        </div>
      </CardHeader>
      <CardContent className="p-4 flex-grow flex flex-col justify-between">
        <div>
            <CardTitle className="text-lg font-semibold leading-tight mb-2 truncate" title={certificate.title}>
                {certificate.title}
            </CardTitle>
        </div>
        <CardDescription className="flex items-center text-sm text-muted-foreground mt-3">
          <Calendar className="h-4 w-4 mr-1.5" />
          Added on {new Date(certificate.dateAdded).toLocaleDateString()}
        </CardDescription>
      </CardContent>
    </Card>
  );
}
