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

/**
 * The page begins without its world: all words one after the other. Only a script that runs brings the world in, and if
 * the rest of the scripts never arrives, the page goes back to that.
 */
const BEGIN = `(function (it) { it.remove('no-world'); setTimeout(function () { if (!window.isAvatarHere) it.add('no-world') }, 20000) })(document.documentElement.classList)`

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-sky="day" className="no-world" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: BEGIN }} />
        {children}
      </body>
    </html>
  )
}
