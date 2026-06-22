/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    domains: ['images.unsplash.com', 'via.placeholder.com'],
  },
  async rewrites() {
    const backendApiUrl = (process.env.BACKEND_API_URL || 'http://127.0.0.1:4000/api').replace(/\/+$/, '')

    return [
      {
        source: '/api/:path*',
        destination: `${backendApiUrl}/:path*`,
      },
    ]
  },
}

module.exports = nextConfig
