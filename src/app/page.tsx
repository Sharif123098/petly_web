import { preload } from 'react-dom'
import { Character } from '@/components/Character'
import { Day } from '@/components/Day'
import { Desktop } from '@/components/Desktop'
import { Download } from '@/components/Download'
import { Experience } from '@/components/Experience'
import { Hero } from '@/components/Hero'
import { Nav } from '@/components/Nav'
import { Opening } from '@/components/Opening'
import { Together } from '@/components/Together'
import { under } from '@/lib/release'
import { PETS } from '@/pets/kinds'

export default function Page() {
  // The pets are on their way before the code that shows them has arrived.
  for (const { kind } of PETS) for (const type of ['json', 'bin', 'webp']) {
    preload(under(`/pets/${kind}.${type}`), { as: 'fetch', crossOrigin: 'anonymous' })
  }
  return (
    <>
      <a className="skip" href="#main">Skip to the content</a>
      <Opening />
      <Experience />
      <Nav />
      <main id="main">
        <Hero />
        <Desktop />
        <Character />
        <Together />
        <Day />
        <Download />
      </main>
    </>
  )
}
