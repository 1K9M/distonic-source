import { describe, expect, it } from 'vitest'
import { EVENT_DETAILS, shapeEvent } from '../events'
import { reportEvent, setSender, httpSender, type Report } from '../report'

describe('product events are a closed schema (P5)', () => {
  it('accepts every name with its allowed detail', () => {
    for (const [name, details] of Object.entries(EVENT_DETAILS)) {
      if (details === null) expect(shapeEvent({ kind: 'event', name, detail: null })).toEqual({ name, detail: null })
      else for (const d of details) expect(shapeEvent({ kind: 'event', name, detail: d })).toEqual({ name, detail: d })
    }
  })
  it('refuses free text, unknown names, extra keys and details where none belong', () => {
    const bad: unknown[] = [
      { kind: 'event', name: 'search', detail: null },
      { kind: 'event', name: 'share_click', detail: 'myspace' },
      { kind: 'event', name: 'share_click', detail: 'x', q: 'hotel california' },
      { kind: 'event', name: 'save', detail: 'Hotel California' },
      { kind: 'event', name: 'vote', detail: null },
      { kind: 'event', name: 'constructor', detail: null },
      { kind: 'analysis', name: 'save' },
      'save',
      null,
    ]
    for (const b of bad) expect(shapeEvent(b), JSON.stringify(b)).toBeNull()
  })
  it('the page sends exactly what the schema takes', () => {
    const sent: Report[] = []
    setSender((r) => sent.push(r))
    reportEvent('share_click', 'whatsapp')
    reportEvent('save')
    setSender(httpSender)
    expect(sent).toEqual([{ kind: 'event', name: 'share_click', detail: 'whatsapp' }, { kind: 'event', name: 'save', detail: null }])
    for (const r of sent) expect(shapeEvent(r)).not.toBeNull()
  })
})
