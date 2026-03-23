'use client';

import { useState, useMemo, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import type { Certificate } from '@/lib/types';
import { getAllCertificates, initializeDb } from '@/lib/db';
import Header from '@/components/header';
import CertificateCard from '@/components/certificate-card';
import { AddCertificateDialog } from '@/components/add-certificate-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';
import Image from 'next/image';
import ExpiringCertificates from '@/components/expiring-certificates';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import Fuse from 'fuse.js';
import { Button } from '@/components/ui/button';
import { SearchX, X } from 'lucide-react';

function CertificateCardSkeleton() {
  return (
    <Card className="overflow-hidden h-full flex flex-col">
      <CardHeader className="p-0">
        <div className="aspect-[3/2] w-full relative">
          <Skeleton className="w-full h-full" />
        </div>
      </CardHeader>
      <CardContent className="p-4 flex-grow flex flex-col justify-between">
        <div>
          <Skeleton className="h-5 w-24 mb-3" />
          <Skeleton className="h-6 w-full" />
        </div>
        <div className="h-5" />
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
  const [zoomedImage, setZoomedImage] = useState<{src: string; hint: string; title: string;} | null>(null);

  const { toast } = useToast();
  const searchParams = useSearchParams();
  const router = useRouter();
  
  // Handle Lightbox History for Android Back Gesture
  useEffect(() => {
    const handlePopState = () => {
      setZoomedImage(null);
    };

    if (zoomedImage) {
      window.addEventListener('popstate', handlePopState);
    }
    
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [zoomedImage]);

  const handleZoomOpen = (image: {src: string; hint: string; title: string;}) => {
    window.history.pushState({ lightbox: true }, '');
    setZoomedImage(image);
  };

  const handleZoomClose = () => {
    if (window.history.state?.lightbox) {
      window.history.back();
    } else {
      setZoomedImage(null);
    }
  };

  useEffect(() => {
      const timer = setTimeout(() => {
          setSearchQuery(searchInput);
      }, 150);
      return () => clearTimeout(timer);
  }, [searchInput]);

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

  const fetchCertificates = useCallback(async () => {
    setIsLoading(true);
    try {
      await initializeDb();
      const fetched = await getAllCertificates();
      setCertificates(fetched);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Could not load your vault.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchCertificates();
  }, [fetchCertificates]);
  
  const onCertificateAdded = () => {
    fetchCertificates();
    setAddDialogOpen(false);
    window.scrollTo(0, 0);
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
        onAddTicket={() => setAddDialogOpen(true)}
      />
      <main className="flex-1 px-4 py-8">
        <div className="max-w-4xl mx-auto">
          {!isLoading && !searchQuery && <ExpiringCertificates certificates={certificates} />}

          <div className="space-y-8">
            {isLoading ? (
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
                                    <h2 className="text-sm font-bold uppercase tracking-widest text-slate-400 shrink-0">
                                        {groupName}
                                    </h2>
                                    <div className="flex-grow border-t border-border"></div>
                                </div>
                            )}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                <AnimatePresence>
                                    {groupCerts.map((cert, index) => (
                                    <motion.div
                                        key={cert.id}
                                        layout
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, scale: 0.9 }}
                                        transition={{ duration: 0.3, delay: index * 0.05 }}
                                    >
                                        <Link href={`/certificate/${cert.id}`} className="block group">
                                            <CertificateCard 
                                                certificate={cert} 
                                                onThumbnailClick={() => handleZoomOpen({src: cert.imageUrl, hint: cert.imageHint, title: cert.title})} 
                                            />
                                        </Link>
                                    </motion.div>
                                    ))}
                                </AnimatePresence>
                            </div>
                        </section>
                    )
                ))
            ) : (
                <div className="text-center py-16 px-6 bg-card rounded-lg shadow-sm border border-white/5">
                    {searchQuery ? (
                        <>
                            <SearchX className="mx-auto h-12 w-12 text-slate-500" />
                            <h3 className="mt-4 text-xl font-medium">No matches found for &quot;{searchQuery}&quot;</h3>
                            <Button variant="outline" className="mt-6" onClick={() => setSearchInput('')}>Clear Search</Button>
                        </>
                    ) : (
                        <>
                            <h3 className="text-xl font-medium">Your Vault is Empty</h3>
                            <p className="text-muted-foreground mt-2">Tap the '+' button to add your first certificate or orientation.</p>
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
        
      {zoomedImage && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[60] flex items-center justify-center p-4" onClick={handleZoomClose}>
            <div className="relative w-full h-full flex items-center justify-center">
                <Image
                    src={zoomedImage.src}
                    alt={zoomedImage.title}
                    data-ai-hint={zoomedImage.hint}
                    width={1920}
                    height={1080}
                    className="object-contain max-w-[90vw] max-h-[90vh] rounded-lg"
                    priority
                />
            </div>
             <Button variant="ghost" size="icon" className="absolute top-4 right-4 bg-black/50 text-white rounded-full h-12 w-12" onClick={handleZoomClose}>
                <X />
                <span className="sr-only">Close</span>
            </Button>
        </div>
      )}
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-screen">Loading...</div>}>
      <HomePageContent />
    </Suspense>
  );
}
