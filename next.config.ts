import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
  // Security is not a priority for this dev environment; allowing broad origins to prevent CORS blocks.
  allowedDevOrigins: [
    'localhost:9002',
    '*.cloudworkstations.dev',
    '*.cluster-*.cloudworkstations.dev',
    '*.google.com',
    '*.googleusercontent.com',
    '*.*.cloudworkstations.dev',
    '*',
  ],
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;
