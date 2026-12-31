import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Inter, Space_Grotesk } from 'next/font/google'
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

export const metadata: Metadata = {
  title: {
    default: 'InfraPulse — AI-Powered Smart Infrastructure Monitoring',
    template: '%s · InfraPulse',
  },
  description:
    'InfraPulse lets citizens of Kanpur report potholes and road damage, tracks every complaint from verification to repair, and keeps the whole process publicly accountable.',
  applicationName: 'InfraPulse',
  keywords: [
    'InfraPulse',
    'road damage reporting',
    'pothole reporting Kanpur',
    'smart city infrastructure',
    'civic complaint tracking',
  ],
  generator: 'v0.app',
  openGraph: {
    title: 'InfraPulse — Every Road Matters. Every Report Counts.',
    description:
      'AI-Powered Smart Infrastructure Monitoring for Kanpur. Detect, verify, report and repair road damage in the open.',
    type: 'website',
    siteName: 'InfraPulse',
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
    <html lang="en" className={`bg-background ${inter.variable} ${spaceGrotesk.variable}`}>
      <body className="antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
