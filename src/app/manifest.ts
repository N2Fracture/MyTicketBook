import { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Certificate Vault',
    short_name: 'Vault',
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
      action: '/',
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
}
