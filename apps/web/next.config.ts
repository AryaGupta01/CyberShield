import type { NextConfig } from 'next';

const backendApiOrigin = process.env.BACKEND_API_ORIGIN?.replace(/\/+$/, '');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  transpilePackages: [
    '@cybershield/api-client',
    '@cybershield/design-tokens',
    '@cybershield/permissions',
    '@cybershield/ui',
    '@cybershield/validation',
  ],
  poweredByHeader: false,
  async rewrites() {
    if (!backendApiOrigin) {
      return [];
    }
    return [
      {
        source: '/api/v1/:path*',
        destination: `${backendApiOrigin}/api/v1/:path*`,
      },
      {
        source: '/health/:path*',
        destination: `${backendApiOrigin}/health/:path*`,
      },
    ];
  },
};

export default nextConfig;

