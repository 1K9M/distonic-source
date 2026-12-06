import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from '../App'
import { chromeFor } from '../lib/i18n/chrome'
import { setLocale } from '../lib/i18n/useLocale'

/**
 * The report can now leave by two doors, and only one of them is new.
 *
 * `mailto:` is not a network request — the browser hands the URL to whatever
 * registered for mail and the page does nothing — so it costs `connect-src
 * 'none'` nothing. What it could cost is the other promise: D32 says no URL
 * ever carries a pasted sheet, and a mailto body is a URL. It is safe only
 * because the payload is rebuilt from the analysis rather than taken from the
 * textarea, and that is a property worth a test rather than a comment.
 */

// Lorem ipsum, because the lyrics guardrail scans this file too.
const SHEET = `[Verse]
F         Bb        C         F
lorem ipsum dolor sit amet consectetur adipiscing elit`

beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanup()
  setLocale('en')
})

async function openReport() {
  const t = chromeFor('en')
  const user = userEvent.setup()
  render(<App />)
  const box = screen.getByLabelText(/paste your chords/i)
  await user.click(box)
  await user.paste(SHEET)
  await user.click(screen.getByRole('button', { name: new RegExp(`^${t.analyse}$`, 'i') }))
  // Since the header redesign the report lives inside the key selector as "Correct key…".
  await user.click(screen.getByRole('button', { name: /^song key/i }))
  await user.click(screen.getByRole('button', { name: new RegExp(t.correctKey.replace('…', ''), 'i') }))
  return screen.getByRole('link', { name: new RegExp(t.reportEmail, 'i') })
}

describe('the report dialog', () => {
  it('offers the report as a mailto carrying the fixture', async () => {
    const link = await openReport()
    const href = link.getAttribute('href') ?? ''
    expect(href.startsWith('mailto:'), href.slice(0, 40)).toBe(true)
    const body = decodeURIComponent(href.split('&body=')[1] ?? '')
    expect(body).toContain('"sheet"')
    expect(body).toContain('"status": "known-gap"')
    // The chords the reader pasted, so it is a usable report and not an empty one.
    expect(body).toContain('Bb')
  })

  it('addresses the report to the alias, not to a personal mailbox', async () => {
    /*
      Pinned because the address is published by being here — the page is
      readable by anyone holding an invite. An alias can be revoked on its own;
      swapping in a real mailbox should have to break a test first.
    */
    const link = await openReport()
    const href = link.getAttribute('href') ?? ''
    expect(href.slice('mailto:'.length).split('?')[0]).toBe('reports@example.invalid')
  })

  it('puts none of the pasted words in the URL', async () => {
    const link = await openReport()
    const href = decodeURIComponent(link.getAttribute('href') ?? '')
    /*
      The point of D32, restated as an assertion. `chordsOnly()` rebuilds the
      sheet from the analysis, so there is no path from the textarea into this
      string — and if someone ever shortcuts that by using the raw paste, this
      is what fails.
    */
    for (const word of ['lorem', 'ipsum', 'dolor', 'consectetur'])
      expect(href.toLowerCase(), `"${word}" reached the mailto URL`).not.toContain(word)
  })

  it('keeps copy as the primary action', async () => {
    await openReport()
    const t = chromeFor('en')
    expect(screen.getByRole('button', { name: new RegExp(t.reportCopy, 'i') })).toBeTruthy()
  })
})

describe('sending the report (R11)', () => {
  const had = globalThis.fetch
  afterEach(() => {
    globalThis.fetch = had
  })
  const answer = (status: number | 'offline', delay = 0) => {
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      if (url !== '/report') return had(url, init)
      await new Promise((r) => setTimeout(r, delay))
      if (status === 'offline') throw new TypeError('Failed to fetch')
      return new Response(null, { status })
    }) as typeof fetch
  }

  it('says sending, then sent — and only on a 204', async () => {
    // The answer is held until the test has seen "sending": a 30 ms timer lost that race on a loaded machine.
    let release: () => void = () => {}
    const held = new Promise<void>((r) => (release = r))
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      if (url !== '/report') return had(url, init)
      await held
      return new Response(null, { status: 204 })
    }) as typeof fetch
    await openReport()
    const user = userEvent.setup()
    const field = screen.getByRole('textbox', { name: /what the key should be/i })
    await user.type(field, 'D minor')
    await user.click(screen.getByRole('button', { name: /send to distonic\.app/i }))
    expect(await screen.findByRole('button', { name: /sending/i })).toBeTruthy()
    release()
    expect(await screen.findByRole('button', { name: /^sent$/i })).toBeTruthy()
  })

  it('a refusal or the network failing is shown, keeps the correction, and can be retried', async () => {
    answer(500)
    await openReport()
    const user = userEvent.setup()
    const field = screen.getByRole('textbox', { name: /what the key should be/i })
    await user.type(field, 'D minor')
    await user.click(screen.getByRole('button', { name: /send to distonic\.app/i }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/did not go through/i)
    expect((field as HTMLInputElement).value).toBe('D minor')
    answer('offline')
    await user.click(screen.getByRole('button', { name: /try again/i }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    answer(204)
    await user.click(screen.getByRole('button', { name: /try again/i }))
    expect(await screen.findByRole('button', { name: /^sent$/i })).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
