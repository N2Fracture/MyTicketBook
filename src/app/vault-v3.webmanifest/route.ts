import { MetadataRoute } from 'next';

export function GET(): Response {
  const manifest: MetadataRoute.Manifest = {
    name: 'Certificate Vault',
    short_name: 'Vault V3',
    description: 'Your secure and simple certificate manager.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f0f4f8',
    theme_color: '#0a192f',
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
