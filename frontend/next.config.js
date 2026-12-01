/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${process.env.BACKEND_API_URL ?? 'http://127.0.0.1:5502'}/api/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
