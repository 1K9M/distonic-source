/**
 * McGill Billboard (SALAMI) -> the internal representation.
 *
 * Developer tooling. Runs on a developer machine over a CC0 research corpus of
 * chord annotations; it never touches user content and is not part of the
 * shipped bundle. See LEGAL.md, "The line between the app and its tooling".
 *
 * The corpus writes chords as `root:quality`, with `/n` for a degree-numbered
 * inversion, `N` for no chord, `.` to repeat the previous chord, and `|` for
 * bar lines. Ground truth is `# tonic:` lines, which may appear more than once
 * — 83 of the 890 songs modulate, and those are the interesting ones.
 */

import { Note } from 'tonal'

export interface CorpusSection {
  label: string
  /** Chord symbols in our own notation, in order. */
  chords: string[]
}

export interface CorpusSong {
  id: string
  title: string
  artist: string
  /** Declared tonics in order of appearance. More than one means it modulates. */
  tonics: string[]
  sections: CorpusSection[]
  /** Corpus constructs we could not express. Reported, never silently coerced. */
  gaps: string[]
}

/**
 * Corpus quality -> our chord suffix.
 *
 * Covers the vocabulary by frequency; the long tail falls through to `gaps` so
 * coverage is measured rather than assumed. Note `1` and `5`: the corpus uses
 * them for a bare root and a power chord, which is exactly the no-third case
 * this project refuses to guess about, so they map to `5` and stay uncertain.
 */
const QUALITY: Record<string, string> = {
  maj: '', min: 'm', 7: '7', min7: 'm7', maj7: 'maj7',
  5: '5', 1: '5',
  'maj(9)': 'add9', sus4: 'sus4', maj6: '6',
  'sus4(b7,9)': '9sus4', 'sus4(b7)': '7sus4',
  min9: 'm9', '7(#9)': '7#9', maj9: 'maj9', 9: '9', 11: '11', 13: '13',
  sus2: 'sus2', '5(b7)': '7no5', dim: 'dim', min6: 'm6', min11: 'm11',
  'maj6(9)': '6/9', hdim7: 'm7b5', 'sus4(9)': 'sus4add9', '7(b9)': '7b9',
  'min(9)': 'madd9', 'aug(b7)': '7#5', 'min7(11)': 'm11',
  dim7: 'dim7', aug: 'aug', minmaj7: 'mMaj7', 'min(b6)': 'm',
  '7(#11)': '7#11', '7(b13)': '7b13', 'maj(11)': 'add11',
}

/** `5` in the corpus is a power chord; degree-numbered bass needs the scale. */
const DEGREE_SEMITONES: Record<string, number> = {
  '1': 0, 'b2': 1, '2': 2, 'b3': 3, '3': 4, '4': 5,
  'b5': 6, '5': 7, 'b6': 8, '6': 9, 'b7': 10, '7': 11, '9': 2, '11': 5, '13': 9,
}

function convertChord(token: string, gaps: string[]): string | null {
  if (token === 'N' || token === '&pause' || token === '*') return null
  const [head, bass] = token.split('/')
  const [root, quality] = head.split(':')
  if (!root || !/^[A-G][b#]?$/.test(root)) {
    gaps.push(`root: ${token}`)
    return null
  }
  if (quality === undefined) return root
  const suffix = QUALITY[quality]
  if (suffix === undefined) {
    gaps.push(`quality: ${quality}`)
    return null
  }
  let symbol = root + suffix
  if (bass !== undefined) {
    const semis = DEGREE_SEMITONES[bass]
    if (semis === undefined) {
      gaps.push(`inversion: /${bass}`)
    } else if (semis !== 0) {
      // The corpus numbers the bass by scale degree; we name it as a note.
      const bassNote = Note.transpose(root, Note.fromMidi(60 + semis) ? intervalFor(semis) : '1P')
      if (bassNote) symbol += `/${Note.pitchClass(bassNote)}`
    }
  }
  return symbol
}

const INTERVALS = ['1P','2m','2M','3m','3M','4P','5d','5P','6m','6M','7m','7M']
function intervalFor(semis: number): string {
  return INTERVALS[semis] ?? '1P'
}

export function parseCorpusSong(id: string, text: string): CorpusSong {
  const gaps: string[] = []
  const lines = text.split('\n')
  let title = ''
  let artist = ''
  const tonics: string[] = []
  const sections: CorpusSection[] = []
  let current: CorpusSection | null = null
  let previous: string | null = null

  for (const line of lines) {
    const meta = /^#\s*(title|artist|tonic):\s*(.*)$/.exec(line)
    if (meta) {
      const [, key, value] = meta
      const v = value.trim()
      if (key === 'title') title = v
      else if (key === 'artist') artist = v
      else if (v && tonics[tonics.length - 1] !== v) tonics.push(v)
      continue
    }
    if (line.startsWith('#') || line.trim() === '') continue

    // <time> \t [<letter>,] [<label>,] | bars | , (instrument)
    const body = line.split('\t').slice(1).join('\t')
    if (!body) continue

    const labelMatch = /^\s*(?:[A-Z]'*\s*,\s*)?([a-z][a-z\- ]*)\s*,/.exec(body)
    if (labelMatch) {
      current = { label: labelMatch[1].trim(), chords: [] }
      sections.push(current)
    }
    if (!current) {
      current = { label: 'song', chords: [] }
      sections.push(current)
    }

    for (const bar of body.match(/\|[^|]*\|?/g) ?? []) {
      for (const token of bar.replace(/\|/g, ' ').trim().split(/\s+/)) {
        if (!token) continue
        if (token === '.') {
          if (previous) current.chords.push(previous)
          continue
        }
        if (!/^[A-GN]/.test(token)) continue
        const symbol = convertChord(token, gaps)
        if (symbol) {
          current.chords.push(symbol)
          previous = symbol
        } else {
          previous = null
        }
      }
    }
  }

  return {
    id,
    title,
    artist,
    tonics,
    sections: sections.filter((s) => s.chords.length > 0),
    gaps,
  }
}

/** Render a corpus song as a chord sheet our own parser consumes. */
export function toChordSheet(song: CorpusSong): string {
  const out: string[] = []
  song.sections.forEach((s, i) => {
    out.push(`[${s.label} ${i + 1}]`)
    // Four chords a line, so section-edge weighting sees realistic phrases.
    for (let j = 0; j < s.chords.length; j += 4) {
      out.push(s.chords.slice(j, j + 4).join('   '))
    }
    out.push('')
  })
  return out.join('\n')
}
