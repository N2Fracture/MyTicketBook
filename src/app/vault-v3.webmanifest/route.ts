import { MetadataRoute } from 'next';

export function GET(): Response {
  const manifest: MetadataRoute.Manifest = {
    name: 'The Cert Locker',
    short_name: 'Cert Locker',
    description: 'Your secure and simple certificate locker.',
    start_url: '/',
    display: 'standalone',
    background_color: '#2C3340',
    theme_color: '#2C3340',
    icons: [
      {
        src: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any maskable',
      },
      {
        src: 'https://placehold.co/512x512/0a192f/ffffff?text=V',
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
            accept: ['image/*'],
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
