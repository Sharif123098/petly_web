'use client'
import { COATS, PETS } from '@/pets/kinds'
import { TRAITS, useRoom, wordFor } from '@/lib/room'
import { Headline } from './Headline'

export function Character() {
  const { kind, pets, choose, wear, set, decide } = useRoom()
  const look = pets[kind]
  return (
    <section className="character">
      <span className="rest" id="character" />
      <div className="stage">
        <div className="intro">
          <Headline chapter={2}>No two are alike</Headline>
          <p data-depth="1.12">Every pet is born with a character of its own. <span className="try">Change it, and the pet shows you what that means.</span></p>
        </div>
        <form className="panel" data-depth="1.24" onSubmit={event => event.preventDefault()}>
          <fieldset className="tabs">
            <legend className="unseen">Pet</legend>
            {PETS.map(it => (
              <label key={it.kind}><input type="radio" name="kind" checked={kind === it.kind} onChange={() => choose(it.kind)} />
                <span>{it.name}</span></label>
            ))}
          </fieldset>
          <div className="traits">
            {TRAITS.map((trait, index) => {
              const word = wordFor(trait.words, look.values[index])
              return (
                <label className="trait" key={trait.id}>
                  <span>{trait.title}</span><output>{word}</output>
                  <input type="range" min="0" max="100" value={look.values[index]} aria-valuetext={word}
                    style={{ '--at': `${look.values[index]}%` } as React.CSSProperties}
                    onChange={event => set(index, Number(event.target.value))}
                    onPointerUp={() => index < 4 && decide()} onKeyUp={event => index < 4 && event.key.startsWith('Arrow') && decide()} />
                </label>
              )
            })}
          </div>
          <fieldset className="coats">
            <legend><span>Coat</span><output>{COATS.find(it => it.id === look.coat)!.name}</output></legend>
            {COATS.map(it => (
              <label key={it.id} title={it.name}><input type="radio" name="coat" checked={look.coat === it.id} onChange={() => wear(it.id)} />
                <span style={{ background: it.color }} /><span className="unseen">{it.name}</span></label>
            ))}
          </fieldset>
        </form>
        <p className="hint" data-depth="1.1">Drag the pet to turn it around. Hold still to stroke it.</p>
      </div>
    </section>
  )
}
