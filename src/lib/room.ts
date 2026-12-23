// What the visitor has chosen in "Character". The controls write it, and the pet in the world follows.
import { create } from 'zustand'
import { PETS, type Coat, type Kind } from '@/pets/kinds'

// In the words of the app, from the least to the most.
export const TRAITS = [
  { id: 'lively', title: 'Energy', words: ['Very calm', 'Calm', 'Balanced', 'Lively', 'Very lively'] },
  { id: 'brave', title: 'Courage', words: ['Very shy', 'Shy', 'Careful', 'Brave', 'Very brave'] },
  { id: 'social', title: 'Company', words: ['Loner', 'Independent', 'Easygoing', 'Sociable', 'Loves company'] },
  { id: 'curious', title: 'Curiosity', words: ['Very relaxed', 'Relaxed', 'Interested', 'Curious', 'Very curious'] },
  { id: 'shape', title: 'Shape', words: ['Very slim', 'Slim', 'Natural', 'Round', 'Very round'] },
] as const
export const SHAPE = 4

export const wordFor = (words: readonly string[], value: number) =>
  words[Math.min(words.length - 1, Math.floor(value / 100 * words.length))]

type PetLook = { coat: Coat, values: number[] }

type Room = {
  kind: Kind
  pets: Record<Kind, PetLook>
  /** Goes up when somebody has let go of a slider, so that the pet can show what that means. */
  decided: number
  choose: (kind: Kind) => void
  wear: (coat: Coat) => void
  set: (trait: number, value: number) => void
  decide: () => void
  meet: (natures: Record<Kind, number[]>) => void
}

export const useRoom = create<Room>(set => ({
  kind: 'cat',
  pets: Object.fromEntries(PETS.map(it => [it.kind, { coat: 'natural', values: [50, 50, 50, 50, 50] }])) as Record<Kind, PetLook>,
  decided: 0,
  choose: kind => set({ kind }),
  wear: coat => set(({ pets, kind }) => ({ pets: { ...pets, [kind]: { ...pets[kind], coat } } })),
  set: (trait, value) => set(({ pets, kind }) => ({
    pets: { ...pets, [kind]: { ...pets[kind], values: pets[kind].values.map((old, i) => i === trait ? value : old) } },
  })),
  decide: () => set(({ decided }) => ({ decided: decided + 1 })),
  meet: natures => set(({ pets }) => ({
    pets: Object.fromEntries(Object.entries(pets).map(([kind, look]) => [kind, { ...look, values: natures[kind as Kind] }])) as Record<Kind, PetLook>,
  })),
}))
