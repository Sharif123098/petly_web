'use client'
import { useEffect, useRef } from 'react'
import { MEETINGS, NAMES, PAIRS, useStage } from '@/lib/stage'
import { Headline } from './Headline'

export function Together() {
  const { pair, wanted, playing, unable, play, choose } = useStage()
  const strip = useRef<HTMLDivElement>(null)
  const able = NAMES.filter(name => !unable.includes(name))
  const now = playing || wanted
  const step = (by: number) => play(able[(able.indexOf(now) + by + able.length) % able.length])
  const surprise = () => play(able.filter(name => name !== now)[Math.floor(Math.random() * (able.length - 1))])

  // Whatever they do stays in the middle of the strip.
  useEffect(() => {
    const box = strip.current
    const item = box?.querySelector<HTMLElement>(`[data-name="${now}"]`)
    if (box && item) box.scrollTo({ left: item.offsetLeft - box.clientWidth / 2 + item.offsetWidth / 2, behavior: 'smooth' })
  }, [now])

  return (
    <section className="together">
      <span className="rest" id="together" />
      <div className="stage">
        <div className="intro">
          <Headline chapter={3}>Better with company</Headline>
          <p data-depth="1.12">When two pets meet, they make up a little story: a hello, a game, sometimes a quarrel. There are {NAMES.length} things they do together.</p>
        </div>
        <div className="director" data-depth="1.3">
          <fieldset className="tabs">
            <legend className="unseen">Which two</legend>
            {PAIRS.map((it, index) => (
              <label key={it.id}><input type="radio" name="pair" checked={pair === index} onChange={() => choose(index)} /><span>{it.name}</span></label>
            ))}
          </fieldset>
          <div className="now">
            <button type="button" className="round" onClick={() => step(-1)} aria-label="The one before"><Arrow back /></button>
            <p aria-live="polite" key={now}>{[...MEETINGS[now]].map((letter, i) => (
              <span key={i} aria-hidden="true" style={{ '--i': i } as React.CSSProperties}>{letter === ' ' ? '\u00a0' : letter}</span>
            ))}<span className="unseen">{MEETINGS[now]}</span></p>
            <button type="button" className="round" onClick={() => step(1)} aria-label="The next one"><Arrow /></button>
          </div>
          <div className="strip" ref={strip} data-scrolls="">
            <button type="button" className="surprise" onClick={surprise}>Surprise me</button>
            {NAMES.map(name => (
              <button type="button" key={name} data-name={name} aria-pressed={now === name} disabled={unable.includes(name)} onClick={() => play(name)}>{MEETINGS[name]}</button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function Arrow({ back }: { back?: boolean }) {
  return <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" style={back ? { transform: 'scaleX(-1)' } : undefined}>
    <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
}
