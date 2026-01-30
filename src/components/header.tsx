'use client';

import { Logo } from '@/components/icons';
import { AddCertificateDialog } from '@/components/add-certificate-dialog';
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
import { Plus, MoreVertical, Search, ArrowUpDown, Bell } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface HeaderProps {
  addCertificateCallback: () => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  sortBy: 'default' | 'title' | 'expiryDate';
  setSortBy: (value: 'default' | 'title' | 'expiryDate') => void;
}

export default function Header({ addCertificateCallback, searchQuery, setSearchQuery, sortBy, setSortBy }: HeaderProps) {
  const { toast } = useToast();

  const handleTestNotification = () => {
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'TEST_NOTIFICATION' });
      toast({
        title: 'Test Notification Sent',
        description: 'Check your device notifications.',
      });
    } else {
      toast({
        variant: 'destructive',
        title: 'Service Worker not active',
        description: 'Cannot send notification. Try reloading the page.',
      });
    }
  };

  return (
    <header className="bg-card shadow-sm sticky top-0 z-40">
      <div className="container mx-auto px-4">
        <div className="flex justify-between items-center py-4">
          <div className="flex items-center gap-2">
            <Logo className="h-7 w-7 text-primary" />
            <h1 className="text-xl font-bold tracking-tight text-foreground font-headline">
              Certificate Vault
            </h1>
          </div>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon">
                    <MoreVertical />
                    <span className="sr-only">Open menu</span>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
                <AddCertificateDialog onCertificateAdded={addCertificateCallback}>
                    <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                        <Plus className="mr-2" />
                        Add Certificate
                    </DropdownMenuItem>
                </AddCertificateDialog>

                <Popover>
                    <PopoverTrigger asChild>
                        <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                            <Search className="mr-2" />
                            Search
                        </DropdownMenuItem>
                    </PopoverTrigger>
                    <PopoverContent className="w-80" align="end">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                            <Input
                                type="search"
                                placeholder="Search certificates..."
                                className="pl-10 h-10"
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                aria-label="Search certificates"
                                autoFocus
                            />
                        </div>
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

                <DropdownMenuItem onClick={handleTestNotification}>
                    <Bell className="mr-2" />
                    Test Notification
                </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

        </div>
      </div>
    </header>
  );
}
