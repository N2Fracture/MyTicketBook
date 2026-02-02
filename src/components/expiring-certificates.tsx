'use client';

import type { Certificate } from '@/lib/types';
import { BellRing, Clock } from 'lucide-react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getDaysUntilExpiry } from '@/lib/utils';
import { cn } from '@/lib/utils';

interface ExpiringCertificatesProps {
    certificates: Certificate[];
}

export default function ExpiringCertificates({ certificates }: ExpiringCertificatesProps) {
    const expiringSoon = certificates
        .filter(c => {
            const days = getDaysUntilExpiry(c.expiryDate);
            return days !== null && days >= 0 && days <= 30;
        })
        .sort((a, b) => {
            const daysA = getDaysUntilExpiry(a.expiryDate);
            const daysB = getDaysUntilExpiry(b.expiryDate);
            if (daysA === null) return 1;
            if (daysB === null) return -1;
            return daysA - daysB;
        });

    const expiringWithin7Days = expiringSoon.filter(c => {
        const days = getDaysUntilExpiry(c.expiryDate!);
        return days !== null && days <= 7;
    });
    const expiringWithin30Days = expiringSoon.filter(c => {
        const days = getDaysUntilExpiry(c.expiryDate!);
        return days !== null && days > 7 && days <= 30;
    });

    if (expiringSoon.length === 0) {
        return null;
    }

    const renderCertificateItem = (cert: Certificate) => {
        const days = getDaysUntilExpiry(cert.expiryDate!);
        if (days === null) return null;
        return (
            <Link href={`/certificate/${encodeURIComponent(cert.id)}`} key={cert.id} className="block p-3 -mx-3 rounded-lg hover:bg-secondary">
                <div className="flex justify-between items-center">
                    <span className="font-medium truncate pr-4" title={cert.title}>{cert.title}</span>
                    <Badge variant={days <= 7 ? "destructive" : "default"} className="font-mono">
                        <Clock className="mr-1.5 h-3 w-3" />
                        {days === 0 ? 'Expires today' : `Expires in ${days}d`}
                    </Badge>
                </div>
            </Link>
        );
    }

    return (
        <Card className="mb-8 relative overflow-hidden bg-white/70 dark:bg-zinc-900/70 backdrop-blur-lg shadow-lg border border-white/20">
             <div className="absolute inset-0 shadow-[inset_0_0_10px_rgba(215,50,45,0.1)] pointer-events-none z-10" />
            <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary/50 z-10" />
            <CardHeader className="flex-row items-center gap-4 space-y-0 pb-4">
                <div className="p-2.5 rounded-full bg-primary/10">
                    <BellRing className="h-5 w-5 text-primary" />
                </div>
                <CardTitle>Expiring Soon</CardTitle>
            </CardHeader>
            <CardContent>
                {expiringWithin7Days.length > 0 && (
                    <div className='mb-4'>
                        <h4 className="text-sm font-semibold mb-2 text-destructive">In the next 7 days</h4>
                        <div className="space-y-1">
                            {expiringWithin7Days.map(renderCertificateItem)}
                        </div>
                    </div>
                )}
                 {expiringWithin30Days.length > 0 && (
                    <div>
                        <h4 className="text-sm font-semibold mb-2 text-primary">In the next 30 days</h4>
                         <div className="space-y-1">
                            {expiringWithin30Days.map(renderCertificateItem)}
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
