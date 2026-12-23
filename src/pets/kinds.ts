export type Kind = 'cat' | 'dog' | 'rabbit' | 'guinea_pig'
export type Coat = 'natural' | 'rose' | 'gold' | 'moon' | 'midnight'

export const PETS: { id: number, kind: Kind, name: string, what: string }[] = [
  { id: 1, kind: 'cat', name: 'Milo', what: 'cat' },
  { id: 2, kind: 'dog', name: 'Buddy', what: 'dog' },
  { id: 3, kind: 'rabbit', name: 'Clover', what: 'rabbit' },
  { id: 4, kind: 'guinea_pig', name: 'Peanut', what: 'guinea pig' },
]

export const COATS: { id: Coat, name: string, color: string }[] = [
  { id: 'natural', name: 'Its own', color: 'conic-gradient(#d9823b 0 33%, #f6efe6 0 66%, #55453c 0)' },
  { id: 'rose', name: 'Rose', color: '#e8a0b4' },
  { id: 'gold', name: 'Golden', color: '#f0b020' },
  { id: 'moon', name: 'Moonlight', color: '#9bb0d6' },
  { id: 'midnight', name: 'Midnight', color: '#4b4480' },
]
