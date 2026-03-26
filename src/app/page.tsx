'use client';

import { useState, useMemo, useEffect, useCallback, Suspense, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import type { Certificate } from '@/lib/types';
import { getAllCertificates, initializeDb } from '@/lib/db';
import Header from '@/components/header';
import CertificateCard from '@/components/certificate-card';
import { AddCertificateDialog } from '@/components/add-certificate-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';
import ExpiringCertificates from '@/components/expiring-certificates';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import Fuse from 'fuse.js';
import { Button } from '@/components/ui/button';
import { SearchX, Loader2 } from 'lucide-react';

function CertificateCardSkeleton() {
  return (
    <Card className="overflow-hidden h-full flex flex-col border-white/5 bg-card/50">
      <CardHeader className="p-0">
        <div className="aspect-[1.6/1] w-full relative">
          <Skeleton className="w-full h-full rounded-none" />
        </div>
      </CardHeader>
      <CardContent className="p-4 flex-grow flex flex-col justify-between">
        <div className="space-y-3">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-6 w-full" />
        </div>
        <div className="h-5 mt-4" />
      </CardContent>
    </Card>
  );
}

function HomePageContent() {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'default' | 'title' | 'expiryDate'>('default');
  const [isAddDialogOpen, setAddDialogOpen] = useState(false);
  const [sharedImage, setSharedImage] = useState<string | null>(null);
  
  const hasRestoredScroll = useRef(false);
  const listRef = useRef<HTMLDivElement>(null);

  const { toast } = useToast();
  const searchParams = useSearchParams();
  const router = useRouter();

  const fetchCertificates = useCallback(async () => {
    try {
      await initializeDb();
      const fetched = await getAllCertificates();
      setCertificates(fetched);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Could not load your book.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchCertificates();
  }, [fetchCertificates]);

  // Disable native scroll restoration to handle it deterministically
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  // Robust Scroll Restoration Logic
  useEffect(() => {
    // Only attempt restoration if loading is done AND certificates are set (even if empty)
    if (!isLoading && !hasRestoredScroll.current) {
        const savedScroll = sessionStorage.getItem('dashboard-scroll-pos');
        if (savedScroll) {
            // Wait for the DOM to paint the list items
            requestAnimationFrame(() => {
              const timeoutId = setTimeout(() => {
                window.scrollTo({ top: parseInt(savedScroll, 10), behavior: 'instant' });
                hasRestoredScroll.current = true;
              }, 100); // Small buffer for Framer Motion initial layout
              return () => clearTimeout(timeoutId);
            });
        } else {
            hasRestoredScroll.current = true;
        }
    }
  }, [isLoading, certificates]);

  // Real-time tracking of scroll position
  useEffect(() => {
    const handleScroll = () => {
      // Only track if we've finished restoring and are actually scrolling manually
      if (!isLoading && hasRestoredScroll.current) {
        sessionStorage.setItem('dashboard-scroll-pos', window.scrollY.toString());
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isLoading]);

  // Search Debouncing
  useEffect(() => {
      const timer = setTimeout(() => {
          setSearchQuery(searchInput);
      }, 150);
      return () => clearTimeout(timer);
  }, [searchInput]);

  // Handle Share Target / Shared Image
  useEffect(() => {
    const isShared = searchParams.get('shared');
    if (!isShared) return;

    const checkSharedImage = async () => {
        try {
            if (typeof window === 'undefined' || !('caches' in window)) return;
            const cache = await caches.open('shared-files-cache');
            const response = await cache.match('/shared-image');
            if (response) {
                const blob = await response.blob();
                const dataUri = await new Promise<string>(resolve => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result as string);
                    reader.readAsDataURL(blob);
                });
                setSharedImage(dataUri);
                setAddDialogOpen(true);
                cache.delete('/shared-image');
                router.replace('/', { scroll: false });
            }
        } catch (error) {
            console.error('Error checking for shared image:', error);
        }
    };
    checkSharedImage();
  }, [searchParams, router]);

  const onCertificateAdded = () => {
    fetchCertificates();
    setAddDialogOpen(false);
    sessionStorage.removeItem('dashboard-scroll-pos');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
    
  const filteredAndSortedCertificates = useMemo(() => {
    let results: Certificate[];

    if (!searchQuery) {
      results = [...certificates];
    } else {
      const fuse = new Fuse(certificates, {
        keys: [
          { name: 'title', weight: 2 },
          { name: 'notes', weight: 1 },
          { name: 'extractedText', weight: 1 },
          { name: 'type', weight: 1 },
        ],
        threshold: 0.5,
      });
      results = fuse.search(searchQuery).map(result => result.item);
    }
    
    return results.sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title);
      }

      if (sortBy === 'expiryDate') {
        if (a.expiryDate && !b.expiryDate) return -1;
        if (!a.expiryDate && b.expiryDate) return 1;
        if (!a.expiryDate && !b.expiryDate) return a.title.localeCompare(b.title);
        return new Date(a.expiryDate!).getTime() - new Date(b.expiryDate!).getTime();
      }

      if (a.type !== b.type) {
        return a.type === 'Certification' ? -1 : 1;
      }
      return a.title.localeCompare(b.title);
    });
  }, [certificates, searchQuery, sortBy]);

  const certificateGroups = useMemo(() => {
    if (searchQuery || sortBy !== 'default') {
        return { ' ': filteredAndSortedCertificates };
    }
    
    const groups: { [key: string]: Certificate[] } = {
        'CERTIFICATIONS': [],
        'ORIENTATIONS': [],
    };

    filteredAndSortedCertificates.forEach(cert => {
        if (cert.type === 'Certification') {
            groups['CERTIFICATIONS'].push(cert);
        } else {
            groups['ORIENTATIONS'].push(cert);
        }
    });
    
    return groups;
  }, [filteredAndSortedCertificates, searchQuery, sortBy]);

  return (
    <div className="flex flex-col min-h-screen">
      <Header 
        searchQuery={searchInput}
        setSearchQuery={setSearchInput}
        sortBy={sortBy}
        setSortBy={setSortBy}
        onAddCertificate={() => setAddDialogOpen(true)}
      />
      <main className="flex-1 px-4 py-8">
        <div className="max-w-4xl auto mx-auto" ref={listRef}>
          {!isLoading && !searchQuery && <ExpiringCertificates certificates={certificates} />}

          <div className="space-y-8">
            {isLoading && certificates.length === 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    <CertificateCardSkeleton />
                    <CertificateCardSkeleton />
                    <CertificateCardSkeleton />
                </div>
            ) : filteredAndSortedCertificates.length > 0 ? (
                Object.entries(certificateGroups).map(([groupName, groupCerts]) => (
                    groupCerts.length > 0 && (
                        <section key={groupName}>
                            {groupName.trim() && (
                                <div className="flex items-center gap-4 mb-4">
                                    <h2 className="text-xs font-bold uppercase tracking-widest text-slate-500 shrink-0">
                                        {groupName}
                                    </h2>
                                    <div className="flex-grow border-t border-white/10"></div>
                                </div>
                            )}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                <AnimatePresence initial={false}>
                                    {groupCerts.map((cert) => (
                                    <motion.div
                                        key={cert.id}
                                        layout
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, scale: 0.9 }}
                                        transition={{ duration: 0.3 }}
                                    >
                                        <Link 
                                          href={`/certificate/${cert.id}`} 
                                          className="block group"
                                          onClick={() => {
                                            // Ensure position is captured exactly at the moment of navigation
                                            sessionStorage.setItem('dashboard-scroll-pos', window.scrollY.toString());
                                          }}
                                        >
                                            <CertificateCard certificate={cert} />
                                        </Link>
                                    </motion.div>
                                    ))}
                                </AnimatePresence>
                            </div>
                        </section>
                    )
                ))
            ) : !isLoading && (
                <div className="text-center py-20 px-6 bg-card/40 rounded-2xl shadow-sm border border-white/5 backdrop-blur-sm">
                    {searchQuery ? (
                        <>
                            <SearchX className="mx-auto h-12 w-12 text-slate-500" />
                            <h3 className="mt-4 text-xl font-medium">No matches found for &quot;{searchQuery}&quot;</h3>
                            <Button variant="outline" className="mt-6" onClick={() => setSearchInput('')}>Clear Search</Button>
                        </>
                    ) : (
                        <>
                            <h3 className="text-xl font-medium">Your Book is Empty</h3>
                            <p className="text-muted-foreground mt-2">Tap the '+' button to add your first certificate.</p>
                        </>
                    )}
                </div>
            )}
          </div>
        </div>
      </main>
      <AddCertificateDialog
        open={isAddDialogOpen}
        onOpenChange={(isOpen) => {
            if (!isOpen) setSharedImage(null);
            setAddDialogOpen(isOpen);
        }}
        onCertificateAdded={onCertificateAdded}
        initialImage={sharedImage}
      />
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-screen bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}>
      <HomePageContent />
    </Suspense>
  );
}
