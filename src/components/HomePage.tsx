import { useState } from 'react'
import { EXAMPLES, type Example } from '../lib/examples'
import { homeCopy } from '../lib/i18n/home'
import { useLocale } from '../lib/i18n/useLocale'
import './HomePage.css'

/** The public front door; examples open the existing analyzer, never a second engine. */
export function HomePage({ onPaste, onExample }: { onPaste: () => void; onExample: (example: Example) => void }) {
  const { locale } = useLocale()
  const w = homeCopy(locale)
  const [selected, setSelected] = useState(3)
  const chords = ['G', 'B', 'C', 'Cm']
  const answer = w.answers[selected]
  return (
    <main className="home-page" data-homepage>
      <div className="home-inner">
        <nav className="home-nav" aria-label="Distonic">
          <a className="home-brand" href="/">distonic<span>.</span></a>
          <div><a href="/g">{w.browse}</a><a href="/learn">{w.learn}</a></div>
        </nav>
        <section className="home-hero">
          <div>
            <p className="home-kicker">{w.kicker}</p>
            <h1>{w.title}<br />{w.titleEnd}</h1>
            <p className="home-lead">{w.lead}</p>
            <div className="home-sheet" aria-label={w.paste}>
              <pre><span className="home-section">[Verse]</span><span className="home-symbols">{'G               B'}</span>{'\n'}{w.firstLine}{'\n'}<span className="home-symbols">{'C               Cm'}</span>{'\n'}{w.nextLine}</pre>
              <p>{w.hint}</p>
            </div>
            <div className="home-actions">
              <button type="button" className="home-button home-primary" data-home-paste onClick={onPaste}>{w.paste}</button>
              <button type="button" className="home-button" onClick={() => onExample(EXAMPLES.find((e) => e.id === 'creep')!)}>{w.explore} →</button>
            </div>
            <p className="home-proof">{w.proof}</p>
          </div>
          <div className="home-demo">
            <p className="home-caption">{w.example} · {w.exampleKey}</p>
            <h2>{w.question}</h2>
            <div className="home-chords" role="group" aria-label={w.chordLabel}>
              {chords.map((chord, i) => <button key={chord} type="button" aria-pressed={selected === i} onClick={() => setSelected(i)}><span>{chord}</span><small>{w.roles[i]}</small></button>)}
            </div>
            <div className="home-answer" aria-live="polite"><h3>{answer[0]}</h3><p>{answer[1]}</p></div>
          </div>
        </section>
        <div className="home-benefits">{w.benefits.map((benefit) => <span key={benefit}>{benefit}</span>)}</div>
        <section className="home-examples" aria-label={w.more}>
          <h2>{w.more}</h2>
          <div>{EXAMPLES.map((example) => <button type="button" key={example.id} data-example={example.id} onClick={() => onExample(example)}><span>{example.title}</span><small>{example.artist}</small></button>)}</div>
        </section>
        <footer><span>Distonic</span><a href="/about">About</a></footer>
      </div>
    </main>
  )
}
