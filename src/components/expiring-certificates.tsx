'use client';

import type { Certificate } from '@/lib/types';
import { BellRing, Clock, AlertTriangle } from 'lucide-react';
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
        
        const isCritical = days <= 7;
        const badgeColor = isCritical ? 'bg-red-600 hover:bg-red-600/80 dark:bg-red-500 dark:hover:bg-red-500/80' : 'bg-amber-500 hover:bg-amber-500/80 dark:bg-amber-400 dark:hover:bg-amber-400/80';
        const Icon = isCritical ? AlertTriangle : Clock;

        return (
            <Link href={`/certificate/${encodeURIComponent(cert.id)}`} key={cert.id} className="block p-3 -mx-3 rounded-lg hover:bg-secondary">
                <div className="flex justify-between items-center">
                    <span className="font-medium truncate pr-4" title={cert.title}>{cert.title}</span>
                    <Badge variant="default" className={cn("font-mono font-semibold text-white", badgeColor)}>
                        <Icon className="mr-1.5 h-3 w-3" />
                        {days === 0 ? 'Expires today' : `${days}d`}
                    </Badge>
                </div>
            </Link>
        );
    }

    return (
        <Card className="mb-8 relative overflow-hidden shadow-lg dark:shadow-onyx">
             <div className="absolute inset-0 shadow-[inset_0_0_10px_rgba(220,38,38,0.1)] dark:shadow-[inset_0_0_10px_rgba(239,68,68,0.2)] pointer-events-none z-10" />
            <div className="absolute left-0 top-0 bottom-0 w-1 bg-red-500 dark:bg-red-400 z-10" />
            <CardHeader className="flex-row items-center gap-4 space-y-0 pb-4">
                <div className="p-2.5 rounded-full bg-red-100 dark:bg-red-500/20">
                    <BellRing className="h-5 w-5 text-red-600 dark:text-red-400" />
                </div>
                <CardTitle>Expiring Soon</CardTitle>
            </CardHeader>
            <CardContent>
                {expiringWithin7Days.length > 0 && (
                    <div className='mb-4'>
                        <h4 className="text-sm font-semibold mb-2 text-red-600 dark:text-red-400">In the next 7 days</h4>
                        <div className="space-y-1">
                            {expiringWithin7Days.map(renderCertificateItem)}
                        </div>
                    </div>
                )}
                 {expiringWithin30Days.length > 0 && (
                    <div>
                        <h4 className="text-sm font-semibold mb-2 text-amber-500 dark:text-amber-400">In the next 30 days</h4>
                         <div className="space-y-1">
                            {expiringWithin30Days.map(renderCertificateItem)}
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
