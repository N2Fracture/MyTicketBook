'use client';

import { Logo } from '@/components/icons';
import { AddCertificateDialog } from '@/components/add-certificate-dialog';
import type { Certificate } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';

interface HeaderProps {
  addCertificate: (newCertificate: Certificate) => void;
}

export default function Header({ addCertificate }: HeaderProps) {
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
          <AddCertificateDialog addCertificate={addCertificate}>
            <Button className="hidden md:flex">
              <Plus className="mr-2" />
              Add Certificate
            </Button>
          </AddCertificateDialog>
        </div>
      </div>
    </header>
  );
}
