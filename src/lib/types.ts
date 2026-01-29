export type Certificate = {
  id: string;
  title: string;
  dateAdded: string;
  imageUrl: string;
  imageHint: string;
  extractedText: string;
  category: 'Orientation' | 'Certification';
  expiryDate?: string | null;
};
