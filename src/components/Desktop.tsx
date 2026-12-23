import { Headline } from './Headline'

export function Desktop() {
  return (
    <section className="desktop" id="desktop">
      <div className="stage">
        <div className="intro">
          <Headline>Your windows are their playground</Headline>
          <p>They stroll along the taskbar, jump on whatever is open and peek over the edge. <span className="try"><strong>Close a window here</strong> and see what happens to whoever sits on it.</span></p>
        </div>
      </div>
    </section>
  )
}
