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
import { Plus, Search, ArrowUpDown, Clock, ArrowDownAZ, Bell, Download, Upload } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { exportBackup, importBackup } from '@/lib/db';

interface HeaderProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  sortBy: 'default' | 'title' | 'expiryDate';
  setSortBy: (value: 'default' | 'title' | 'expiryDate') => void;
  onAddTicket: () => void;
}

export default function Header({ searchQuery, setSearchQuery, sortBy, setSortBy, onAddTicket }: HeaderProps) {
  const { toast } = useToast();
  const [isAboutDialogOpen, setIsAboutDialogOpen] = useState(false);
  const [isSearchPopoverOpen, setIsSearchPopoverOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSearchSubmit = useCallback((e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSearchPopoverOpen(false);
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
        a.download = `ticket-book-backup-${date}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast({ title: 'Backup Saved' });
    } catch (e) {
        toast({ variant: 'destructive', title: 'Backup Failed' });
    } finally {
        setIsExporting(false);
    }
  };

  const handleImportClick = () => fileInputRef.current?.click();

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setIsImporting(true);
    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const content = e.target?.result as string;
            const result = await importBackup(content);
            toast({ title: 'Restore Complete', description: `Recovered ${result.imported} tickets.` });
            window.location.reload();
        } catch (error) {
            toast({ variant: 'destructive', title: 'Restore Failed' });
        } finally {
            setIsImporting(false);
        }
    };
    reader.readAsText(file);
  };

  const SortIcon = () => {
    switch (sortBy) {
        case 'title': return <ArrowDownAZ className="h-7 w-7" strokeWidth={2.5} />;
        case 'expiryDate': return <Clock className="h-7 w-7" strokeWidth={2.5} />;
        default: return <ArrowUpDown className="h-7 w-7" strokeWidth={2.5} />;
    }
  };

  return (
    <header className={cn(
        "bg-card/70 backdrop-blur-xl sticky top-0 z-50 pt-[env(safe-area-inset-top)] border-b shadow-sm dark:border-white/10",
    )}>
      <div className="flex items-center justify-between h-20">
        <Dialog open={isAboutDialogOpen} onOpenChange={setIsAboutDialogOpen}>
            <DialogTrigger asChild>
                <button className="flex items-center pl-5 rounded-md" aria-label="About My Ticket Book">
                    <Logo className="h-11 md:h-12" />
                </button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader><DialogTitle>My Ticket Book</DialogTitle></DialogHeader>
              <div className="space-y-4 py-4">
                <p className="text-sm text-muted-foreground">Store, search, and present your job site tickets and certifications offline.</p>
                <div className="pt-4 border-t space-y-3">
                    <h4 className="text-sm font-bold uppercase tracking-widest text-slate-400">Data Backup</h4>
                    <div className="grid grid-cols-2 gap-3">
                        <Button variant="outline" size="sm" onClick={handleExport} disabled={isExporting}>
                            {isExporting ? 'Exporting...' : <><Download className="mr-2 h-4 w-4" /> Backup</>}
                        </Button>
                        <Button variant="outline" size="sm" onClick={handleImportClick} disabled={isImporting}>
                            {isImporting ? 'Restoring...' : <><Upload className="mr-2 h-4 w-4" /> Restore</>}
                        </Button>
                    </div>
                    <input type="file" ref={fileInputRef} onChange={handleFileChange} accept=".json" className="hidden" />
                </div>
              </div>
            </DialogContent>
        </Dialog>
        
        <div className="flex items-center self-stretch shrink-0">
          <Popover open={isSearchPopoverOpen} onOpenChange={setIsSearchPopoverOpen}>
              <PopoverTrigger asChild>
                  <Button variant="ghost" className="h-full w-[70px] rounded-none"><Search className="h-7 w-7" strokeWidth={2.5} /></Button>
              </PopoverTrigger>
              <PopoverContent className="w-80" align="end">
                  <form onSubmit={handleSearchSubmit}>
                      <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                          <Input placeholder="Search site or ticket..." className="pl-10 h-10" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} autoFocus />
                      </div>
                  </form>
              </PopoverContent>
          </Popover>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-full w-[70px] rounded-none border-l"><SortIcon /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuRadioGroup value={sortBy} onValueChange={(value) => setSortBy(value as 'default' | 'title' | 'expiryDate')}>
                <DropdownMenuRadioItem value="default">Site Groups</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="title">Ticket Name (A-Z)</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="expiryDate">Expiry Date</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button variant="ghost" className="h-full w-[70px] rounded-none border-l" onClick={onAddTicket} aria-label="Add Ticket">
            <Plus className="h-7 w-7" strokeWidth={2.5} />
          </Button>
        </div>
      </div>
    </header>
  );
}
