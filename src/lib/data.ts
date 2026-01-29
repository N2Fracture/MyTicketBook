import type { Certificate } from './types';
import { PlaceHolderImages } from './placeholder-images';

const getPlaceholder = (id: string) => {
    return PlaceHolderImages.find(img => img.id === id) || PlaceHolderImages[0];
}

export const initialCertificates: Certificate[] = [
  {
    id: '1',
    title: 'Computer Science Degree',
    dateAdded: '2023-10-26',
    imageUrl: getPlaceholder('cert-1').imageUrl,
    imageHint: getPlaceholder('cert-1').imageHint,
    extractedText: 'This certificate confirms that John Doe has successfully completed the Bachelor of Science program in Computer Science at the University of Technology, graduating with honors on May 15, 2023. The program covered a comprehensive curriculum including data structures, algorithms, software engineering, and artificial intelligence.',
    summary: 'Bachelor of Science in Computer Science from the University of Technology, awarded to John Doe on May 15, 2023.',
    expiryDate: null,
  },
  {
    id: '2',
    title: 'Project Management Professional',
    dateAdded: '2023-09-15',
    imageUrl: getPlaceholder('cert-2').imageUrl,
    imageHint: getPlaceholder('cert-2').imageHint,
    extractedText: 'The Project Management Institute hereby grants to Jane Smith the designation of Project Management Professional (PMP)®. This certification is awarded for demonstrating knowledge and competence in project management principles and practices. Certification valid until September 14, 2026.',
    summary: 'Jane Smith awarded the Project Management Professional (PMP)® designation by the Project Management Institute, valid until September 2026.',
    expiryDate: '2026-09-14',
  },
  {
    id: '3',
    title: 'Web Development Bootcamp',
    dateAdded: '2024-01-20',
    imageUrl: getPlaceholder('cert-3').imageUrl,
    imageHint: getPlaceholder('cert-3').imageHint,
    extractedText: 'Certificate of Completion awarded to Alex Ray for successfully finishing the Full-Stack Web Development Bootcamp. The 12-week intensive course covered HTML, CSS, JavaScript, React, Node.js, and database management. Completed on January 20, 2024.',
    summary: 'Alex Ray completed a 12-week Full-Stack Web Development Bootcamp on January 20, 2024.',
    expiryDate: '2025-01-20',
  },
   {
    id: '4',
    title: 'Software Engineering Award',
    dateAdded: '2022-12-01',
    imageUrl: getPlaceholder('cert-4').imageUrl,
    imageHint: getPlaceholder('cert-4').imageHint,
    extractedText: 'This Award of Excellence is presented to Emily White for outstanding contributions to the field of software engineering during the annual Tech Innovators Conference 2022. Her work on scalable distributed systems has been recognized as groundbreaking by the judging committee.',
    summary: 'Emily White received an Award of Excellence for her work on scalable distributed systems at the Tech Innovators Conference 2022.',
    expiryDate: '2023-12-01',
  },
  {
    id: '5',
    title: 'Spanish C1 Proficiency',
    dateAdded: '2023-06-10',
    imageUrl: getPlaceholder('cert-5').imageUrl,
    imageHint: getPlaceholder('cert-5').imageHint,
    extractedText: 'This certifies that Michael Brown has achieved a C1 level of proficiency in the Spanish language, according to the Common European Framework of Reference for Languages (CEFR). Assessment conducted by the Cervantes Institute on June 1, 2023.',
    summary: 'Michael Brown achieved C1 proficiency in Spanish as certified by the Cervantes Institute on June 1, 2023.',
    expiryDate: '2024-06-01',
  },
];
