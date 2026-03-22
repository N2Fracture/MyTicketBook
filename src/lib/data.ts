import type { Ticket } from './types';
import { PlaceHolderImages } from './placeholder-images';

const getPlaceholder = (id: string) => {
    return PlaceHolderImages.find(img => img.id === id) || PlaceHolderImages[0];
}

export const initialTickets: Ticket[] = [
  {
    id: '1',
    title: 'Journeyman Electrician',
    imageUrl: getPlaceholder('cert-1').imageUrl,
    imageHint: getPlaceholder('cert-1').imageHint,
    extractedText: 'Journeyman Red Seal Certification for John Doe.',
    type: 'Certification',
    expiryDate: null,
    pinned: false,
    notifiedSteps: [],
    notes: 'Red Seal #12345678',
  },
  {
    id: '2',
    title: 'Site Access Orientation - Suncor',
    imageUrl: getPlaceholder('cert-4').imageUrl,
    imageHint: getPlaceholder('cert-4').imageHint,
    extractedText: 'Site Orientation for Suncor Energy Base Plant.',
    type: 'Orientation',
    expiryDate: '2025-12-31',
    pinned: true,
    notifiedSteps: [],
    notes: 'Gate access: North Gate.',
  },
  {
    id: '3',
    title: 'Fall Protection Certification',
    imageUrl: getPlaceholder('cert-3').imageUrl,
    imageHint: getPlaceholder('cert-3').imageHint,
    extractedText: 'Working at Heights Level 1.',
    type: 'Certification',
    expiryDate: '2026-06-15',
    pinned: false,
    notifiedSteps: [],
    notes: 'Provider: Safety Training Inc.',
  }
];
