import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '../App'
import { atPhoneWidth } from './phone'

/**
 * Does the thing a first-time reader sees actually hold together?
 *
 * Every other test here checks a rule. This one checks the arrangement — that
 * exactly two rows sit above the stage, that what used to be a row is behind
 * the control it belongs to, and that nothing landed inside something else.
 * Structure, not pixels; jsdom cannot tell me whether it looks cramped. It can
 * tell me whether it is there.
 */

const SHEET = `[Verse]
C    Am   F    G
C    Am   F    C`

async function analyse() {
  const user = userEvent.setup()
  render(<App />)
  await user.click(screen.getByLabelText(/paste your chords/i))
  await user.paste(SHEET)
  await user.click(screen.getByRole('button', { name: /^analyse$/i }))
  return user
}

beforeEach(() => localStorage.clear())

describe('a song, end to end', () => {
  it('detects the key and offers a way to say it is wrong', async () => {
    await analyse()
    expect(screen.getByRole('button', { name: /^song key/i })).toHaveTextContent('C Ionian')
    // "Correct key…" lives inside the key selector since the header redesign.
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: /^song key/i }))
    expect(screen.getByRole('button', { name: /correct key/i })).toBeTruthy()
  })

  it('keeps the brief and the trick behind the ⓘ, not on a row of their own', async () => {
    const user = await analyse()
    // Nothing of the brief is in the document until it is asked for.
    expect(document.querySelector('[data-key-popover]')).toBeNull()
    expect(document.body.textContent).not.toMatch(/C Ionian is/)

    await user.hover(screen.getByRole('button', { name: /about this key/i }))
    const popover = document.querySelector('[data-key-popover]')
    expect(popover, 'the key popover should open on hover').toBeTruthy()
    const brief = popover!.querySelector('[data-prose]')
    expect(brief, 'the brief should render inside it').toBeTruthy()
    expect(brief!.textContent).toMatch(/C Ionian/)
  })

  it('shows a report the reader can read before sending', async () => {
    const user = await analyse()
    await user.click(screen.getByRole('button', { name: /^song key/i }))
    await user.click(screen.getByRole('button', { name: /correct key/i }))
    const dialog = screen.getByRole('dialog', { name: /wrong key|tonalidad|tonalidade|tonalité|キー/i })

    // The payload is on screen, it names the detected key, and it carries the
    // chords — the three things that make it worth sending.
    const payload = within(dialog).getByText(/"sheet"/)
    expect(payload.textContent).toContain('C Ionian')
    expect(payload.textContent).toMatch(/Am/)
  })

  it('never puts the pasted words into the report', async () => {
    // The property the whole design rests on: the sheet is rebuilt from the
    // analysis, so there is no path from the textarea into the payload.
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByLabelText(/paste your chords/i))
    await user.paste('[Verse]\nC       Am      F       G\nzzhello zzworld zzagain zznow')
    await user.click(screen.getByRole('button', { name: /^analyse$/i }))
    await user.click(screen.getByRole('button', { name: /^song key/i }))
    await user.click(screen.getByRole('button', { name: /correct key/i }))
    const dialog = screen.getByRole('dialog', { name: /wrong key/i })
    expect(within(dialog).getByText(/"sheet"/).textContent).not.toMatch(/zzhello|zzworld/)
  })

  it('puts exactly two rows above the stage, and no explanatory band anywhere', async () => {
    await analyse()
    const main = document.querySelector('main')!
    expect(main.contains(document.querySelector('[data-stage]'))).toBe(true)
    const above = [...main.parentElement!.children].filter(
      (el) => el !== main && el.getAttribute('role') !== 'dialog',
    )
    expect(above.map((el) => el.tagName)).toEqual(['HEADER', 'DIV'])
    expect(above[0].hasAttribute('data-header')).toBe(true)
    expect(above[1].hasAttribute('data-context-strip')).toBe(true)

    // The bands the remodel folded away: none of them is in the document.
    // (The explanation lists a chord's concepts with the same attribute; those are not the band.)
    expect([...document.querySelectorAll('[data-trick]')].filter((el) => !el.closest('[data-chord-drawer]'))).toEqual([])
    expect(document.querySelector('[data-section-loop]')).toBeNull()
    expect(document.querySelector('[data-transpose]')).toBeNull()
    expect(document.querySelector('[data-key-popover]')).toBeNull()
  })

  it('opens with the first chord explained beside the piano, and a card swaps it (D395)', async () => {
    const user = await analyse()
    const rail = document.querySelector('[data-stage-aside]')!
    const title = () => rail.querySelector('[data-detail-title]')?.textContent
    expect(title()).toBe('C')
    expect(rail.querySelector('[role="region"]'), 'docked, it is not a dialog').not.toBeNull()

    await user.click(document.querySelector('[data-chord-card="1"]') as HTMLElement)
    expect(title()).toBe('Am')
    // Nothing floats over the stage on a desktop.
    expect(document.querySelectorAll('[data-chord-drawer]')).toHaveLength(1)
  })

  it('on a phone, opens with the drawer closed, opens it on a chord card, and Escape closes it again', async () => {
    const undo = atPhoneWidth()
    try {
      const user = await analyse()
      expect(document.querySelector('[data-chord-drawer]')).toBeNull()

      await user.click(document.querySelector('[data-chord-card="1"]') as HTMLElement)
      const drawer = document.querySelector('[data-chord-drawer]')
      expect(drawer, 'a chord card opens the drawer').toBeTruthy()
      expect(drawer!.querySelector('[data-detail-title]')!.textContent).toBe('Am')

      await user.keyboard('{Escape}')
      // Closed at once; the element lingers for its slide-out (D394).
      expect(document.querySelector('[data-chord-drawer]:not([data-leaving])')).toBeNull()
      await waitFor(() => expect(document.querySelector('[data-chord-drawer]')).toBeNull())
    } finally {
      undo()
    }
  })

  it('keeps the fretboard, the tuning and the shapes out of the DOM until GUITAR is chosen', async () => {
    const user = await analyse()
    await user.click(document.querySelector('[data-chord-card="0"]') as HTMLElement)
    expect(screen.queryByLabelText(/^tuning$/i)).toBeNull()
    expect(screen.queryByRole('img', { name: /fretboard/i })).toBeNull()

    await user.click(screen.getByRole('tab', { name: /guitar/i }))
    expect(screen.getByLabelText(/^tuning$/i)).toBeTruthy()
    expect(screen.getByRole('img', { name: /fretboard/i })).toBeTruthy()
  })
})
