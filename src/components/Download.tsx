'use client'
import { useState } from 'react'
import { release, under } from '@/lib/release'
import { GetButton } from './GetButton'

export function Download() {
  const [said, setSaid] = useState('Avatar runs on Windows 10 and 11. Open this page there to install it.')
  const share = async () => {
    const url = location.href.split('#')[0]
    try {
      if (navigator.share) return await navigator.share({ title: document.title, url })
      await navigator.clipboard.writeText(url)
      setSaid('Link copied. Open it on your PC to install Avatar.')
    }
    catch (error) {
      // Closing the list of apps again isn't a problem.
      if ((error as Error).name !== 'AbortError') setSaid(`Open this address on your PC: ${url}`)
    }
  }
  return (
    <>
      <section className="download">
        <span className="rest" id="download" />
        <div className="stage">
          <h2 className="made-of-fur">Take us home</h2>
          <div className="get on-windows" data-depth="1.2">
            <GetButton big>{`Download Avatar ${release.version}`}</GetButton>
            <p>For Windows 10 and 11 (64-bit), {release.size}. No account and no administrator needed.</p>
          </div>
          <div className="get elsewhere" data-depth="1.2">
            <button type="button" className="button button-big" onClick={share}><span className="ears" aria-hidden="true"><i /><i /></span><span>Send the link to your PC</span></button>
            <p role="status">{said}</p>
            <p><a href={under(release.file)} download>Download the installer anyway</a> ({release.size})</p>
          </div>
        </div>
      </section>
      <section className="after" aria-label="How to install it">
        <div>
          <h2>Three steps, and they move in</h2>
          <ol>
            <li><strong>Open the installer</strong><span>Avatar-{release.version}.exe is in your downloads.</span></li>
            {release.isUnsigned
              ? <li><strong>Let it run</strong><span>If Windows says that it protected your PC, choose More info and then Run anyway. It says that because the installer isn’t signed yet.</span></li>
              : <li><strong>Let it run</strong><span>It only takes a moment.</span></li>}
            <li><strong>Start Avatar</strong><span>It is on your desktop and in the Start menu. The very first start takes about ten seconds.</span></li>
          </ol>
        </div>
        <footer>
          <details>
            <summary>Check that the file is the right one</summary>
            <p>Its SHA-256 fingerprint is <code>{release.sha256}</code></p>
            <p>To see the one of your file, run this in PowerShell: <code>Get-FileHash .\Avatar-{release.version}.exe</code></p>
          </details>
          <p>To remove Avatar, open Settings, then Apps, then Installed apps.</p>
          <a href="#top">Back to the morning</a>
        </footer>
      </section>
    </>
  )
}
