import { MetadataRoute } from 'next';

export function GET(): Response {
  const manifest: MetadataRoute.Manifest = {
    name: 'My Ticket Book',
    short_name: 'Ticket Book',
    description: 'A professional offline digital book for job site certificates and orientations.',
    start_url: '/',
    display: 'standalone',
    background_color: '#E3F2FD',
    theme_color: '#2979FF',
    icons: [
      {
        src: 'https://placehold.co/192x192/2979FF/FFFFFF?text=TB',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any maskable',
      },
      {
        src: 'https://placehold.co/512x512/2979FF/FFFFFF?text=TB',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
    share_target: {
      action: '/add-certificate',
      method: 'POST',
      enctype: 'multipart/form-data',
      params: {
        files: [
          {
            name: 'file',
            accept: ['image/*', 'application/pdf'],
          },
        ],
      },
    },
  };
  return new Response(JSON.stringify(manifest), {
    headers: {
        'Content-Type': 'application/manifest+json',
    },
  });
}