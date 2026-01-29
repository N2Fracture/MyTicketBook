'use client';

import { useState, useMemo, useEffect } from 'react';
import type { Certificate } from '@/lib/types';
import { initialCertificates } from '@/lib/data';
import Header from '@/components/header';
import { Input } from '@/components/ui/input';
import CertificateCard from '@/components/certificate-card';
import CertificateDetailsDialog from '@/components/certificate-details-dialog';
import { Search } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

export default function Home() {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCertificate, setSelectedCertificate] = useState<Certificate | null>(null);

  useEffect(() => {
    // Simulate fetching data
    setCertificates(initialCertificates);
  }, []);

  const addCertificate = (newCertificate: Certificate) => {
    setCertificates(prev => [newCertificate, ...prev]);
  };
  
  const deleteCertificate = (id: string) => {
    setCertificates(prev => prev.filter(cert => cert.id !== id));
  };
  
  const updateCertificate = (updatedCertificate: Certificate) => {
    setCertificates(prev =>
      prev.map(cert => (cert.id === updatedCertificate.id ? updatedCertificate : cert))
    );
    setSelectedCertificate(updatedCertificate);
  };


  const filteredCertificates = useMemo(() => {
    if (!searchQuery) {
      return certificates;
    }
    return certificates.filter(cert =>
      cert.title.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [certificates, searchQuery]);

  return (
    <div className="flex flex-col min-h-screen">
      <Header addCertificate={addCertificate} />
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="relative mb-8">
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
                    className="w-full"
                  >
                    <CertificateCard
                      certificate={cert}
                      onView={() => setSelectedCertificate(cert)}
                    />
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
      <CertificateDetailsDialog
        certificate={selectedCertificate}
        open={!!selectedCertificate}
        onOpenChange={isOpen => !isOpen && setSelectedCertificate(null)}
        onDelete={deleteCertificate}
        onUpdate={updateCertificate}
      />
    </div>
  );
}
