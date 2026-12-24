// Everything about the current release that the page shows. Change it here for a new version.
export const release = {
  /**
   * The full address of the page, with a slash at the end, such as 'https://example.com/'. Chats and social networks
   * only show the picture of the page (og.png) once this is known.
   */
  address: '',

  version: '1.3.0',

  /** Where the installer is. If your host has a limit on file sizes, put a full address here instead. */
  file: '/download/Avatar-1.3.0.exe',
  size: '88.5\u00a0MB',
  sha256: 'd743437a26361f6c8c1514b49b71e2edf0e94878b1839dec46a610299656b918',

  /** False once the installer is signed. Then nobody needs to be told about the warning of Windows. */
  isUnsigned: true,
}

/** For a page that isn't at the top of its host, see README.md. */
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? ''
export const under = (path: string) => /^https?:/.test(path) ? path : base + path
