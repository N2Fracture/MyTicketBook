export type Certificate = {
  id: string;
  title: string;
  imageUrl: string;
  imageHint: string;
  extractedText: string;
  category: 'Orientation' | 'Certification';
  expiryDate?: string | null;
  pinned?: boolean;
  lastNotifiedThreshold?: number | null;
};
