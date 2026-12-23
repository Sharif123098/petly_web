import type { NextConfig } from 'next'

const config: NextConfig = {
  // `next build` writes plain files to `out`, so any host will do.
  output: 'export',
  /** For a page in a folder of its host, see README.md. */
  basePath: process.env.NEXT_PUBLIC_BASE_PATH ?? '',
  images: { unoptimized: true },
  trailingSlash: true,
  // The pets' brains and the graphics chip are both started by hand, once.
  reactStrictMode: false,
}

export default config
