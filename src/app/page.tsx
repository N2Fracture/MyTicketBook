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
import { Plus, X, SearchX } from 'lucide-react';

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
  const [sortBy, setSortBy] = useState<'default' | 'title' | 'expiryDate'>('expiryDate');
  const [isAddDialogOpen, setAddDialogOpen] = useState(false);
  const [sharedImage, setSharedImage] = useState<string | null>(null);
  const [zoomedImage, setZoomedImage] = useState<{src: string; hint: string; title: string;} | null>(null);

  const { toast } = useToast();
  const searchParams = useSearchParams();
  const router = useRouter();
  
  useEffect(() => {
    const scrollPos = sessionStorage.getItem('scrollPos');
    if (scrollPos && !isNaN(Number(scrollPos))) {
        setTimeout(() => {
            window.scrollTo(0, parseInt(scrollPos, 10));
            sessionStorage.removeItem('scrollPos');
        }, 50);
    }
  }, []);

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
            if (!('caches'in window)) return;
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
      const certs = await getAllCertificates();
      setCertificates(certs);
    } catch (error) {
      console.error("Failed to read from IndexedDB", error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Could not load certificates from the database.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    console.log('Certificate Vault v2.0.0 (Onyx Vault) Loaded');
    fetchCertificates();
  }, [fetchCertificates]);
  
  useEffect(() => {
    window.addEventListener('focus', fetchCertificates);
    return () => {
      window.removeEventListener('focus', fetchCertificates);
    };
  }, [fetchCertificates]);

  const onCertificateAdded = () => {
    fetchCertificates();
    setAddDialogOpen(false);
    sessionStorage.removeItem('scrollPos');
    window.scrollTo(0, 0);
  };
    
  const handleZoomOpen = (image: {src: string; hint: string; title: string;}) => {
    if (image) {
      window.history.pushState({ zoomed: true }, '');
    }
    setZoomedImage(image);
  };
  
  const handleManualZoomClose = () => {
    if (window.history.state?.zoomed) {
      window.history.back();
    } else {
      setZoomedImage(null);
    }
  };

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      if (zoomedImage) {
        setZoomedImage(null);
      }
    };

    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [zoomedImage]);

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
        distance: 100,
        ignoreLocation: true,
        useExtendedSearch: true,
        minMatchCharLength: 1,
      });
      results = fuse.search(searchQuery).map(result => result.item);
    }
    
    const stripLeadingArticle = (title: string) => {
        return title.replace(/^(A|An|The)\s+/i, '');
    };

    return results.sort((a, b) => {
      // Pinned items always come first, regardless of sort order.
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      
      // Handle user-selected sorting
      if (sortBy === 'title') {
        return stripLeadingArticle(a.title).localeCompare(stripLeadingArticle(b.title));
      }

      if (sortBy === 'expiryDate') {
        if (a.expiryDate && !b.expiryDate) return -1;
        if (!a.expiryDate && b.expiryDate) return 1;
        if (!a.expiryDate && !b.expiryDate) return stripLeadingArticle(a.title).localeCompare(stripLeadingArticle(b.title));
        return new Date(a.expiryDate!).getTime() - new Date(b.expiryDate!).getTime();
      }
      
      // Default sort logic
      if (searchQuery && sortBy === 'default') {
          return 0; // Preserve Fuse.js relevance for non-pinned items
      }

      // If not searching and sort is default, group by type, then by title
      if (a.type !== b.type) {
        return a.type === 'Certification' ? -1 : 1;
      }
      return stripLeadingArticle(a.title).localeCompare(stripLeadingArticle(b.title));
    });
  }, [certificates, searchQuery, sortBy]);

  const certificateGroups = useMemo(() => {
    if (searchQuery || sortBy !== 'default') {
        return { ' ': filteredAndSortedCertificates };
    }
    
    const groups: { [key: string]: Certificate[] } = {
        'TRADE CERTIFICATIONS': [],
        'SITE ORIENTATIONS': [],
    };

    filteredAndSortedCertificates.forEach(cert => {
        if (cert.type === 'Certification') {
            groups['TRADE CERTIFICATIONS'].push(cert);
        } else {
            groups['SITE ORIENTATIONS'].push(cert);
        }
    });
    
    return groups;
  }, [filteredAndSortedCertificates, searchQuery, sortBy]);
  
  useEffect(() => {
    if(searchQuery) {
        setTimeout(() => {
            document.getElementById('results-top')?.scrollIntoView({ behavior: 'instant', block: 'start' });
        }, 0);
        sessionStorage.removeItem('scrollPos');
    }
  }, [searchQuery]);

  const totalCerts = Object.keys(certificateGroups).reduce((acc, key) => acc + certificateGroups[key].length, 0);

  return (
    <div className="flex flex-col min-h-screen">
      <Header 
        searchQuery={searchInput}
        setSearchQuery={setSearchInput}
        sortBy={sortBy}
        setSortBy={setSortBy}
      />
      <main className="flex-1 px-4 py-8">
        <div id="results-top" className="max-w-4xl mx-auto">
          {!isLoading && !searchQuery && <ExpiringCertificates certificates={certificates} />}

          <div className="align-self-start space-y-8">
            {isLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
                    <CertificateCardSkeleton />
                    <CertificateCardSkeleton />
                    <CertificateCardSkeleton />
                </div>
            ) : totalCerts > 0 ? (
                Object.entries(certificateGroups).map(([groupName, certs]) => (
                    certs.length > 0 && (
                        <section key={groupName}>
                            {groupName.trim() && (
                                <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground mb-4 px-1">
                                    {groupName}
                                </h2>
                            )}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                <AnimatePresence>
                                    {certs.map((cert, index) => (
                                    <motion.div
                                        key={cert.id}
                                        layout
                                        initial={{ opacity: 0, y: 20, scale: 0.95 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={{ opacity: 0, y: -20, scale: 0.95 }}
                                        transition={{ duration: 0.3, delay: index * 0.05 }}
                                        className="w-full h-full"
                                    >
                                        <Link 
                                            href={`/certificate/${encodeURIComponent(cert.id)}`} 
                                            className="h-full block group transition-all duration-150 active:scale-[0.98] active:shadow-2xl"
                                            onClick={() => sessionStorage.setItem('scrollPos', window.scrollY.toString())}
                                        >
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
                <div className="text-center py-16 px-6 bg-card rounded-lg shadow-sm">
                    {searchQuery ? (
                        <>
                            <SearchX className="mx-auto h-12 w-12 text-muted-foreground dark:text-slate-400" />
                            <h3 className="mt-4 text-xl font-medium text-foreground">No matches found for &quot;{searchQuery}&quot;</h3>
                            <p className="text-muted-foreground mt-2">Try a different search term or clear the search.</p>
                            <Button 
                                variant="outline" 
                                className="mt-6" 
                                onClick={() => { setSearchInput(''); if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); }}
                            >
                                Clear Search
                            </Button>
                        </>
                    ) : (
                        <>
                            <h3 className="text-xl font-medium text-foreground">No Certificates Found</h3>
                            <p className="text-muted-foreground mt-2">
                                Click the floating '+' button to add your first certificate.
                            </p>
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
            if (!isOpen) {
                setSharedImage(null);
            }
            setAddDialogOpen(isOpen);
        }}
        onCertificateAdded={onCertificateAdded}
        initialImage={sharedImage}
      />
       <Button
        onClick={() => setAddDialogOpen(true)}
        className="fixed bottom-6 right-6 h-16 w-16 rounded-full bg-primary shadow-lg text-primary-foreground transition-transform hover:scale-110 active:scale-95 z-40"
        aria-label="Add Certificate"
      >
        <Plus className="h-8 w-8" />
      </Button>
        
      {zoomedImage && (
        <div
            className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[60] flex items-center justify-center p-4 cursor-zoom-out"
            onClick={handleManualZoomClose}
        >
            <div className="relative w-full h-full flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
                <Image
                    src={zoomedImage.src}
                    alt={`Zoomed view of ${zoomedImage.title}`}
                    data-ai-hint={zoomedImage.hint}
                    width={1920}
                    height={1080}
                    className="object-contain max-w-[90vw] max-h-[90vh] rounded-lg shadow-2xl"
                    priority
                />
            </div>
             <Button 
                variant="ghost" 
                size="icon" 
                className="absolute top-4 right-4 bg-black/50 hover:bg-black/70 text-white hover:text-white rounded-full h-12 w-12 cursor-pointer"
                onClick={handleManualZoomClose}
            >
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
    <Suspense fallback={<div>Loading...</div>}>
      <HomePageContent />
    </Suspense>
  );
}
