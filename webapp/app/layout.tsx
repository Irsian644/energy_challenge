import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { MobileShell } from '@/components/MobileShell'

const inter = Inter({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-inter',
})

export const metadata: Metadata = {
  title: 'VoltGuard AI — Energy Theft Intelligence',
  description:
    'AI-powered electricity theft and non-technical loss detection for distribution operators.',
}

export const viewport: Viewport = {
  themeColor: '#0B8B82',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="font-sans antialiased">
        <MobileShell>{children}</MobileShell>
      </body>
    </html>
  )
}
