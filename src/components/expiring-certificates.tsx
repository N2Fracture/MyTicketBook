'use client';

import { useState, useEffect, useMemo } from 'react';
import type { Certificate } from '@/lib/types';
import { BellRing, Clock, AlertTriangle, Info } from 'lucide-react';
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

    const { expiringWithin30, expiringWithin60, expiringWithin90 } = useMemo(() => {
        if (!isMounted) return { expiringWithin30: [], expiringWithin60: [], expiringWithin90: [] };

        const expiringSoon = certificates
            .filter(c => {
                const days = getDaysUntilExpiry(c.expiryDate);
                // Surface if expiring within 90 days
                return days !== null && days >= 0 && days <= 90;
            })
            .sort((a, b) => {
                const daysA = getDaysUntilExpiry(a.expiryDate);
                const daysB = getDaysUntilExpiry(b.expiryDate);
                return (daysA || 0) - (daysB || 0);
            });

        return {
            expiringWithin30: expiringSoon.filter(c => {
                const days = getDaysUntilExpiry(c.expiryDate!);
                return days !== null && days <= 30;
            }),
            expiringWithin60: expiringSoon.filter(c => {
                const days = getDaysUntilExpiry(c.expiryDate!);
                return days !== null && days > 30 && days <= 60;
            }),
            expiringWithin90: expiringSoon.filter(c => {
                const days = getDaysUntilExpiry(c.expiryDate!);
                return days !== null && days > 60 && days <= 90;
            }),
        };
    }, [certificates, isMounted]);

    if (!isMounted || (expiringWithin30.length === 0 && expiringWithin60.length === 0 && expiringWithin90.length === 0)) {
        return null;
    }

    const renderItem = (cert: Certificate) => {
        const days = getDaysUntilExpiry(cert.expiryDate!);
        if (days === null) return null;
        
        let colorClasses = 'text-primary'; // Defaults to Deep Sea Blue for 90-day info
        let Icon = Info;

        if (days <= 30) {
            colorClasses = 'text-destructive';
            Icon = AlertTriangle;
        } else if (days <= 60) {
            colorClasses = 'text-warning';
            Icon = Clock;
        }

        return (
            <Link href={`/certificate/${encodeURIComponent(cert.id)}`} key={cert.id} className="block p-3 -mx-3 rounded-lg hover:bg-secondary transition-colors">
                <div className="flex justify-between items-center text-sm">
                    <span className="font-medium truncate pr-4" title={cert.title}>{cert.title}</span>
                    <div className={cn("inline-flex items-center gap-1.5 font-bold whitespace-nowrap", colorClasses)}>
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{days === 0 ? 'Expires today' : `${days}d left`}</span>
                    </div>
                </div>
            </Link>
        );
    }

    return (
        <Card className="mb-8 border-primary/20 bg-primary/[0.02] shadow-sm">
            <CardHeader className="flex-row items-center gap-4 space-y-0 pb-4">
                <div className="p-2.5 rounded-full bg-primary/10">
                    <BellRing className="h-5 w-5 text-primary" />
                </div>
                <CardTitle className="text-lg">Expiry Notifications</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
                {expiringWithin30.length > 0 && (
                    <div>
                        <h4 className="text-xs font-bold uppercase tracking-widest text-destructive mb-2">Action Required (Within 30 Days)</h4>
                        <div className="space-y-1">
                            {expiringWithin30.map(renderItem)}
                        </div>
                    </div>
                )}
                 {expiringWithin60.length > 0 && (
                    <div>
                        <h4 className="text-xs font-bold uppercase tracking-widest text-warning mb-2">Attention Needed (Within 60 Days)</h4>
                         <div className="space-y-1">
                            {expiringWithin60.map(renderItem)}
                        </div>
                    </div>
                )}
                {expiringWithin90.length > 0 && (
                    <div>
                        <h4 className="text-xs font-bold uppercase tracking-widest text-primary mb-2">Upcoming (Within 90 Days)</h4>
                         <div className="space-y-1">
                            {expiringWithin90.map(renderItem)}
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}