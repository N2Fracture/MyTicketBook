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
  DialogTrigger,
} from '@/components/ui/dialog';
import { Plus, Search, ArrowUpDown, Clock, ArrowDownAZ, Download, Upload, Info, ShieldCheck } from 'lucide-react';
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
        a.download = `cert-vault-backup-${date}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast({ title: 'Backup Saved', description: 'Your data is safely exported.' });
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
            toast({ 
                title: 'Restore Complete', 
                description: `Added ${result.imported} new items to your vault.` 
            });
            window.location.reload();
        } catch (error) {
            toast({ variant: 'destructive', title: 'Restore Failed', description: 'Invalid backup file.' });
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
                <button className="flex items-center pl-5 pr-2 rounded-md transition-transform active:scale-95" aria-label="About My Certificate Vault">
                    <Logo className="h-11 md:h-12 w-auto" />
                </button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-primary" />
                    My Certificate Vault <span className="text-xs font-normal text-muted-foreground ml-auto">v1.1.0</span>
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-6 py-4">
                <div className="space-y-4">
                    <p className="text-sm leading-relaxed">
                        Store, search, and present your job site certificates and orientations offline. Designed for field use with instant-on performance.
                    </p>
                    
                    <div className="bg-primary/5 p-4 rounded-xl border border-primary/10 space-y-2">
                        <div className="flex items-center gap-2 text-primary">
                            <ShieldCheck className="h-4 w-4" />
                            <h5 className="text-[11px] font-bold uppercase tracking-wider">Privacy & Costs</h5>
                        </div>
                        <p className="text-xs text-muted-foreground leading-normal">
                            All your data is stored locally in your browser (IndexedDB). This means zero database costs and total privacy. AI analysis uses Gemini 1.5 Flash, which is highly cost-effective.
                        </p>
                    </div>
                </div>
                
                <div className="pt-6 border-t space-y-4">
                    <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400">Data Management</h4>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <Button variant="outline" className="h-12" onClick={handleExport} disabled={isExporting}>
                            {isExporting ? 'Exporting...' : <><Download className="mr-2 h-4 w-4" /> Backup</>}
                        </Button>
                        <Button variant="outline" className="h-12" onClick={handleImportClick} disabled={isImporting}>
                            {isImporting ? 'Restoring...' : <><Upload className="mr-2 h-4 w-4" /> Restore</>}
                        </Button>
                    </div>
                    <p className="text-[11px] text-muted-foreground italic text-center">
                        Backups are additive. Restoring will not delete your current certificates.
                    </p>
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
                          <Input placeholder="Search certificates..." className="pl-10 h-10" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} autoFocus />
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
                <DropdownMenuRadioItem value="default">Groups</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="title">Name (A-Z)</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="expiryDate">Expiry Date</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button variant="ghost" className="h-full w-[70px] rounded-none border-l" onClick={onAddCertificate} aria-label="Add Certificate">
            <Plus className="h-7 w-7" strokeWidth={2.5} />
          </Button>
        </div>
      </div>
    </header>
  );
}
