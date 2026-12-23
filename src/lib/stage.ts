// What the two pets in "Together" are doing. The buttons ask for something, and the pets in the world do it.
import { create } from 'zustand'
import type { Kind } from '@/pets/kinds'

/** Everything two pets can do together, in the order of the app. */
export const MEETINGS: Record<string, string> = {
  noses: 'Touch noses', cheeks: 'Cheek to cheek', bump: 'Bump heads', high_five: 'High five', sniff_over: 'Sniff each other',
  bows: 'Bow', wiggles: 'Wiggle', turns: 'Take turns', chase: 'Chase', pounce: 'Pounce', showdown: 'Showdown', pats: 'Pat-a-cake',
  wrestle: 'Wrestle', leapfrog: 'Leapfrog', tail: 'Catch the tail', twirl: 'Twirl', peekaboo: 'Peekaboo', hops: 'Hop',
  copycat: 'Copycat', boop: 'Boop', yawns: 'Yawn', sneeze: 'Sneeze', sing: 'Sing', butterfly: 'Watch a butterfly', whisper: 'Whisper',
  chat: 'Chat', stretches: 'Stretch', shake: 'Shake', backs: 'Back to back', audience: 'Look at you', lick: 'Lick', wash: 'Wash',
  kiss: 'Kiss', lean: 'Lean', chin: 'Rest a chin', hug: 'Hug', knead: 'Knead', rub: 'Rub along', nudge: 'Nudge', cuddle: 'Cuddle up',
  hiss: 'Hiss', swat: 'Swat', stare: 'Stare', sulk: 'Sulk', flee: 'Run away',
}
export const NAMES = Object.keys(MEETINGS)

export const PAIRS: { id: string, name: string, kinds: [Kind, Kind] }[] = [
  { id: 'cat-dog', name: 'Cat and dog', kinds: ['cat', 'dog'] },
  { id: 'cats', name: 'Two cats', kinds: ['cat', 'cat'] },
  { id: 'small', name: 'Rabbit and guinea pig', kinds: ['rabbit', 'guinea_pig'] },
]

type Stage = {
  pair: number
  /** What was asked for last, and how often somebody has asked. */
  wanted: string
  asked: number
  /** What is going on now, or nothing. */
  playing: string
  /** What these two can't do. */
  unable: string[]
  play: (name: string) => void
  choose: (pair: number) => void
  tell: (change: Partial<Pick<Stage, 'playing' | 'unable'>>) => void
}

export const useStage = create<Stage>(set => ({
  pair: 0, wanted: 'high_five', asked: 0, playing: '', unable: [],
  play: wanted => set(({ asked }) => ({ wanted, asked: asked + 1 })),
  choose: pair => set({ pair, wanted: 'high_five', asked: 0, playing: '' }),
  tell: change => set(change),
}))
