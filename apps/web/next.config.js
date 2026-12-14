/** @type {import('next').NextConfig} */
const apiOrigin =
  process.env.NXTOPP_API_ORIGIN ||
  (process.env.NODE_ENV === 'production' ? undefined : 'http://localhost:4002');

if (!apiOrigin) {
  throw new Error('NXTOPP_API_ORIGIN must be set when building or running the web app in production.');
}

const nextConfig = {
  // Allow isolated verification builds without colliding with a running dev server.
  distDir: process.env.NXTOPP_WEB_BUILD_DIR || '.next',
  reactStrictMode: true,
  transpilePackages: ['@nxtopp/shared'],
  eslint: {
    ignoreDuringBuilds: true
  },
  typescript: {
    ignoreBuildErrors: false
  },
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${apiOrigin.replace(/\/$/, '')}/api/v1/:path*`
      }
    ];
  }
};

module.exports = nextConfig;

