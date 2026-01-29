'use client';

import { useState, useMemo, useEffect } from 'react';
import type { Certificate } from '@/lib/types';
import { initialCertificates } from '@/lib/data';
import Header from '@/components/header';
import { Input } from '@/components/ui/input';
import CertificateCard from '@/components/certificate-card';
import { Search, ArrowUpDown, Plus } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';
import ExpiringCertificates from '@/components/expiring-certificates';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { AddCertificateDialog } from '@/components/add-certificate-dialog';

const CERTIFICATES_STORAGE_KEY = 'certificate_vault_app';

export default function Home() {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'default' | 'title' | 'expiryDate'>('default');

  useEffect(() => {
    try {
      const storedCerts = localStorage.getItem(CERTIFICATES_STORAGE_KEY);
      if (storedCerts) {
        setCertificates(JSON.parse(storedCerts));
      } else {
        // First time load, initialize with sample data
        setCertificates(initialCertificates);
        localStorage.setItem(CERTIFICATES_STORAGE_KEY, JSON.stringify(initialCertificates));
      }
    } catch (error) {
      console.error("Failed to read from localStorage", error);
      setCertificates(initialCertificates);
    }

    // When the page gets focus, re-read from local storage to get updates
    // made on other pages (like edit/delete).
    const handleFocus = () => {
      try {
        const storedCerts = localStorage.getItem(CERTIFICATES_STORAGE_KEY);
        if (storedCerts) {
            setCertificates(JSON.parse(storedCerts));
        }
      } catch (error) {
          console.error("Failed to read from localStorage on focus", error);
      }
    };

    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
    };

  }, []);

  const updateCertificatesInStorage = (newCerts: Certificate[] | ((prevState: Certificate[]) => Certificate[])) => {
    setCertificates(prevCerts => {
        const updatedCerts = typeof newCerts === 'function' ? newCerts(prevCerts) : newCerts;
        try {
            localStorage.setItem(CERTIFICATES_STORAGE_KEY, JSON.stringify(updatedCerts));
        } catch (error) {
            console.error("Failed to write to localStorage", error);
        }
        return updatedCerts;
    });
  };

  const addCertificate = (newCertificate: Certificate) => {
    updateCertificatesInStorage(prev => [newCertificate, ...prev]);
  };

  const filteredCertificates = useMemo(() => {
    const sorted = [...certificates].sort((a, b) => {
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

      // Default sort
      // 1. Category ('Certification' before 'Orientation')
      if (a.category !== b.category) {
        return a.category === 'Certification' ? -1 : 1;
      }
      // 2. Name (A-Z)
      const titleComparison = a.title.localeCompare(b.title);
      if (titleComparison !== 0) {
        return titleComparison;
      }
      // 3. Expiry Date (soonest first)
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
      <Header addCertificate={addCertificate} />
      <main className="flex-1 px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <ExpiringCertificates certificates={certificates} />
          <div className="flex items-center gap-4 mb-8">
            <div className="relative flex-grow">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search certificates by name..."
                className="pl-10 h-12 text-base"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                aria-label="Search certificates"
              />
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-12 shrink-0">
                  <ArrowUpDown className="mr-2 h-4 w-4" />
                  Sort
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end">
                <DropdownMenuLabel>Sort by</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuRadioGroup value={sortBy} onValueChange={(value) => setSortBy(value as 'default' | 'title' | 'expiryDate')}>
                  <DropdownMenuRadioItem value="default">Default</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="title">Name (A-Z)</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="expiryDate">Expiry Date (Soonest)</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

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
                    <Link href={`/certificate/${cert.id}`} className="h-full block">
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
                {searchQuery ? 'Try a different search term.' : 'Click "Add Certificate" to get started.'}
              </p>
            </div>
          )}
        </div>
      </main>
      <AddCertificateDialog addCertificate={addCertificate}>
        <Button
            className="md:hidden fixed bottom-6 right-6 h-16 w-16 rounded-full shadow-lg z-50 flex items-center justify-center"
            aria-label="Add Certificate"
        >
            <Plus className="h-8 w-8" />
        </Button>
      </AddCertificateDialog>
    </div>
  );
}
