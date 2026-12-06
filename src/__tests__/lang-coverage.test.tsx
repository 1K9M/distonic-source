import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from '../App'
import { setLocale } from '../lib/i18n/useLocale'

/**
 * How much of the screen actually changes when the language does.
 *
 * "I switch it and almost nothing changes" is a report about proportion, not
 * about wiring — the wiring is covered elsewhere. This measures the
 * proportion, because the answer decides where the next work goes: if the
 * chrome is a tenth of the words on screen, translating the chrome perfectly
 * will never feel like translating the app.
 */

const SHEET = `[Verse]
C    Am   F    G
C    Am   F    C`

async function textAfterAnalysis(locale: 'en' | 'es') {
  setLocale(locale)
  const user = userEvent.setup()
  render(<App />)
  await user.click(screen.getByLabelText(/paste your chords/i))
  await user.paste(SHEET)
  await user.click(screen.getAllByRole('button').find((b) => /analy|analiz/i.test(b.textContent || ''))!)
  /*
    Open a chord so the explanation panel is on screen, as it is in real use.
    Found by position rather than by name: chord symbols are themselves
    localised now, so `Am` is `Lam` in Spanish and looking for the English
    spelling finds nothing — which is the feature working, not a failure.
  */
  const chord = screen.getAllByTitle(/—/)[0]
  if (chord) await user.click(chord)
  return document.body.innerText ?? document.body.textContent ?? ''
}

const words = (s: string) => s.split(/\s+/).filter((w) => /[\p{L}]/u.test(w))

beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanup()
  setLocale('en')
})

describe('how much of the screen speaks the chosen language', () => {
  it('reports the share of visible words that change', async () => {
    const en = words(await textAfterAnalysis('en'))
    cleanup()
    const es = words(await textAfterAnalysis('es'))

    const enSet = new Map<string, number>()
    for (const w of en) enSet.set(w, (enSet.get(w) ?? 0) + 1)
    let unchanged = 0
    for (const w of es) {
      const n = enSet.get(w) ?? 0
      if (n > 0) {
        unchanged += 1
        enSet.set(w, n - 1)
      }
    }
    const changed = es.length - unchanged
    const share = changed / es.length

    /*
      A floor, not a target. It was 15% when the chrome alone was translated,
      62% once the chord explanations were, and 80% once the headline, the song
      brief, the ambiguity panel and the glossary followed. The rest is chord
      symbols, Roman numerals, note letters and the reader's own section names,
      which correctly never change.

      If this drops, something new is being written in English — which is
      exactly how the first two gaps got shipped.
    */
    expect(share, `only ${(share * 100).toFixed(0)}% of ${es.length} visible words changed`).toBeGreaterThan(0.7)
    console.info(
      `\n  visible words: ${es.length}   changed with the language: ${changed} (${(share * 100).toFixed(0)}%)\n`,
    )
  })
})
