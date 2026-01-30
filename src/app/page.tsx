'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';
import type { Certificate } from '@/lib/types';
import { getAllCertificates, initializeDb } from '@/lib/db';
import Header from '@/components/header';
import CertificateCard from '@/components/certificate-card';
import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';
import ExpiringCertificates from '@/components/expiring-certificates';
import { useToast } from '@/hooks/use-toast';

export default function Home() {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'default' | 'title' | 'expiryDate'>('default');
  const { toast } = useToast();

  const fetchCertificates = useCallback(async () => {
    try {
      await initializeDb(); // Initializes with sample data if empty
      const certs = await getAllCertificates();
      setCertificates(certs);
    } catch (error) {
      console.error("Failed to read from IndexedDB", error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Could not load certificates from the database.',
      });
    }
  }, [toast]);

  useEffect(() => {
    fetchCertificates();
  }, [fetchCertificates]);
  
  // When the page gets focus, re-read from db to get updates
  // made on other pages (like edit/delete).
  useEffect(() => {
    window.addEventListener('focus', fetchCertificates);
    return () => {
      window.removeEventListener('focus', fetchCertificates);
    };
  }, [fetchCertificates]);


  const filteredCertificates = useMemo(() => {
    const sorted = [...certificates].sort((a, b) => {
      // Pinned items only get priority in the "default" sort order.
      if (sortBy === 'default') {
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
      }

      if (sortBy === 'title') {
        return a.title.localeCompare(b.title);
      }

      if (sortBy === 'expiryDate') {
        // Certificates without an expiry date go to the end.
        if (!a.expiryDate) return 1;
        if (!b.expiryDate) return -1;
        // Certificates that expire sooner should come first.
        return new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime();
      }

      // Default sort order (after pin)
      // 1. Pinned items already handled above for 'default' sort.

      // 2. Category ('Certification' before 'Orientation')
      if (a.category !== b.category) {
        return a.category === 'Certification' ? -1 : 1;
      }
      // 3. Name (A-Z)
      const titleComparison = a.title.localeCompare(b.title);
      if (titleComparison !== 0) {
        return titleComparison;
      }
      // 4. Expiry Date (soonest first)
      if (!a.expiryDate) return 1; // No expiry date goes to the end
      if (!b.expiryDate) return -1; // No expiry date goes to the end
      return new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime();
    });

    if (!searchQuery) {
      return sorted;
    }
    
    return sorted.filter(cert =>
      cert.title.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [certificates, searchQuery, sortBy]);

  return (
    <div className="flex flex-col min-h-screen">
      <Header 
        addCertificateCallback={fetchCertificates}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        sortBy={sortBy}
        setSortBy={setSortBy}
      />
      <main className="flex-1 px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <ExpiringCertificates certificates={certificates} />

          {filteredCertificates.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <AnimatePresence>
                {filteredCertificates.map((cert, index) => (
                   <motion.div
                    key={cert.id}
                    layout
                    initial={{ opacity: 0, y: 20, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -20, scale: 0.95 }}
                    transition={{ duration: 0.3, delay: index * 0.05 }}
                    className="w-full h-full"
                  >
                    <Link href={`/certificate/${encodeURIComponent(cert.id)}`} className="h-full block">
                      <CertificateCard certificate={cert} />
                    </Link>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          ) : (
            <div className="text-center py-16 px-6 bg-card rounded-lg shadow-sm">
              <h3 className="text-xl font-medium text-foreground">No Certificates Found</h3>
              <p className="text-muted-foreground mt-2">
                {searchQuery ? 'Try a different search term.' : 'Click the menu and select "Add Certificate" to get started.'}
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
