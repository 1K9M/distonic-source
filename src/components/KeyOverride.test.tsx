import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { chromeFor } from '../lib/i18n/chrome'
import { setLocale } from '../lib/i18n/useLocale'
import type { KeyDetection } from '../lib/types'
import { KeyOverride } from './KeyOverride'

/*
  Phase 73 A4: three provenances, three labels. A key a person chose says
  so; a key the detector estimated says so; the key where the reader is
  looking, on a modulating song, says "here". A possible alternative is
  offered only when the detector's margin is below the threshold, and it
  is the runner-up by name.
*/
const t = chromeFor('en')
beforeEach(() => setLocale('en'))
afterEach(cleanup)

const cand = (tonic: string, mode: 'ionian' | 'aeolian' | 'phrygian', score: number) =>
  ({ tonic, mode, score, evidence: ['x'], signals: {} as never, gate: 'passed' as const, contradicted: false }) as never
const detection = (margin: number): KeyDetection => {
  const all = [cand('B', 'aeolian', 10), cand('F#', 'phrygian', 10 - margin)]
  return { winner: all[0], confidence: margin / 10, runnersUp: all.slice(1), all }
}

describe('key provenance', () => {
  it('a manual choice is labelled manual, in words, not only a badge', () => {
    render(<KeyOverride detection={detection(5)} centre={{ tonic: 'B', mode: 'aeolian' }} confidence={1} overridden onChange={vi.fn()} />)
    const btn = screen.getByRole('button', { name: /^song key/i })
    expect(btn.textContent).toContain(t.keyManual)
    expect(btn.textContent).not.toContain(t.keyDetected)
    expect(btn.textContent).not.toMatch(/possible/i)
  })

  it('a detector estimate with a wide margin is labelled detected, with no alternative offered', () => {
    render(<KeyOverride detection={detection(5)} centre={{ tonic: 'B', mode: 'aeolian' }} confidence={0.5} overridden={false} onChange={vi.fn()} />)
    expect(screen.getByRole('button', { name: /^song key/i }).textContent).toContain(t.keyDetected)
    expect(screen.queryByText(/possible alternative/i)).toBeNull()
  })

  it('a narrow margin offers the runner-up as a possible alternative reading, by name', () => {
    render(<KeyOverride detection={detection(1)} centre={{ tonic: 'B', mode: 'aeolian' }} confidence={0.1} overridden={false} onChange={vi.fn()} />)
    const alt = screen.getByText(/possible alternative reading/i)
    expect(alt.textContent).toContain('F# Phrygian')
  })

  it('never offers an alternative to a manual choice, however narrow the detector was', () => {
    render(<KeyOverride detection={detection(1)} centre={{ tonic: 'B', mode: 'aeolian' }} confidence={1} overridden onChange={vi.fn()} />)
    expect(screen.queryByText(/possible alternative/i)).toBeNull()
  })

  it('the key where the reader is looking says here, when a section has moved', () => {
    render(<KeyOverride detection={detection(5)} centre={{ tonic: 'B', mode: 'aeolian' }} confidence={0.5} overridden={false} onChange={vi.fn()} hereCentre={{ tonic: 'D', mode: 'ionian' }} />)
    const btn = screen.getByRole('button', { name: /^song key/i })
    expect(btn.textContent).toContain(t.keySection)
    expect(btn.textContent).toContain('D Ionian')
  })
})
