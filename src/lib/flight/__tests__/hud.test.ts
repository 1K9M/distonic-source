import { describe, expect, it } from 'vitest'
import { frameAt } from '../geometry'
import { DEFAULT_LABELS, drawHud } from '../render2d'
import { timelineFromSymbols } from '../timeline'

/** A 2D context that accepts every call and remembers the text drawn, with its opacity. */
function recorder() {
  const texts: { text: string; alpha: number }[] = []
  const state: Record<string, unknown> = { globalAlpha: 1 }
  const gradient = { addColorStop: () => {} }
  const ctx = new Proxy(state, {
    get(target, key) {
      if (key === 'fillText') return (text: string) => texts.push({ text, alpha: target.globalAlpha as number })
      if (key === 'createRadialGradient') return () => gradient
      if (key in target) return target[key as string]
      return () => {}
    },
    set(target, key, value) {
      target[key as string] = value
      return true
    },
  }) as unknown as CanvasRenderingContext2D
  return { ctx, texts }
}

const tl = timelineFromSymbols('h', ['C', 'Am', 'Hzz'])
const titleAt = (t: number, still: boolean) => {
  const { ctx, texts } = recorder()
  drawHud(ctx, 300, 300, frameAt(tl, t), { reduced: false, labels: DEFAULT_LABELS, still })
  return texts.find((x) => x.text === 'Am' && x.alpha > 0.5)
}

describe('the arrival title', () => {
  const start = tl.chords[1].startSeconds
  it('stands at full strength on a chord landed on while paused — prev/next and the strip land exactly on starts', () => {
    expect(titleAt(start, true)).toBeTruthy()
  })
  it('rises from nothing when played through the boundary', () => {
    expect(titleAt(start, false)).toBeUndefined()
    expect(titleAt(start + 0.2, false)).toBeTruthy()
  })
  it('has faded by the middle of the chord, paused or not', () => {
    expect(titleAt(start + 2, true)).toBeUndefined()
    expect(titleAt(start + 2, false)).toBeUndefined()
  })
  it('names an unknown chord and says its notes are unknown, inventing none', () => {
    const { ctx, texts } = recorder()
    drawHud(ctx, 300, 300, frameAt(tl, tl.chords[2].startSeconds), { reduced: false, labels: DEFAULT_LABELS, still: true })
    expect(texts.map((x) => x.text)).toEqual(expect.arrayContaining(['Hzz', 'notes unknown']))
  })
})
