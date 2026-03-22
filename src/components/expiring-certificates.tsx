'use client';

import { useState, useEffect, useMemo } from 'react';
import type { Certificate } from '@/lib/types';
import { BellRing, Clock, AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getDaysUntilExpiry } from '@/lib/utils';
import { cn } from '@/lib/utils';

interface ExpiringCertificatesProps {
    certificates: Certificate[];
}

export default function ExpiringCertificates({ certificates }: ExpiringCertificatesProps) {
    const [isMounted, setIsMounted] = useState(false);

    useEffect(() => {
        setIsMounted(true);
    }, []);

    const { expiringWithin7Days, expiringWithin30Days } = useMemo(() => {
        if (!isMounted) return { expiringWithin7Days: [], expiringWithin30Days: [] };

        const expiringSoon = certificates
            .filter(c => {
                const days = getDaysUntilExpiry(c.expiryDate);
                return days !== null && days >= 0 && days <= 30;
            })
            .sort((a, b) => {
                const daysA = getDaysUntilExpiry(a.expiryDate);
                const daysB = getDaysUntilExpiry(b.expiryDate);
                return (daysA || 0) - (daysB || 0);
            });

        return {
            expiringWithin7Days: expiringSoon.filter(c => (getDaysUntilExpiry(c.expiryDate!) || 0) <= 7),
            expiringWithin30Days: expiringSoon.filter(c => {
                const days = getDaysUntilExpiry(c.expiryDate!);
                return days !== null && days > 7 && days <= 30;
            }),
        };
    }, [certificates, isMounted]);

    if (!isMounted || (expiringWithin7Days.length === 0 && expiringWithin30Days.length === 0)) {
        return null;
    }

    const renderCertificateItem = (cert: Certificate) => {
        const days = getDaysUntilExpiry(cert.expiryDate!);
        if (days === null) return null;
        
        const isCritical = days <= 7;
        const expiryClasses = isCritical ? 'text-destructive' : 'text-warning';
        const Icon = isCritical ? AlertTriangle : Clock;

        return (
            <Link href={`/certificate/${encodeURIComponent(cert.id)}`} key={cert.id} className="block p-3 -mx-3 rounded-lg hover:bg-secondary">
                <div className="flex justify-between items-center">
                    <span className="font-medium truncate pr-4" title={cert.title}>{cert.title}</span>
                    <div className={cn("inline-flex items-center gap-1.5 text-base font-semibold", expiryClasses)}>
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{days === 0 ? 'Expires today' : `${days}d`}</span>
                    </div>
                </div>
            </Link>
        );
    }

    return (
        <Card className="mb-8">
            <CardHeader className="flex-row items-center gap-4 space-y-0 pb-4">
                <div className="p-2.5 rounded-full bg-secondary">
                    <BellRing className="h-5 w-5 text-muted-foreground" />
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
                        <h4 className="text-sm font-semibold mb-2 text-warning">In the next 30 days</h4>
                         <div className="space-y-1">
                            {expiringWithin30Days.map(renderCertificateItem)}
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
