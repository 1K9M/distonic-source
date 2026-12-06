import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import type { BenchSong, BenchEvent } from './rs200'
import { billboardLabel } from './form'

/**
 * McGill Billboard -> the same shape.
 *
 * Harte notation with real onsets. `N` (no chord) and `X` (unknown) are kept
 * explicitly rather than dropped: silently removing them would shorten the
 * timeline and shift every duration after them.
 */

const ROOT = join(import.meta.dirname, '..', 'corpora', 'billboard')

const QUALITY: Record<string, string> = {
  maj: '', min: 'm', 7: '7', min7: 'm7', maj7: 'maj7', 5: '5', 1: '5',
  'maj(9)': 'add9', sus4: 'sus4', maj6: '6', 'sus4(b7,9)': '9sus4',
  'sus4(b7)': '7sus4', min9: 'm9', '7(#9)': '7#9', maj9: 'maj9', 9: '9',
  11: '11', 13: '13', sus2: 'sus2', dim: 'dim', min6: 'm6', min11: 'm11',
  'maj6(9)': '6/9', hdim7: 'm7b5', '7(b9)': '7b9', dim7: 'dim7', aug: 'aug',
}

export function loadBillboard(): BenchSong[] {
  if (!existsSync(ROOT)) return []
  const out: BenchSong[] = []

  for (const id of readdirSync(ROOT)) {
    const f = join(ROOT, id, 'salami_chords.txt')
    if (!existsSync(f)) continue
    const events: BenchEvent[] = []
    const gaps: string[] = []
    let title = id
    let artist: string | undefined
    let key = 'C'
    let measure = 0
    // The form (phase 86): section -1 until the first labelled line.
    let section = -1
    const names: string[] = []

    const lines = readFileSync(f, 'utf8').split('\n')
    for (let i = 0; i < lines.length; i++) {
      const meta = /^#\s*(title|artist|tonic):\s*(.*)$/.exec(lines[i])
      if (meta) {
        if (meta[1] === 'title') title = meta[2].trim()
        else if (meta[1] === 'artist') artist = meta[2].trim()
        else key = meta[2].trim() || key
        continue
      }
      if (lines[i].startsWith('#') || !lines[i].trim()) continue

      const parts = lines[i].split('\t')
      const start = Number(parts[0])
      const nextStart = Number((lines[i + 1] ?? '').split('\t')[0])
      const body = parts.slice(1).join('\t')
      const label = billboardLabel(body)
      if (label !== null) names[++section] = label
      const tokens = (body.match(/\|[^|]*\|?/g) ?? [])
        .flatMap((bar) => bar.replace(/\|/g, ' ').trim().split(/\s+/))
        .filter(Boolean)
      if (!tokens.length) continue
      if (section < 0) {
        section = 0
        names[0] = 'section'
      }

      const span =
        Number.isFinite(start) && Number.isFinite(nextStart) && nextStart > start
          ? (nextStart - start) / tokens.length
          : null

      tokens.forEach((token, j) => {
        // Kept explicitly: dropping them would shorten the timeline and shift
        // every duration that follows.
        if (token === 'N' || token === 'X') {
          events.push({
            symbol: null,
            numeral: token,
            key,
            measure: measure++,
            start: span !== null ? start + j * span : null,
            duration: span,
            section,
          })
          return
        }
        if (token === '.' || token === '*') return
        const [head, bass] = token.split('/')
        const [root, quality] = head.split(':')
        if (!/^[A-G][b#]?$/.test(root ?? '')) return
        const suffix = quality === undefined ? '' : QUALITY[quality]
        if (suffix === undefined) {
          gaps.push(`quality: ${quality}`)
          return
        }
        events.push({
          symbol: root + suffix + (bass ? '' : ''),
          numeral: token,
          key,
          measure: measure++,
          start: span !== null ? start + j * span : null,
          duration: span,
          section,
        })
      })
    }

    if (!events.length) continue
    const sectioned = new Set(events.filter((e) => e.symbol !== null).map((e) => e.section)).size > 1
    out.push({
      id,
      corpus: 'billboard',
      analyst: 'ddmal',
      title,
      events: sectioned ? events : events.map(({ section: _s, ...e }) => e),
      gaps,
      timed: events.some((e) => e.duration !== null),
      ...(artist !== undefined ? { artist } : {}),
      ...(sectioned ? { sectionNames: names.map((n) => n ?? 'section') } : {}),
    })
  }
  return out
}
