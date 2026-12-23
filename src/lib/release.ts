// Everything about the current release that the page shows. Change it here for a new version.
export const release = {
  /**
   * The full address of the page, with a slash at the end, such as 'https://example.com/'. Chats and social networks
   * only show the picture of the page (og.png) once this is known.
   */
  address: '',

  version: '1.1.0',

  /** Where the installer is. If your host has a limit on file sizes, put a full address here instead. */
  file: '/download/Avatar-1.1.0.exe',
  size: '85.6\u00a0MB',
  sha256: 'fc447a1152402fcfa0a3f455d680f04e57c464858c7edd22e2072687685a4b74',

  /** False once the installer is signed. Then nobody needs to be told about the warning of Windows. */
  isUnsigned: true,
}

/** For a page that isn't at the top of its host, see README.md. */
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? ''
export const under = (path: string) => /^https?:/.test(path) ? path : base + path
