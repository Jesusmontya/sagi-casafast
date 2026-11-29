import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  experimental: { serverActions: { bodySizeLimit: '12mb' } },
  serverExternalPackages: ['@prisma/client', 'bcryptjs'],
  poweredByHeader: false,
};

export default nextConfig;
