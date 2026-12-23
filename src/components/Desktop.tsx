import { Headline } from './Headline'

export function Desktop() {
  return (
    <section className="desktop">
      <span className="rest" id="desktop" />
      <div className="stage">
        <div className="intro">
          <Headline chapter={1}>Your windows are their playground</Headline>
          <p data-depth="1.1">They stroll along the taskbar, jump on whatever is open and peek over the edge. <span className="try"><strong>Close a window here</strong> and see what happens to whoever sits on it.</span></p>
        </div>
      </div>
    </section>
  )
}
