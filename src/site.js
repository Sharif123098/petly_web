// Everything about the current release that the page shows. Change it here for a new version.
export const release = {
  /**
   * The full address of the page, with a slash at the end, such as 'https://example.com/'. Chats and social networks
   * only show the picture of the page (og.png) once this is known.
   */
  address: '',

  version: '1.0.0',

  /** Where the installer is. If your host has a limit on file sizes, put a full address here instead. */
  file: 'download/Avatar-1.0.0.exe',
  size: '62.6\u00a0MB',
  sha256: '577256cac2714f02377f32d91bd396454628679dd31ae392b504530ba8135a7a',

  /**
   * True as long as the installed app only opens an empty window. The page then says so wherever it offers the
   * download. Set it to false when the pets have moved in on Windows.
   */
  isPreview: true,

  /** False once the installer is signed. Then nobody needs to be told about the warning of Windows. */
  isUnsigned: true,
}
