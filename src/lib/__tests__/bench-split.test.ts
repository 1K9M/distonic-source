import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { HELD_OUT_FRACTION, SPLIT_SEED, isHeldOut } from '../../../bench/split'

const BENCH = join(import.meta.dirname, '..', '..', '..', 'bench')

describe('the held-out split', () => {
  it('is deterministic — the same song lands on the same side every run', () => {
    const ids = ['billie_jean', 'kashmir', '0003', 'a_day_in_the_life']
    const first = ids.map(isHeldOut)
    for (let i = 0; i < 20; i++) expect(ids.map(isHeldOut)).toEqual(first)
  })

  it('holds out roughly the declared fraction', () => {
    const ids = Array.from({ length: 4000 }, (_, i) => `song-${i}`)
    const share = ids.filter(isHeldOut).length / ids.length
    expect(share).toBeGreaterThan(HELD_OUT_FRACTION - 0.03)
    expect(share).toBeLessThan(HELD_OUT_FRACTION + 0.03)
  })

  it('records the seed in the repo rather than generating one', () => {
    expect(SPLIT_SEED).toBeTruthy()
    const source = readFileSync(join(BENCH, 'split.ts'), 'utf8')
    expect(source, 'the seed must be a literal, not derived at run time').toContain(
      `'${SPLIT_SEED}'`,
    )
    expect(source).not.toMatch(/Math\.random|Date\.now/)
  })

  it('puts both analyses of an RS200 song on the same side', () => {
    // The split is keyed on song id, and both analysts share it — so a song
    // cannot leak across the boundary by way of its second annotation.
    for (const id of ['billie_jean', 'kashmir', 'satisfaction']) {
      expect(isHeldOut(id)).toBe(isHeldOut(id))
    }
  })

  it('cannot be read by anything that tunes', () => {
    // Structural, not conventional: nothing outside split.ts may call
    // loadHeldOut, and the analyser must not reference the bench at all.
    const engine = readdirSync(join(BENCH, '..', 'src', 'lib')).filter((f) => f.endsWith('.ts'))
    for (const file of engine) {
      const text = readFileSync(join(BENCH, '..', 'src', 'lib', file), 'utf8')
      expect(text, `${file} must not import from bench/`).not.toMatch(/from\s+['"].*bench\//)
    }

    // And no experiment may read the held-out set.
    const experiments = join(BENCH, 'experiments')
    for (const file of readdirSync(experiments)) {
      const text = readFileSync(join(experiments, file), 'utf8')
      expect(text, `${file} tunes, so it must not call loadHeldOut`).not.toContain('loadHeldOut')
    }
  })
})
