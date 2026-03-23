import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
  // Next.js 15+ requires explicit origins for workstation development to prevent CSRF blocks
  // We include broad wildcards to handle deep workstation subdomains and specific patterns
  allowedDevOrigins: [
    'localhost:9002',
    '*.cloudworkstations.dev',
    '*.cluster-*.cloudworkstations.dev',
    '*.google.com',
    '*.googleusercontent.com',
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