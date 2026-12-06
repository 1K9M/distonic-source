import { Chord, ChordType } from 'tonal'
import type { Line, ParsedChord, Section, Song } from './types'

/**
 * Chord-sheet parser for the two formats people actually paste:
 *
 *   Ultimate Guitar   chord line above a lyric line, aligned by column
 *   ChordPro          [C]inline brackets inside the lyric
 *
 * Both collapse to the same shape: a lyric string plus chords carrying the
 * character offset they sit above. Offsets survive so the ribbon can show the
 * word a chord lands on without re-deriving alignment.
 */

// ------------------------------------------------------------ chord regex ---

/** Every suffix tonal recognises, so "Bad" fails but "Bsus4" passes. */
const SUFFIXES: Set<string> = (() => {
  const s = new Set<string>([''])
  for (const t of ChordType.all()) for (const a of t.aliases) s.add(a)
  // `o` (dim) and `h` (half-dim) collide with English words — "Do", "Ah".
  // Nobody writes them bare in a chord sheet; ° / dim / m7b5 are the norm.
  s.delete('o')
  s.delete('h')
  return s
})()

const SUFFIX_LOWER: Set<string> = new Set([...SUFFIXES].map((s) => s.toLowerCase()))

/** `N.C.`, `NC`, `n.c.` — "no chord". A marker, not harmony. */
const NO_CHORD_RE = /^n\.?c\.?$/i

export function isNoChord(token: string): boolean {
  return NO_CHORD_RE.test(token.trim())
}

const ROOT = String.raw`[A-G](?:#{1,2}|b{1,2})?`
const ROOT_ONLY_RE = new RegExp(String.raw`^${ROOT}$`)
const CHORD_RE = new RegExp(String.raw`^(${ROOT})(.*)$`)

function knownSuffix(suffix: string): boolean {
  return SUFFIXES.has(suffix) || SUFFIX_LOWER.has(suffix.toLowerCase())
}

/**
 * True if `token` is a chord symbol and not an English word.
 *
 * The suffix is checked against tonal's own alias table rather than a loose
 * character class, which is what keeps "Bad" and "Cage" out of chord lines.
 * The slash is only treated as a bass separator when what follows is a note —
 * otherwise "C6/9" would be read as a C6 over a 9.
 */
export function isChordSymbol(token: string): boolean {
  const t = token.trim()
  if (!t || t.length > 12) return false
  if (NO_CHORD_RE.test(t)) return true

  const slash = t.lastIndexOf('/')
  const candidates =
    slash > 0 && ROOT_ONLY_RE.test(t.slice(slash + 1)) ? [t, t.slice(0, slash)] : [t]

  for (const c of candidates) {
    const m = CHORD_RE.exec(c)
    if (m && knownSuffix(m[2] ?? '')) return !Chord.get(t).empty
  }
  return false
}

/** Normalise a written symbol into something tonal parses cleanly. */
export function normaliseSymbol(symbol: string): string {
  return symbol.replace(/[Δ∆]/g, 'maj7').replace(/[–—]/g, '-').trim()
}

// ------------------------------------------------------------ line kinds ---

const SECTION_RE = /^\s*[[({]?\s*((?:pre[-\s]?)?(?:verse|chorus|bridge|intro|outro|solo|riff|breakdown|interlude|refrain|hook|pre-chorus|instrumental|coda|tag|ending|part|section)[^\]})]*)\s*[\])}]?\s*:?\s*$/i

const CHORDPRO_DIRECTIVE = /^\s*\{\s*([a-z_]+)\s*:?\s*([^}]*)\}\s*$/i

/**
 * Bar lines, repeat marks and count-ins are structure, not chords.
 *
 * The parenthesised and tilde forms were missing, so a perfectly ordinary
 * chord line ending in "(2x)" or "~" failed to be one — and then had nowhere
 * to go but the lyric row.
 */
const NOISE_RE =
  /^(\|+|:\|+|\|+:|x\d+|\d+x|%|\/+|-+|=+|~+|\*+|\(\s*(?:x?\d+x?|repeat|rpt|riff|hold|let ring|ring)\s*\)|\(\s*\d+\s*\))$/i

/**
 * Tablature, not words. Six-string tab lines are common in the same paste and
 * have no business in a lyric row.
 */
const TAB_RE = /^\s*[eBGDAEbgda]?\s*[|:][-—\d|hpb/\\~x*() ]*$/

/**
 * Does this line read as words rather than as music?
 *
 * Used only to decide whether a line with no chords of its own is a lyric
 * carrying on from the line above. A chord line the classifier failed to
 * recognise is still not a lyric, and printing its chord names as though they
 * were sung is worse than dropping it.
 */
export function looksLikeLyric(line: string): boolean {
  const t = line.trim()
  if (!t) return false
  if (TAB_RE.test(t)) return false
  const tokens = tokenise(t).filter((x) => !NOISE_RE.test(x.text))
  if (tokens.length === 0) return false
  const musical = tokens.filter((x) => isChordSymbol(stripTrailingPunct(x.text))).length
  return musical * 2 < tokens.length
}

function tokenise(line: string): { text: string; index: number }[] {
  const out: { text: string; index: number }[] = []
  const re = /\S+/g
  let m: RegExpExecArray | null
  while ((m = re.exec(line)) !== null) out.push({ text: m[0], index: m.index })
  return out
}

/**
 * A chord line is one where every non-noise token is a chord and at least one
 * chord is present. Bar lines are stripped first so "| Am | F |" qualifies.
 */
export function isChordLine(line: string): boolean {
  if (/\[[^\]]+\]/.test(line) && !/^\s*\[[^\]]+\]\s*$/.test(line)) return false
  const tokens = tokenise(line).filter((t) => !NOISE_RE.test(t.text))
  if (tokens.length === 0) return false
  return tokens.every((t) => isChordSymbol(stripTrailingPunct(t.text)))
}

function stripTrailingPunct(t: string): string {
  // N.C. ends in a full stop that is part of the token, not punctuation.
  if (NO_CHORD_RE.test(t)) return t
  return t.replace(/[,;.]+$/, '').replace(/^\(+|\)+$/g, '')
}

// ---------------------------------------------------------------- parsing ---

export function parseSong(input: string): Song {
  const raw = input.replace(/\r\n?/g, '\n').split('\n')
  const warnings: string[] = []
  const sections: Section[] = []
  let title: string | undefined

  let current: Section = { name: 'Song', lines: [] }
  let currentIsImplicit = true

  const pushSection = () => {
    if (current.lines.length === 0) return
    // A "Capo 2nd fret" or "Tuning: Eb" preamble sitting above the first real
    // header would otherwise become a phantom chordless section and shift every
    // index after it. Named sections are kept even when chordless — they may be
    // carrying lyric lines — but an unnamed lead-in with no harmony is noise.
    if (currentIsImplicit && !current.lines.some((l) => l.chords.length > 0)) return
    sections.push(current)
  }
  const startSection = (name: string) => {
    pushSection()
    current = { name, lines: [] }
    currentIsImplicit = false
  }

  for (let i = 0; i < raw.length; i++) {
    const line = raw[i]
    const trimmed = line.trim()

    if (trimmed === '') continue

    // --- ChordPro directives -------------------------------------------
    const dir = CHORDPRO_DIRECTIVE.exec(trimmed)
    if (dir) {
      const [, key, value] = dir
      const k = key.toLowerCase()
      if (k === 'title' || k === 't') title = value.trim()
      else if (k === 'soc' || k === 'start_of_chorus') startSection('Chorus')
      else if (k === 'sov' || k === 'start_of_verse') startSection('Verse')
      else if (k === 'sob' || k === 'start_of_bridge') startSection('Bridge')
      else if (k.startsWith('eo')) {
        /* end_of_* — next content opens a fresh implicit section */
        pushSection()
        current = { name: 'Song', lines: [] }
        currentIsImplicit = true
      }
      continue
    }

    // --- section headers -------------------------------------------------
    // A bracketed line is a header unless it's a lone ChordPro chord, e.g. [C].
    const bracketOnly = /^\[([^\]]+)\]$/.exec(trimmed)
    if (bracketOnly && !isChordSymbol(bracketOnly[1])) {
      startSection(tidyName(bracketOnly[1]))
      continue
    }
    if (!bracketOnly && SECTION_RE.test(trimmed) && !isChordLine(trimmed)) {
      startSection(tidyName(trimmed.replace(/^[[({]|[\])}]$/g, '').replace(/:$/, '')))
      continue
    }

    // --- ChordPro inline -------------------------------------------------
    if (/\[[^\]]+\]/.test(line)) {
      current.lines.push(parseChordPro(line))
      continue
    }

    // --- Ultimate Guitar: chord line, optionally over a lyric line -------
    if (isChordLine(line)) {
      const chords = chordsFromColumns(line)
      const next = raw[i + 1]
      const nextIsLyric =
        next !== undefined && next.trim() !== '' && !isChordLine(next) && !isStructural(next)
      if (nextIsLyric) {
        current.lines.push({ lyric: next.replace(/\s+$/, ''), chords })
        i++
      } else {
        current.lines.push({ lyric: '', chords })
      }
      continue
    }

    // --- plain lyric (or something we couldn't read) ---------------------
    if (looksLikeLyric(trimmed)) {
      /*
        Chords squeezed onto a lyric line.

        Real sheets do this — `G#  Far above the world` — and the line reads as
        a lyric because one token in five is a chord. The chord is then lost
        twice over: never emitted as a chord, and printed inside the words, so
        the reader sees it sitting in the middle of a sentence.

        The first version of this rescued a *leading* chord only, and only one,
        and refused single-character symbols so that a line opening "A day in
        the life" was not decapitated. That left five shapes broken — a chord
        at the end of the line, in the middle, two of them, and every one of
        `C` `D` `E` `F` `G`, which are the commonest chords there are.

        The signal that actually separates a chord from a word is neither
        position nor length: it is the gap. A sheet spaces a chord away from
        the words it sits over, so a chord token is one flanked by two or more
        spaces (or by the ends of the line) on both sides. Prose does not do
        that, which is why "A day in the life" keeps its A — one space after it
        is not a gap. The symbol must also validate exactly, with no trailing
        punctuation, because `Am,` is a word in a sentence and `Am` is a chord.
      */
      const spaced = tokenise(line).filter((t) => {
        if (!isChordSymbol(t.text)) return false
        const end = t.index + t.text.length
        const gapBefore = t.index === 0 || /\s\s$/.test(line.slice(0, t.index))
        const gapAfter = end >= line.length || /^\s\s/.test(line.slice(end))
        return gapBefore && gapAfter
      })
      const words = tokenise(line).filter((t) => !NOISE_RE.test(t.text)).length
      if (spaced.length > 0 && spaced.length < words) {
        /*
          Blanked in place rather than cut out, so every column downstream still
          means what it meant: `lyricFragment` finds the words under a chord by
          counting characters, and closing the gap would slide them.
        */
        let lyric = line
        for (const t of spaced) {
          lyric =
            lyric.slice(0, t.index) + ' '.repeat(t.text.length) + lyric.slice(t.index + t.text.length)
        }
        current.lines.push({
          lyric: lyric.replace(/\s+$/, ''),
          chords: spaced.map((t) => ({ symbol: t.text, charIndex: t.index })),
        })
        continue
      }
      current.lines.push({ lyric: line.replace(/\s+$/, ''), chords: [] })
    } else {
      warnings.push(`Line ${i + 1}: could not classify — ${trimmed.slice(0, 48)}`)
      current.lines.push({ lyric: line.replace(/\s+$/, ''), chords: [] })
    }
  }

  pushSection()

  if (sections.length === 0) {
    return { title, sections: [], warnings: [...warnings, 'No content found.'] }
  }
  if (sections.length === 1 && currentIsImplicit) sections[0].name = 'Song'

  return { title, sections, warnings }
}

/**
 * A section header on its own line — `[Chorus]`, `Verse 1:`, `(Bridge)` —
 * by the same rule the parser uses to start a section. The gallery's strict
 * validator (phase 71) needs exactly this test and nothing looser.
 */
export function isSectionHeader(line: string): boolean {
  const t = line.trim()
  const bracketOnly = /^\[([^\]]+)\]$/.exec(t)
  if (bracketOnly) return !isChordSymbol(bracketOnly[1])
  return SECTION_RE.test(t) && !isChordLine(t)
}

function isStructural(line: string): boolean {
  const t = line.trim()
  return CHORDPRO_DIRECTIVE.test(t) || /^\[[^\]]+\]$/.test(t) || SECTION_RE.test(t)
}

function tidyName(n: string): string {
  const s = n.trim().replace(/\s+/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** Chord tokens in a UG chord line, keyed by the column they start at. */
function chordsFromColumns(line: string): ParsedChord[] {
  const out: ParsedChord[] = []
  for (const tok of tokenise(line)) {
    if (NOISE_RE.test(tok.text)) continue
    const sym = stripTrailingPunct(tok.text)
    if (!isChordSymbol(sym)) continue
    out.push({ symbol: sym, charIndex: tok.index })
  }
  return out
}

/** `[Am]morning [F]light` -> lyric "morning light" with offsets 0 and 8. */
function parseChordPro(line: string): Line {
  let lyric = ''
  const chords: ParsedChord[] = []
  const re = /\[([^\]]*)\]|([^[]+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(line)) !== null) {
    if (m[1] !== undefined) {
      const sym = m[1].trim()
      if (sym && isChordSymbol(sym)) chords.push({ symbol: sym, charIndex: lyric.length })
    } else {
      lyric += m[2]
    }
  }
  return { lyric: lyric.replace(/\s+$/, ''), chords }
}

// ------------------------------------------------------------- flattening ---

export interface ChordOccurrence {
  symbol: string
  sectionIndex: number
  lineIndex: number
  chordIndex: number
  /** Index across the whole song, 0-based. */
  ordinal: number
  isSectionStart: boolean
  isSectionEnd: boolean
  isSongStart: boolean
  isSongEnd: boolean
  /** The words this chord sits over, for the ribbon. */
  lyricFragment: string
  sectionName: string
  /**
   * Roughly how long this chord sounds, relative to the song's median.
   *
   * Chord sheets encode duration in column spacing — a chord with eight
   * blank columns after it holds twice as long as one with four. That is
   * approximate and it is the only durational signal a chord sheet carries,
   * so key detection uses it rather than treating a passing chord and a
   * four-bar tonic as equal evidence.
   */
  durationHint: number
  /**
   * The song's form, where it is known independently of the scoring sections.
   *
   * The benchmark scores every corpus song as one section (so its numbers stay
   * comparable across phases) but the annotators wrote down verses and
   * choruses; they travel here, with `sectionName`. Absent for a pasted sheet,
   * whose form is `sectionIndex` itself. Read through `formIndex()` in key.ts.
   */
  formSection?: number
}

/**
 * Every chord in playing order, tagged with the structural weight it carries.
 *
 * `N.C.` survives parsing so nothing the user typed is lost, but it is dropped
 * here: it is by definition the absence of a chord, and letting it through
 * would put a phantom block on the ribbon and a phantom vote in key detection.
 */
export function flattenChords(song: Song): ChordOccurrence[] {
  const out: ChordOccurrence[] = []
  const rawSpans: number[] = []
  song.sections.forEach((section, sectionIndex) => {
    const startOrdinal = out.length
    /** Columns of the last line that actually carried chords. */
    let lastLineChords: { outIndex: number; charIndex: number }[] = []
    section.lines.forEach((line, lineIndex) => {
      const beforeLine = out.length
      const emittedAt: number[] = []
      line.chords.forEach((chord, chordIndex) => {
        if (isNoChord(chord.symbol)) return
        /**
         * The next chord that will actually be emitted.
         *
         * `N.C.` is dropped from the output, so ending a fragment at one threw
         * away every word between it and the chord after it.
         */
        const next = line.chords.slice(chordIndex + 1).find((c) => !isNoChord(c.symbol))
        /**
         * The first chord of a line takes the words from the start of the line.
         *
         * A chord rarely sits over the first word — there is usually a pickup —
         * and slicing from the chord's own column silently dropped everything
         * before it. On a sheet where the first chord lands on the third word,
         * that is the first two words of every line, gone.
         */
        const from = out.length === beforeLine ? 0 : wordStart(line.lyric, chord.charIndex)
        const fragment = line.lyric
          ? line.lyric
              .slice(from, next ? wordStart(line.lyric, next.charIndex) : undefined)
              .trim()
          : ''
        const end = next
          ? next.charIndex
          : Math.max(line.lyric.length, chord.charIndex + MEDIAN_FALLBACK_SPAN)
        rawSpans.push(Math.max(1, end - chord.charIndex))
        emittedAt.push(chord.charIndex)
        out.push({
          symbol: chord.symbol,
          sectionIndex,
          lineIndex,
          chordIndex,
          ordinal: out.length,
          isSectionStart: false,
          isSectionEnd: false,
          isSongStart: false,
          isSongEnd: false,
          lyricFragment: fragment,
          sectionName: section.name,
          durationHint: 1,
        })
      })
      /**
       * A lyric line with no chord line above it.
       *
       * Emitting nothing for it dropped the whole line, which is common
       * wherever a phrase carries on without a chord change. Piling it onto
       * the last chord instead is not much better: one cell then holds a whole
       * line of words and the rest of the row is empty.
       *
       * So it is cut by the *previous* chord line's columns and each piece
       * appended to the chord above it. A sheet is a grid, and a continuation
       * line is sung against the same grid.
       */
      if (out.length === beforeLine && looksLikeLyric(line.lyric)) {
        if (lastLineChords.length > 0) {
          lastLineChords.forEach((c, i) => {
            const after = lastLineChords[i + 1]
            const piece = line.lyric
              .slice(
                i === 0 ? 0 : wordStart(line.lyric, c.charIndex),
                after ? wordStart(line.lyric, after.charIndex) : undefined,
              )
              .trim()
            if (!piece) return
            const target = out[c.outIndex]
            target.lyricFragment = [target.lyricFragment, piece].filter(Boolean).join(' ')
          })
        } else if (out.length > 0) {
          const prev = out[out.length - 1]
          prev.lyricFragment = [prev.lyricFragment, line.lyric.trim()].filter(Boolean).join(' ')
        }
      } else if (out.length > beforeLine) {
        lastLineChords = out
          .slice(beforeLine)
          .map((_, i) => ({ outIndex: beforeLine + i, charIndex: emittedAt[i] }))
      }
    })
    if (out.length > startOrdinal) {
      out[startOrdinal].isSectionStart = true
      out[out.length - 1].isSectionEnd = true
    }
  })
  if (out.length > 0) {
    out[0].isSongStart = true
    out[out.length - 1].isSongEnd = true
  }

  // Normalise against the median rather than the mean: one absurdly wide gap
  // (a chord line trailing off past a long lyric) should not shrink everything
  // else. Clamped, because this is an approximation and a bad guess should
  // nudge the scoring, not dominate it.
  const sorted = [...rawSpans].sort((a, b) => a - b)
  const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 1
  out.forEach((o, i) => {
    o.durationHint = clamp(rawSpans[i] / (median || 1), 0.4, 2.5)
  })

  return out
}

/**
 * Where the word under a chord actually begins.
 *
 * Chord columns land wherever the syllable is, which is routinely inside a
 * word: a chord over the "do" of "dolor" sliced the line at that column and
 * produced `Lorem ipsum dol` / `or sit amet`. Cutting a lyric mid-word is the
 * one thing this column must not do, and no amount of CSS fixes it because the
 * string was already wrong.
 *
 * A chord that lands inside a word belongs to that whole word — that is how a
 * singer reads it — so the boundary moves back to the start of it.
 */
function wordStart(lyric: string, index: number): number {
  let i = Math.min(index, lyric.length)
  while (i > 0 && !/\s/.test(lyric[i - 1]) && !/\s/.test(lyric[i] ?? ' ')) i -= 1
  return i
}

const MEDIAN_FALLBACK_SPAN = 4

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n))
}
