# Avatar website

The page from which people download Avatar for Windows. It is one 3D world: scrolling goes through a day in the life of
the four pets, from one morning to the next. The pets are the real ones. Their behaviour is the app's own Kotlin code
compiled to JavaScript, and their models are the app's own, made smaller.

Made with Next.js, React Three Fiber (three.js), GSAP and Lenis.

## Run it

```powershell
npm install
npm run dev
```

`npm run build` writes the finished page to `out`, and `npm run preview` shows that build on http://localhost:4173.

Three things help when you look at the page:

- `?quality=0`, `1`, `2` or `3` at the end of the address fixes how detailed the world is. Otherwise the page chooses by
  the graphics chip, and changes it if the chip has too much to do.
- Turn off animations in the settings of Windows to see the page for people who want less motion.
- Without 3D graphics or without JavaScript, the words and the download are still there.

## How it stays smooth and quiet

- **It only draws as often as it has to** (`src/world/Heart.tsx`): at full speed while somebody scrolls or holds a pet,
  less often at rest, seldom when nobody has moved for a while, and not at all in a hidden tab or when the end of the
  page covers the world.
- **Small pets get simpler fur** (`src/pets/figure.ts`). Up close they are as detailed as ever.
- **Everything is prepared ahead** (`prepareFor` in `src/world/World.tsx`), so that nothing has to be built when a
  section comes into view.
- **Words, camera and sky all follow the scroll position** (`src/lib/follow.ts` and `src/lib/journey.ts`). There are no
  steps that start at some point: every bit of scrolling moves everything a bit, forwards and backwards. How long a
  section stays is in `globals.css`: `--stays` is its whole length, `--rests` the part in which it hardly moves.
- **If the 3D world can't start**, for whatever reason, `html` gets the class `no-world` and the page becomes a normal
  one with all words and the download.

After a change, look at each section in a low window too, such as 1366 x 768. The controls of "No two are alike" need
the most room.

## How the pets come in

Two walk in from the left and two from the right, from just outside the picture, whatever shape the window has. Who
comes from where, how far and when is in `ENTRANCES` in `src/pets/Roamers.tsx`. They stay until the section is out of
sight, and come in again the next time.

In the app, pets hide behind the edge of the screen and climb over it. The page has open ground, where that looks as if
they rose out of it. So `PageBrain.kt` in `engine` takes the place of the app's `PetBrain.kt`: it does the coming and
going, and leaves everything that the pets think and do to the app's code. They still peek over the windows, because
there is something to hide behind.

## Put a new version online

1. Build the installer in the app's project and copy it to `public/download`. Take the old one out of there.
2. Get its fingerprint: `Get-FileHash .\public\download\Avatar-1.2.0.exe`
3. Change `version`, `file`, `size` and `sha256` in `src/lib/release.ts`. Every place on the page follows.
4. `npm run build`

Once the installer is signed, set `isUnsigned` to `false` in the same file. Then the page doesn't explain the warning
of Windows any more.

`archive` keeps old installers. It isn't part of the page.

## Put it on a host

Upload what is in `out`. Any host for static files will do.

- **The installer is 85.6 MB.** Some hosts don't take files that big. In that case put it somewhere else, for example
  into a GitHub release, write its full address into `file` in `src/lib/release.ts`, and take it out of
  `public/download`.
- Write the address of the page into `address` in the same file. Without it, chats and social networks show no picture.
- If the page isn't at the top of its address but in a folder, build it like this:

```powershell
$env:NEXT_PUBLIC_BASE_PATH = "/avatar"; npm run build
```

## What is where

| Folder | What it is |
| --- | --- |
| `src/app` | The page, its looks (`globals.css`) and what search engines see |
| `src/components` | The words and controls of each section, the menu and the opening eye |
| `src/world` | The 3D world: sky, light, fur, letters, windows and camera. `sets` has one file for each section |
| `src/world/shots.ts` | What the camera shows in each section, also on phones |
| `src/world/daylight.ts` | The colours of the sky at each hour |
| `src/pets` | Loads and draws the pets, and turns the mouse or a finger into a hand that strokes and carries them |
| `src/lib` | The current release, how far the visitor has come, and how the words follow |
| `src/engine` | Compiled from `engine`. Don't change it by hand |
| `engine` | The Gradle project that compiles the app's `pet` and `pose` packages, and what the page adds to them |
| `public/pets` | The models, made by `tools/pack-pets.mjs` |

The two headlines of fur are made from a font before the page is built. To change their words, change them in
`tools/make-letters.mjs`, and also in `Hero.tsx` or `Download.tsx` for people who can't see the 3D world. Then:

```powershell
node tools/make-letters.mjs
```

## After a change in the app

If the behaviour of the pets has changed, compile it again. Both projects have to be next to each other, or change
`avatarDir` in `engine/gradle.properties`. It takes up to five minutes and needs JDK 21.

```powershell
cd engine
.\gradlew.bat exportEngine
```

If Gradle stops with "Unable to establish loopback connection", give it another folder for temporary files and start it
again:

```powershell
$env:TEMP = "$PWD\.gradle\tmp"; $env:TMP = $env:TEMP; mkdir -Force $env:TEMP
```

If the models have changed:

```powershell
node tools/pack-pets.mjs
```
