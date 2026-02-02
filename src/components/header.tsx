'use client';

import { useState, useCallback } from 'react';
import { Logo } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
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
import { MoreVertical, Search, ArrowUpDown, Settings, Info, Clock, ArrowDownAZ, Bell } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface HeaderProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  sortBy: 'default' | 'title' | 'expiryDate';
  setSortBy: (value: 'default' | 'title' | 'expiryDate') => void;
}

export default function Header({ searchQuery, setSearchQuery, sortBy, setSortBy }: HeaderProps) {
  const { toast } = useToast();
  const [isAboutDialogOpen, setIsAboutDialogOpen] = useState(false);
  const [isSearchPopoverOpen, setIsSearchPopoverOpen] = useState(false);

  const handleSearchSubmit = useCallback((e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSearchPopoverOpen(false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, []);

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
            registration.showNotification('Vault Test Notification', {
                body: 'If you see this, notifications are working!',
                icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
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
        "bg-card/70 backdrop-blur-xl dark:bg-[#0f172a] dark:bg-gradient-to-b dark:from-white/[.03] dark:to-transparent sticky top-0 z-50 pt-[env(safe-area-inset-top)] [transform:translateZ(0)] border-b dark:border-white/10",
        "shadow-sm dark:shadow-md dark:shadow-black/20"
    )}>
      <div className="flex items-center justify-between h-20">
        <div className="flex items-center gap-3 ml-5">
          <Logo className="h-8 w-8 text-primary" />
          <h1 className="text-2xl font-bold tracking-tight text-foreground dark:bg-gradient-to-b dark:from-zinc-300 dark:to-zinc-400 dark:bg-clip-text dark:text-transparent">
            Vault
          </h1>
        </div>
        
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
                              placeholder="Search certificates..."
                              className="pl-10 h-10"
                              value={searchQuery}
                              onChange={e => setSearchQuery(e.target.value)}
                              aria-label="Search certificates"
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

          <Dialog open={isAboutDialogOpen} onOpenChange={setIsAboutDialogOpen}>
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="h-full w-[70px] rounded-none flex-shrink-0 border-l transition-colors hover:bg-black/5 active:bg-black/10 dark:hover:bg-white/5 dark:active:bg-white/10">
                      <MoreVertical className="h-7 w-7" strokeWidth={2.5} />
                      <span className="sr-only">Open menu</span>
                  </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuItem onSelect={() => {
                    toast({
                      title: 'Settings are being configured for your Vault.',
                    });
                  }}>
                    <Settings className="mr-2" />
                    Settings
                  </DropdownMenuItem>

                  <DialogTrigger asChild>
                    <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                      <Info className="mr-2" />
                      About
                    </DropdownMenuItem>
                  </DialogTrigger>
              </DropdownMenuContent>
            </DropdownMenu>

            <DialogContent>
              <DialogHeader>
                <DialogTitle>About Certificate Vault</DialogTitle>
              </DialogHeader>
              <div className="space-y-3 py-2 text-sm text-muted-foreground">
                <p>
                  <span className="font-semibold text-foreground">App Name:</span> Certificate Vault
                </p>
                <p>
                  <span className="font-semibold text-foreground">Version:</span> v2.2.3 (Notifications Enabled)
                </p>
                <p>
                  <span className="font-semibold text-foreground">Developer Note:</span> Optimized for Pixel 6 - Secure WebP Storage enabled.
                </p>
              </div>
              <DialogFooter className="sm:justify-between gap-2">
                <Button variant="outline" onClick={handleTestNotification}>
                    <Bell className="mr-2" />
                    Test Notification
                </Button>
                <Button onClick={() => setIsAboutDialogOpen(false)}>Dismiss</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </header>
  );
}
