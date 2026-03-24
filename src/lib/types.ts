export type Certificate = {
  id: string;
  title: string;
  imageUrl: string;
  rawImageUrl?: string | null; // The original un-straightened capture
  imageHint: string;
  extractedText: string;
  type: 'Orientation' | 'Certification';
  expiryDate?: string | null;
  pinned?: boolean;
  notifiedSteps: number[];
  notes?: string | null;
  pdfUrl?: string | null;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  lastError?: string | null;
};
