/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@moda/ui', '@moda/shared-types', '@moda/validators'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.moda.app',
      },
    ],
  },
  experimental: {
    serverActions: { allowedOrigins: ['*.moda.app', 'localhost:3000'] },
  },
};

module.exports = nextConfig;
