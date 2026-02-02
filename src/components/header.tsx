'use client';

import { useState } from 'react';
import { Logo } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Plus, MoreVertical, Search, ArrowUpDown, Settings, Info } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface HeaderProps {
  onAddClick: () => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  sortBy: 'default' | 'title' | 'expiryDate';
  setSortBy: (value: 'default' | 'title' | 'expiryDate') => void;
}

export default function Header({ onAddClick, searchQuery, setSearchQuery, sortBy, setSortBy }: HeaderProps) {
  const { toast } = useToast();
  const [isAboutDialogOpen, setIsAboutDialogOpen] = useState(false);
  const [isSearchPopoverOpen, setIsSearchPopoverOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSearchPopoverOpen(false);
    setIsMenuOpen(false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  return (
    <header className="bg-card shadow-sm sticky top-0 z-40 pt-[env(safe-area-inset-top)]">
      <div className="container mx-auto px-4">
        <div className="flex justify-between items-center py-4">
          <div className="flex items-center gap-2">
            <Logo className="h-7 w-7 text-primary" />
            <h1 className="text-xl font-bold tracking-tight text-foreground font-headline">
              Certificate Vault
            </h1>
          </div>
          
          <Dialog open={isAboutDialogOpen} onOpenChange={setIsAboutDialogOpen}>
            <DropdownMenu modal={false} open={isMenuOpen} onOpenChange={setIsMenuOpen}>
              <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon">
                      <MoreVertical />
                      <span className="sr-only">Open menu</span>
                  </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuItem onSelect={(e) => { e.preventDefault(); onAddClick(); }}>
                      <Plus className="mr-2" />
                      Add Certificate
                  </DropdownMenuItem>

                  <Popover open={isSearchPopoverOpen} onOpenChange={setIsSearchPopoverOpen}>
                      <PopoverTrigger asChild>
                          <DropdownMenuItem onSelect={(e) => {
                            e.preventDefault();
                            setIsSearchPopoverOpen(true);
                          }}>
                              <Search className="mr-2" />
                              Search
                          </DropdownMenuItem>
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

                  <DropdownMenuSub>
                      <DropdownMenuSubTrigger>
                          <ArrowUpDown className="mr-2" />
                          <span>Sort by</span>
                      </DropdownMenuSubTrigger>
                      <DropdownMenuPortal>
                          <DropdownMenuSubContent>
                              <DropdownMenuRadioGroup value={sortBy} onValueChange={(value) => setSortBy(value as 'default' | 'title' | 'expiryDate')}>
                                  <DropdownMenuRadioItem value="default">Default</DropdownMenuRadioItem>
                                  <DropdownMenuRadioItem value="title">Name (A-Z)</DropdownMenuRadioItem>
                                  <DropdownMenuRadioItem value="expiryDate">Expiry Date (Soonest)</DropdownMenuRadioItem>
                              </DropdownMenuRadioGroup>
                          </DropdownMenuSubContent>
                      </DropdownMenuPortal>
                  </DropdownMenuSub>

                  <DropdownMenuSeparator />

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
                  <span className="font-semibold text-foreground">Version:</span> v1.5.1 (Search Sensitivity)
                </p>
                <p>
                  <span className="font-semibold text-foreground">Developer Note:</span> Optimized for Pixel 6 - Secure WebP Storage enabled.
                </p>
              </div>
              <DialogFooter>
                <Button onClick={() => setIsAboutDialogOpen(false)}>Dismiss</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

        </div>
      </div>
    </header>
  );
}
