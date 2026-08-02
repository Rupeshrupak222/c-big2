/** @type {import('next').NextConfig} */
const nextConfig = {
  // Standalone output required for EC2 PM2 deployment (server.js entrypoint)
  output: 'standalone',
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'via.placeholder.com' },
      { protocol: 'https', hostname: 'drive.google.com' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
      // Supabase Storage — avatars, employee uploads, tech work photos
      { protocol: 'https', hostname: '*.supabase.co' },
      { protocol: 'https', hostname: '*.supabase.in' },
    ],
  },
  async headers() {
    // framer-motion and recharts/d3 use new Function() / eval internally.
    // The Cashfree SDK also requires eval. 'unsafe-eval' is required for these to work.
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://checkout.razorpay.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      "connect-src 'self' https://*.supabase.co https://*.supabase.in wss://*.supabase.co https://api.razorpay.com https://lumberjack.razorpay.com https://ipapi.co https://adyapancrm.in https://api.adyapancrm.in https://api.adyapan.com wss://adyapancrm.in wss://api.adyapancrm.in wss://api.adyapan.com http://localhost:* ws://localhost:*",
      "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com https://api.adyapancrm.in",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
      "upgrade-insecure-requests",
    ].join('; ')

    return [
      {
        source: '/api/:path*',
        headers: [
          { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate, proxy-revalidate' },
          { key: 'Pragma', value: 'no-cache' },
          { key: 'Expires', value: '0' },
        ],
      },
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' },
        ],
      },
    ]
  },
  async rewrites() {
    const backendApiUrl = (
      process.env.BACKEND_API_URL || 'http://127.0.0.1:4000/api'
    ).replace(/\/+$/, '')

    return [
      {
        source: '/api/:path*',
        destination: `${backendApiUrl}/:path*`,
      },
    ]
  },
}

module.exports = nextConfig
