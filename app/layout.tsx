import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Inter, Noto_Sans_Devanagari, Space_Grotesk } from 'next/font/google'
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_OG_IMAGE,
  SITE_TAGLINE,
  SITE_URL,
} from '@/lib/site'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
  display: 'swap',
})

// Devanagari glyphs are not present in Inter or Space Grotesk; this fallback
// keeps Hindi labels and headings readable without replacing the Latin fonts.
const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  weight: 'variable',
  variable: '--font-devanagari',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'InfraPulse — AI-Powered Smart Infrastructure Monitoring',
    template: '%s · InfraPulse',
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    'InfraPulse',
    'road damage reporting',
    'pothole reporting Kanpur',
    'smart city infrastructure',
    'civic complaint tracking',
  ],
  generator: 'v0.app',
  icons: { icon: '/icon.svg' },
  openGraph: {
    title: `InfraPulse — ${SITE_TAGLINE}`,
    description:
      'AI-Powered Smart Infrastructure Monitoring for Kanpur. Detect, verify, report and repair road damage in the open.',
    type: 'website',
    url: '/',
    siteName: SITE_NAME,
    locale: 'en_IN',
    images: [SITE_OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: `InfraPulse — ${SITE_TAGLINE}`,
    description:
      'Report road damage in Kanpur, follow AI-verified complaints and see the city-wide live map.',
    images: [SITE_OG_IMAGE.url],
  },
  robots: {
    index: true,
    follow: true,
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#101b2d',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={`bg-background ${inter.variable} ${spaceGrotesk.variable} ${notoDevanagari.variable}`}
    >
      <body className="antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to main content
        </a>
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
