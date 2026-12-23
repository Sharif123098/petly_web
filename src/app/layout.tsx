import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/gabarito'
import './globals.css'
import { release, under } from '@/lib/release'

const title = 'Avatar: pets for your PC'
const description = 'A cat, a dog, a rabbit and a guinea pig that live on your Windows desktop. Stroke them, carry them around and watch their day go by.'

export const metadata: Metadata = {
  title, description,
  icons: { icon: under('/icon.svg') },
  ...(release.address && { metadataBase: new URL(release.address) }),
  openGraph: { type: 'website', title, description, ...(release.address && { url: release.address, images: ['og.png'] }) },
  twitter: { card: 'summary_large_image' },
}

export const viewport: Viewport = { themeColor: '#f3b2ab', viewportFit: 'cover' }

const WITHOUT_SCRIPTS = '.opening, .panel, .director, .dial, .hint, .key, .who, .day-list, .try { display: none !important }'
  + ' .hero h1, .hero-foot, .made-of-fur { position: static !important; width: auto !important; height: auto !important; clip-path: none !important }'
  + ' main > section:not(.after) { height: auto !important } .stage { position: relative !important; height: auto !important; min-height: 60svh !important }'

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-sky="day">
      <body>
        {/* Without scripts the world stays away, so its words have to be seen and nothing may cover them. */}
        <noscript><style>{WITHOUT_SCRIPTS}</style></noscript>
        {children}
      </body>
    </html>
  )
}
