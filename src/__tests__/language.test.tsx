import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from '../App'
import { chromeFor, PROSE_LOCALES } from '../lib/i18n/chrome'
import { LOCALES, type Locale } from '../lib/i18n/locale'
import { setLocale } from '../lib/i18n/useLocale'

/**
 * Does the app actually speak the language it claims to?
 *
 * The catalogue tests prove the words exist and the menu test proves the
 * switch is wired. Neither can see the case that actually reaches users: a
 * button whose label was never routed through the catalogue at all, sitting in
 * plain English in the middle of a Spanish interface. Nothing fails, nothing
 * is reported — it just looks broken in a way nobody can name.
 *
 * So this drives the whole app in each language and reads the screen back.
 */

const SHEET = `[Verse]
F    Bb   C    F
Dm   A7   Dm   Bb`

/**
 * English words that must not survive a language switch.
 *
 * Only words the catalogue actually has a translation for, matched whole and
 * case-insensitively. Chord symbols, Roman numerals and note letters are not
 * here: those are the same in every language by design.
 */
const ENGLISH = [
  'save', 'library', 'about', 'view', 'notes', 'chords', 'sound on', 'muted',
  'cancel', 'close', 'unnamed', 'tonic', 'dominant', 'summary',
]

async function analyse(locale: Locale) {
  setLocale(locale)
  const user = userEvent.setup()
  render(<App />)
  const box = screen.getByLabelText(/paste your chords/i)
  await user.click(box)
  await user.paste(SHEET)
  // The analyse button is itself localised, so find it by role among buttons.
  const t = chromeFor(locale)
  const button =
    screen.queryByRole('button', { name: new RegExp(`^${t.analyse}$`, 'i') }) ??
    screen.getByRole('button', { name: /analyse|analizar|analisar|analyser|解析/i })
  await user.click(button)
  /*
    The drawer is closed on arrival now (song-view remodel), and the drawer is
    where the composed prose lives. Opening the first chord is what a reader
    does, and it is what puts every explanation on screen for this scan.
  */
  const card = document.querySelector<HTMLElement>('[data-chord-card="0"]')
  if (card) await user.click(card)
  return user
}

beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanup()
  setLocale('en')
})

describe('every language, end to end', () => {
  for (const locale of LOCALES.filter((l) => l !== 'en')) {
    it(`shows no untranslated English in ${locale}`, async () => {
      await analyse(locale)

      /*
        Composed prose is excluded, not ignored: `data-prose` marks the regions
        whose text comes from a composer, and those are English in every
        locale until each language has one. Chrome — every label, button,
        tooltip and heading — has no such excuse.
      */
      const chrome = document.body.cloneNode(true) as HTMLElement
      chrome.querySelectorAll('[data-prose]').forEach((el) => el.remove())
      const text = chrome.textContent ?? ''
      /*
        A word is only a leak where the language actually has a different word
        for it. French for "notes" is *notes*, and flagging that would push the
        next person to mistranslate a correct string to quiet the test.
      */
      const own = new Set(
        Object.values(chromeFor(locale)).map((v) => v.toLowerCase()),
      )
      const leaks = ENGLISH.filter(
        (w) =>
          !own.has(w) &&
          new RegExp(`(^|[^\\p{L}])${w}([^\\p{L}]|$)`, 'iu').test(text),
      )

      /*
        A failure here names the English word still on screen. The fix is a key
        in chrome.ts and `{t.thatKey}` at the call site — never an edit to the
        list above, which is what makes this test worth having.
      */
      expect(leaks, `untranslated in ${locale}`).toEqual([])
    })
  }

  /*
    The scan above steps around `data-prose`, and that exclusion is where the
    Japanese defect lived: the phrasebook wrote the literal English word "home"
    inside Japanese sentences, 18 times, and no test could see it because prose
    was the one region nothing read. Every locale has a composer now, so the
    excuse the exclusion was built on has expired.
  */
  for (const locale of PROSE_LOCALES.filter((l) => l !== 'en')) {
    it(`writes no untranslated English into ${locale} prose`, async () => {
      await analyse(locale)
      const prose = [...document.querySelectorAll('[data-prose]')]
        .filter((el) => el.getAttribute('data-prose') === locale)
        .map((el) => el.textContent ?? '')
        .join(' ')
      expect(prose.length, `no ${locale} prose was rendered`).toBeGreaterThan(0)

      const own = new Set(
        Object.values(chromeFor(locale)).map((v) => v.toLowerCase()),
      )
      const leaks = ENGLISH.filter(
        (w) =>
          !own.has(w) &&
          new RegExp(`(^|[^\\p{L}])${w}([^\\p{L}]|$)`, 'iu').test(prose),
      )
      /*
        This was locked at `['dominant']` while `interest.ts` built the brief's
        "worth a second look" reasons as English sentences. It is `[]` now
        because that was fixed — and the lock is what made it get fixed: it
        failed the moment the leak went away and asked to be tightened.
      */
      expect(leaks, `English left in ${locale} prose`).toEqual([])
    })
  }

  it('writes its explanations in the chosen language, not in English', async () => {
    /*
      This used to assert every prose region said "en", which was honest while
      the composer spoke only English. Now each region reports the language
      that actually wrote it, and the only one still marked "en" is the song
      brief — which has no phrasebook yet and says so.
    */
    await analyse('es')
    const marks = [...document.querySelectorAll('[data-prose]')].map((el) =>
      el.getAttribute('data-prose'),
    )
    expect(marks.length).toBeGreaterThan(0)
    expect(marks, 'the explanation panel should be writing Spanish').toContain('es')
  })

  it('still shows English when English is chosen', async () => {
    // The inverse, so a test that passes by rendering nothing gets caught.
    await analyse('en')
    expect(document.body.textContent).toMatch(/save/i)
  })
})
