export type Ticket = {
  id: string;
  title: string;
  imageUrl: string;
  imageHint: string;
  extractedText: string;
  type: 'Orientation' | 'Certification';
  expiryDate?: string | null;
  pinned?: boolean;
  notifiedSteps: number[];
  notes?: string | null;
  pdfUrl?: string | null;
};

export type Certificate = Ticket;
