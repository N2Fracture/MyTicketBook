'use client';

import { useState, useCallback, useRef } from 'react';
import { Logo } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from '@/components/ui/dropdown-menu';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Plus, Search, ArrowUpDown, Clock, ArrowDownAZ, Bell, Download, Upload, ShieldCheck } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { exportBackup, importBackup } from '@/lib/db';

interface HeaderProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  sortBy: 'default' | 'title' | 'expiryDate';
  setSortBy: (value: 'default' | 'title' | 'expiryDate') => void;
  onAddCertificate: () => void;
}

export default function Header({ searchQuery, setSearchQuery, sortBy, setSortBy, onAddCertificate }: HeaderProps) {
  const { toast } = useToast();
  const [isAboutDialogOpen, setIsAboutDialogOpen] = useState(false);
  const [isSearchPopoverOpen, setIsSearchPopoverOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSearchSubmit = useCallback((e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSearchPopoverOpen(false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, []);

  const handleExport = async () => {
    setIsExporting(true);
    try {
        const json = await exportBackup();
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const date = new Date().toISOString().split('T')[0];
        a.href = url;
        a.download = `my-ticket-book-backup-${date}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        toast({
            title: 'Backup Successful',
            description: 'Your ticket book has been exported to your downloads.',
        });
    } catch (e) {
        toast({
            variant: 'destructive',
            title: 'Export Failed',
            description: 'Could not create a backup file.',
        });
    } finally {
        setIsExporting(false);
    }
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const content = e.target?.result as string;
            const result = await importBackup(content);
            toast({
                title: 'Import Successful',
                description: `Recovered ${result.imported} tickets.`,
            });
            // Reload the page to refresh the list from IDB
            window.location.reload();
        } catch (error) {
            toast({
                variant: 'destructive',
                title: 'Import Failed',
                description: 'The backup file is invalid or corrupted.',
            });
        } finally {
            setIsImporting(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };
    reader.readAsText(file);
  };

  const handleTestNotification = () => {
    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
        toast({
            variant: 'destructive',
            title: 'Error',
            description: 'This browser does not support notifications.',
        });
        return;
    }

    if (Notification.permission === 'granted') {
        navigator.serviceWorker.ready.then(registration => {
            registration.showNotification('My Ticket Book', {
                body: 'Test notification: Your offline alerts are working!',
                icon: 'https://placehold.co/192x192/172554/FBBF24?text=TB',
                vibrate: [200, 100, 200],
                tag: 'test-notification'
            });
        });
        toast({
            title: 'Notification Sent!',
            description: 'Check your device notifications.',
        });
    } else if (Notification.permission === 'denied') {
        toast({
            variant: 'destructive',
            title: 'Notification Permission Denied',
            description: 'Please enable notifications in your browser/system settings.',
        });
    } else {
        Notification.requestPermission().then(permission => {
            if (permission === 'granted') {
                handleTestNotification(); // Retry
            } else {
                toast({
                    variant: 'destructive',
                    title: 'Permission Not Granted',
                    description: 'You need to allow notifications to receive alerts.',
                });
            }
        });
    }
  };

  const SortIcon = () => {
    const iconProps = {
        className: "h-7 w-7",
        strokeWidth: 2.5
    };
    switch (sortBy) {
        case 'title':
            return <ArrowDownAZ {...iconProps} />;
        case 'expiryDate':
            return <Clock {...iconProps} />;
        default:
            return <ArrowUpDown {...iconProps} />;
    }
  };

  return (
    <header className={cn(
        "bg-card/70 backdrop-blur-xl dark:bg-gradient-to-b dark:from-white/[.03] dark:to-transparent sticky top-0 z-50 pt-[env(safe-area-inset-top)] [transform:translateZ(0)] border-b dark:border-white/10",
        "shadow-sm dark:shadow-md dark:shadow-black/20"
    )}>
      <div className="flex items-center justify-between h-20">
        <Dialog open={isAboutDialogOpen} onOpenChange={setIsAboutDialogOpen}>
            <DialogTrigger asChild>
                <button className="flex items-center pl-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md" aria-label="About My Ticket Book">
                    <Logo className="h-11 md:h-12" />
                </button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>About My Ticket Book</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2 text-sm text-muted-foreground">
                    <p><span className="font-semibold text-foreground">Version:</span> v3.0.0 (True Offline PWA)</p>
                    <p><span className="font-semibold text-foreground">Security:</span> All data is stored locally on this device.</p>
                </div>
                
                <div className="pt-4 border-t space-y-3">
                    <h4 className="text-sm font-bold uppercase tracking-widest text-slate-400">Data Management</h4>
                    <p className="text-xs text-muted-foreground">Backup your data to a file to move it between devices.</p>
                    <div className="grid grid-cols-2 gap-3">
                        <Button variant="outline" size="sm" onClick={handleExport} disabled={isExporting}>
                            {isExporting ? 'Exporting...' : <><Download className="mr-2 h-4 w-4" /> Backup</>}
                        </Button>
                        <Button variant="outline" size="sm" onClick={handleImportClick} disabled={isImporting}>
                            {isImporting ? 'Restoring...' : <><Upload className="mr-2 h-4 w-4" /> Restore</>}
                        </Button>
                    </div>
                    <input 
                        type="file" 
                        ref={fileInputRef} 
                        onChange={handleFileChange} 
                        accept=".json" 
                        className="hidden" 
                    />
                </div>
              </div>
              <DialogFooter className="sm:justify-between gap-2 border-t pt-4">
                <Button variant="ghost" size="sm" onClick={handleTestNotification}>
                    <Bell className="mr-2 h-4 w-4" />
                    Test Alerts
                </Button>
                <Button onClick={() => setIsAboutDialogOpen(false)}>Close</Button>
              </DialogFooter>
            </DialogContent>
        </Dialog>
        
        <div className="flex items-center self-stretch shrink-0">
          <Popover open={isSearchPopoverOpen} onOpenChange={setIsSearchPopoverOpen}>
              <PopoverTrigger asChild>
                  <Button variant="ghost" className="h-full w-[70px] rounded-none flex-shrink-0 transition-colors hover:bg-black/5 active:bg-black/10 dark:hover:bg-white/5 dark:active:bg-white/10">
                      <Search className="h-7 w-7" strokeWidth={2.5} />
                      <span className="sr-only">Search</span>
                  </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80" align="end" onOpenAutoFocus={(e) => e.preventDefault()}>
                  <form onSubmit={handleSearchSubmit}>
                      <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                          <Input
                              type="search"
                              inputMode="search"
                              enterKeyHint="search"
                              placeholder="Search tickets..."
                              className="pl-10 h-10"
                              value={searchQuery}
                              onChange={e => setSearchQuery(e.target.value)}
                              aria-label="Search tickets"
                              autoFocus
                          />
                      </div>
                  </form>
              </PopoverContent>
          </Popover>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-full w-[70px] rounded-none flex-shrink-0 border-l transition-colors hover:bg-black/5 active:bg-black/10 dark:hover:bg-white/5 dark:active:bg-white/10">
                <SortIcon />
                <span className="sr-only">Sort by</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuRadioGroup value={sortBy} onValueChange={(value) => setSortBy(value as 'default' | 'title' | 'expiryDate')}>
                <DropdownMenuRadioItem value="default">Default</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="title">Name (A-Z)</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="expiryDate">Expiry Date (Soonest)</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button 
            variant="ghost" 
            className="h-full w-[70px] rounded-none flex-shrink-0 border-l transition-colors hover:bg-black/5 active:bg-black/10 dark:hover:bg-white/5 dark:active:bg-white/10"
            onClick={onAddCertificate}
            aria-label="Add Ticket"
          >
            <Plus className="h-7 w-7" strokeWidth={2.5} />
            <span className="sr-only">Add Ticket</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
