import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { isHeldOut } from '../../../eval/split'

/**
 * The held-out split has to be genuinely held out. Tuning against data you
 * later report on is how a model comes to look better than it is.
 */
describe('the held-out split', () => {
  it('can be imported on a clean checkout with no corpus and no exit (R13)', async () => {
    // run.ts loads the corpus at import and exits when it is missing; the
    // split must live where a unit test can reach it without that.
    const exit = process.exit
    process.exit = ((code?: number) => {
      throw new Error(`process.exit(${code}) during import`)
    }) as typeof process.exit
    try {
      const mod = await import('../../../eval/split')
      expect(mod.isHeldOut('0008')).toBe(true)
      const source = readFileSync(join(import.meta.dirname, '..', '..', '..', 'eval', 'split.ts'), 'utf8')
      expect(source).not.toMatch(/readFileSync|readdirSync|process\.exit|from '\.\/run'/)
    } finally {
      process.exit = exit
    }
  })

  it('is a stable property of the id, not a shuffle', () => {
    // Same answer every run, no seed, no ordering dependence.
    expect(isHeldOut('0018')).toBe(true)
    expect(isHeldOut('0019')).toBe(true)
    expect(isHeldOut('0017')).toBe(false)
    expect(isHeldOut('1000')).toBe(false)
  })

  it('covers roughly a fifth of the corpus', () => {
    const ids = Array.from({ length: 1300 }, (_, i) => String(i))
    const share = ids.filter(isHeldOut).length / ids.length
    expect(share).toBeGreaterThan(0.15)
    expect(share).toBeLessThan(0.25)
  })

  it('is never read by anything that tunes', () => {
    // The tuning path is the analysis engine itself. Nothing in src/lib may
    // reach the corpus at all — if a threshold is ever fitted, it must be
    // fitted through the harness, which reports the split separately.
    // Looks for reads, not mentions: a comment citing a corpus measurement is
    // good documentation, whereas an import or a path is the thing that would
    // let a threshold be fitted to data it is later reported on.
    const engine = ['key.ts', 'analysis.ts', 'pivot.ts', 'parser.ts']
    for (const file of engine) {
      const text = readFileSync(join(import.meta.dirname, '..', file), 'utf8')
      expect(text, `${file} must not import from eval/`).not.toMatch(/from\s+['"].*eval\//)
      expect(text, `${file} must not reference a corpus path`).not.toMatch(
        /['"][^'"]*(?:eval\/corpus|McGill-Billboard|salami_chords)/,
      )
      expect(text, `${file} must not read files`).not.toMatch(/readFileSync|readdirSync/)
    }
  })
})
