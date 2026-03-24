import { MetadataRoute } from 'next';

export function GET(): Response {
  const manifest: MetadataRoute.Manifest = {
    name: 'My Ticket Book',
    short_name: 'Ticket Book',
    description: 'A professional offline digital book for job site certificates and orientations.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0a101f',
    theme_color: '#065F46',
    icons: [
      {
        src: 'https://placehold.co/192x192/065F46/FFFFFF?text=TB',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any maskable',
      },
      {
        src: 'https://placehold.co/512x512/065F46/FFFFFF?text=TB',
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
