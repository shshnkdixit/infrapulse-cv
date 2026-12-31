/** @type {import('next').NextConfig} */
const supabaseOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').origin
  } catch {
    return ''
  }
})()

const connectSources = [
  "'self'",
  'https://*.supabase.co',
  'wss://*.supabase.co',
  supabaseOrigin,
  'https://ai-gateway.vercel.sh',
  'https://*.tile.openstreetmap.org',
  'https://tile.openstreetmap.org',
]
  .filter(Boolean)
  .join(' ')

// Report-only starter policy: tighten and switch to Content-Security-Policy
// once the violation reports are clean.
const cspReportOnly = [
  "default-src 'self'",
  "img-src 'self' data: blob: https:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com",
  `connect-src ${connectSources}`,
  "font-src 'self' data:",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

const PRIMARY_SITE_URL = 'https://infrapulse-cv-eight.vercel.app'
const RETIRED_HOST = 'infrapulse-five.vercel.app'

const nextConfig = {
  images: {
    unoptimized: true,
  },
  // The retired secondary deployment points every path and query string at
  // the primary site. Scoped to its host only, so the primary and previews
  // are unaffected.
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: RETIRED_HOST }],
        destination: `${PRIMARY_SITE_URL}/:path*`,
        statusCode: 301,
      },
    ]
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), geolocation=(self), microphone=(), payment=(), usb=()',
          },
          { key: 'Content-Security-Policy-Report-Only', value: cspReportOnly },
        ],
      },
    ]
  },
}

export default nextConfig
