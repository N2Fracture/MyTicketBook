
/**
 * @fileOverview Core type definitions for the application.
 */

export type Certificate = {
  id: string;
  title: string;
  imageUrl: string;
  rawImageUrl?: string | null; // The original un-straightened capture or full PDF
  imageHint: string;
  extractedText: string;
  type: 'Orientation' | 'Certification';
  expiryDate?: string | null; // Format: YYYY-MM-DD
  pinned?: boolean;
  notes?: string | null;
  pdfUrl?: string | null;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  lastError?: string | null;
};
