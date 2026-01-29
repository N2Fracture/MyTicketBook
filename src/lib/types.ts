export type Certificate = {
  id: string;
  title: string;
  dateAdded: string;
  imageUrl: string;
  imageHint: string;
  extractedText: string;
  summary: string;
  expiryDate?: string | null;
};
