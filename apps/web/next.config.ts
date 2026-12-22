import type { NextConfig } from 'next';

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
};

export default nextConfig;

