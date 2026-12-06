/**
 * English realiser (song-notes pilot, C3): the words for plan values, and a
 * frame renderer that records every value it inserts.
 *
 * A frame is text with `{name}` holes (`{Name}` capitalises). The realiser
 * never adds a note name, interval word or count of its own: each comes from
 * a binding built with theory/ in plan.ts (CONVENTIONS.md §7).
 */

import { readChord } from '../../theory/index.ts'
import { pc, pretty, signed } from '../../theory/pitch.ts'
import { countWord, directionWord, sizeWords } from '../../theory/words.en.ts'
import type { Sentence, Slot, TheoryValue } from '../types.ts'
import type { KeyLineFacts, PathValue, Words } from '../words.ts'
import { makeGlosser } from './gloss.ts'
import { renderWith } from './render.ts'

const ORDINAL = ['zeroth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth']
const SECTIONS = /^(intro|verse|pre-?chorus|chorus|bridge|outro|solo|interlude|refrain|hook|coda|tag|ending|breakdown|riff|instrumental|middle eight|post-?chorus)(\s+\d+)?$/i
const MODE_WORD: Record<string, string> = { ionian: 'major', aeolian: 'minor', dorian: 'Dorian', phrygian: 'Phrygian', lydian: 'Lydian', mixolydian: 'Mixolydian', locrian: 'Locrian' }

const DEGREE = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh']

/**
 * What a numeral names, said once per song (owner, 2026-09-29): "III, the
 * major chord built on the key's third note"; "V/vi, the chord that sets up
 * Em". Derived from the numeral alone, so it cannot disagree with it.
 */
function glossOf(numeral: string, target: string | null): string | null {
  const sec = /^(V7?|subV7?)\/(.+)$/.exec(numeral)
  if (sec) return target ? (sec[1].startsWith('sub') ? `the stand-in for the chord that sets up ${target}` : `the chord that sets up ${target}`) : null
  const m = /^([b#]?)(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(maj7|maj9|ø7|°7|°|\+|7|9|6|13)?(?:\/.*)?$/.exec(numeral)
  if (!m) return null
  const [, acc, roman, suffix = ''] = m
  const deg = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'].indexOf(roman.toUpperCase()) + 1
  if (deg === 1 && !acc && !suffix) return 'the home chord'
  const minor = roman === roman.toLowerCase()
  const quality =
    suffix === '°' || suffix === '°7' ? 'diminished' : suffix === 'ø7' ? 'half-diminished' : suffix === '+' ? 'augmented' : suffix === 'maj7' || suffix === 'maj9' ? 'major-seventh' : suffix === '7' || suffix === '9' || suffix === '13' ? (minor ? 'minor-seventh' : 'dominant-seventh') : minor ? 'minor' : 'major'
  const where = acc === 'b' ? `the lowered ${DEGREE[deg]} note` : acc === '#' ? `the raised ${DEGREE[deg]} note` : `the key's ${DEGREE[deg]} note`
  return `the ${quality} chord built on ${where}`
}

/**
 * Phase 85b, item 10: a spelling nobody says (F♭, C♭, E♯, B♯, any double
 * accidental) goes after the name everyone does: "E (spelled F♭)".
 */
const NATURAL = ['C', null, 'D', null, 'E', 'F', null, 'G', null, 'A', null, 'B']
const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
export function oddSpelling(n: string): string | null {
  const m = /^([A-G])(##|bb|#|b)?$/.exec(n.replace(/♯/g, '#').replace(/♭/g, 'b'))
  if (!m) return null
  const [, letter, acc = ''] = m
  if (!(acc.length === 2 || (acc === 'b' && (letter === 'F' || letter === 'C')) || (acc === '#' && (letter === 'E' || letter === 'B')))) return null
  const p = pc(n)
  return p === null ? null : (NATURAL[p] ?? SHARP[p])
}
const noteName = (n: string, chord?: string) => {
  const common = oddSpelling(n)
  return common ? `${common} (spelled ${pretty(n)}${chord ? ` in ${chord}` : ''})` : pretty(n)
}
/** A chord's or scale's own spelling stays; an odd one is named after the list, inside the same brackets. */
const spelledList = (ns: string[], sep: string) => {
  const odd = ns.filter((n) => oddSpelling(n))
  return `${ns.map((n) => pretty(n)).join(sep)}${odd.length ? `, ${odd.map((n) => `${pretty(n)} being ${oddSpelling(n)}`).join(', ')}` : ''}`
}

const list = (items: string[]) => (items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`)

const AFTER = /^(?:,|:| —)\s+the\b/
export const RUN_GLOSS: Record<string, string> = {
  'ii, V, I': 'the two-chord run-up to the home chord',
  'I, IV and V': "the chords on the key's first, fourth and fifth notes",
  'IV to I': "the chord on the key's fourth note going to the home chord",
  'iv to I': "the minor chord on the key's fourth note going to the home chord",
  'iv to i': "the chord on the key's fourth note going to the home chord",
  'IV to i': "the major chord on the key's fourth note going to the home chord",
}
/** Members a run's gloss also explains. */
export const RUN_MEMBERS: Record<string, string[]> = { 'I, IV and V': ['I', 'IV', 'V'], 'IV to I': ['IV', 'I'], 'iv to I': ['iv', 'I'], 'iv to i': ['iv', 'i'], 'IV to i': ['IV', 'i'] }
const glosser = makeGlosser({
  sep: ', and |, | and | to ',
  runs: RUN_GLOSS,
  members: RUN_MEMBERS,
  after: AFTER,
  glossOf,
  adjust: (g, before) => (/\b(major|minor)\s$/.test(before) ? g.replace(/^the (?:major|minor) chord/, 'the chord') : g),
})
/** The checker reads English glosses with the same rules (phase 85b, E7). */
export const GLOSSED_AFTER = AFTER
export const NUMERAL_RUN = glosser.RUN
export const runMembers = glosser.members

const MODE_NAME = (mode: string) => MODE_WORD[mode] ?? mode

/** "D on G, up to D♯ on B, …, and down to D when G returns", every note and direction recorded. */
function pathText(v: PathValue, inserted: TheoryValue[]): string {
  const parts: string[] = []
  v.steps.forEach((s, i) => {
    const note = noteName(s.note)
    inserted.push({ kind: 'note', value: { note: s.note, chord: s.chord }, text: note })
    if (i === 0) {
      parts.push(`${note} on ${s.chord}`)
      return
    }
    const prev = v.steps[i - 1]
    const dir = directionWord(signed(prev.note, s.note))
    inserted.push({ kind: 'direction', value: { from: prev.note, to: s.note, semitones: signed(prev.note, s.note) }, text: dir })
    const last = i === v.steps.length - 1
    parts.push(last && v.closed ? `${dir} to ${note} when ${s.chord} returns` : `${dir} to ${note} on ${s.chord}`)
  })
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}` : parts[0]
}

const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
const lowerFirst = (t: string) => {
  const w = /^[^\s,(:;]+/.exec(t)?.[0] ?? ''
  return /^[A-Z][a-z]{2,}$/.test(w) && readChord(w).kind !== 'chord' ? t.charAt(0).toLowerCase() + t.slice(1) : t
}
const sectionWords = (name: string) => {
  const n = name.trim()
  if (!n || /^song$/i.test(n)) return 'the song'
  const m = SECTIONS.exec(n)
  if (!m) return `the part marked “${n}”`
  // Phase 85b, item 7: the chart's own label — "verse 2", never "the verse" for a numbered one.
  const base = m[1].toLowerCase().replace(/^pre-?chorus$/, 'pre-chorus').replace(/^post-?chorus$/, 'post-chorus')
  return m[2] ? `${base} ${m[2].trim()}` : `the ${base}`
}

function keyLineText(k: KeyLineFacts): string {
  const key = `${pretty(k.tonic)} ${MODE_NAME(k.mode)}`
  const r = k.reason
  const reason =
    r.kind === 'colour'
      ? `the ${r.symbol} (${r.numeral.replace(/(^|\/)b/g, '$1♭').replace(/(^|\/)#/g, '$1♯')}) is the chord that gives the mode its colour`
      : r.kind === 'cadence'
        ? `most sections come to rest on ${r.tonic}`
        : r.kind === 'tonic'
          ? `${r.tonic} is the chord it keeps coming back to`
          : 'no other key fits the chords better'
  const ru = k.runnerUp
  const dissent = !ru ? '' : k.samePitches ? `; seen from ${pretty(ru.tonic)} it also reads as ${pretty(ru.tonic)} ${MODE_NAME(ru.mode)}, the same notes` : `; ${pretty(ru.tonic)} ${MODE_NAME(ru.mode)} is a close second`
  return `The song reads as ${key}: ${reason}${dissent}.`
}

export const en: Words = {
  lang: 'en',
  gap: ' ',
  note: (n, chord) => noteName(n, chord),
  notes: (ns) => list(ns.map((n) => noteName(n))),
  interval: (s) => sizeWords(s),
  direction: (s) => directionWord(s),
  count: (n) => countWord(n),
  ordinal: (n) => ORDINAL[n] ?? `${n}th`,
  numeral: (n) => n.replace(/(^|\/)b/g, '$1♭').replace(/(^|\/)#/g, '$1♯'),
  chord: (s) => s,
  chords: (ss) => list(ss),
  section: sectionWords,
  key: (tonic, mode) => `${pretty(tonic)} ${MODE_WORD[mode] ?? mode}`,
  scale: (name) => {
    const [tonic, ...rest] = name.split(/\s+/)
    const mode = rest.join(' ').toLowerCase()
    return `${pretty(tonic)} ${MODE_WORD[mode] ?? mode}`
  },
  position: (p, section) => {
    // "of the second chorus" when the name comes round more than once.
    const where = p.occurrences > 1 ? section.replace(/^the /, `the ${ORDINAL[p.occurrence] ?? `${p.occurrence}th`} `) : section
    // Review A11: edge phrasings where they are true, ordinals otherwise.
    if (p.sectionEnd && p.count > 1 && p.nextSection) return `the last chord before ${p.nextSection}`
    if (p.sectionEnd && p.count > 1) return `the last chord of ${where}`
    if (p.count >= 8 && p.nth * 4 > p.count * 3) return `late in ${where}`
    return `the ${ORDINAL[p.nth] ?? `${p.nth}th`} chord of ${where}`
  },
  steps: (n, dir) => `${countWord(n)} step${n === 1 ? '' : 's'} ${dir}`,
  tones: (ns) => spelledList(ns, '-'),
  scaleNotes: (ns) => spelledList(ns, ' '),
  gloss: (numeral, target) => glossOf(numeral, target ?? null),
  outsideDetail: (items) => {
    const an = (n: string) => (/^[AEF]/.test(n) ? 'an' : 'a')
    const parts = items.map((x, i) => {
      const notes = x.outside.map((n) => `${an(oddSpelling(n) ?? n)} ${noteName(n)}`)
      const brings = notes.length === 1 ? notes[0] : list(notes)
      return `${x.chord} (${spelledList(x.notes, '-')}) ${i === 0 ? 'brings ' : ''}${brings}`
    })
    const n = items.reduce((k, x) => k + x.outside.length, 0)
    const tail = n === 1 ? 'which the key doesn\'t have' : n === 2 ? 'neither of which the key has' : 'none of which the key has'
    return `${list(parts)}, ${tail}`
  },
  riseFall: (ups, downs, semis) =>
    semis
      ? `${countWord(ups)} half-step${ups === 1 ? '' : 's'} up, then ${countWord(downs)} back down`
      : `up ${countWord(ups)} step${ups === 1 ? '' : 's'}, then down ${countWord(downs)}`,
  cadence: (k) => `a ${k} cadence`,
  list,
  side: (semitones) => (semitones > 0 ? 'below' : 'above'),
  theKey: 'the key',
  sectionAt: (phrase, occurrence, occurrences) => (occurrences > 1 && phrase.startsWith('the ') ? phrase.replace(/^the /, `the ${ORDINAL[occurrence] ?? `${occurrence}th`} `) : phrase),
  path: pathText,
  agree: (text) =>
    // Review A5: a count agrees with its noun — "one chord", "no chords" — whatever the frame wrote.
    text
      .replace(/\b([Oo]ne) (chord|note|semitone|step|time|section)s\b/g, '$1 $2')
      // …and a verb after "one" or "one of them" takes its singular form: "one brings", "one of them steps".
      .replace(/\b([Oo]ne(?: of them)?) (bring|leave|sit|come|fall|carry|belong)\b/g, (_, a: string, v: string) => `${a} ${v === 'carry' ? 'carries' : `${v}s`}`)
      // "step" is a verb only as "step outside"; "one step" is a noun.
      .replace(/\b([Oo]ne(?: of them)?) step outside\b/g, '$1 steps outside')
      .replace(/\b([Zz])ero (chord|note)s?\b/g, (_, z: string, n: string) => `${z === 'Z' ? 'N' : 'n'}o ${n}s`),
  capital,
  lowerFirst,
  glossNumerals: glosser.glossNumerals,
  keyLine: keyLineText,
  convention: 'The lines here are traced through the chord tones; the chart does not say how the chords are played.',
  drawer: (written, text) => `Here in ${sectionWords(written).replace(/^the part marked /, '')}, ${lowerFirst(text)}`,
  pathLead: (written, text) => `In ${sectionWords(written)}, ${lowerFirst(text)}`,
  songLine: ({ chords, numerals, times, roles }) => {
    const main = `The song keeps coming back to one progression: ${chords.join('–')} (${numerals.join('–')}), ${countWord(times)} times in all.`
    return roles.length ? `${main} ${roles.map((r) => `${r.chord} is ${r.role}`).join('; ')}.` : main
  },
  role: (fn, degree) =>
    fn === 'tonic' ? (degree === 1 ? 'home base, where the key rests' : 'a stand-in for home, close enough to rest on')
      : fn === 'subdominant' ? 'a step away from home, the chord that opens the phrase out'
        : fn === 'dominant' ? 'the chord that pulls back toward home'
          : null,
}

/** English rendering, for callers that predate phase 92 (calib, tests). */
export function render(frame: string, slots: Slot[], slotIds: number[], entry: string): Sentence | null {
  return renderWith(en, frame, slots, slotIds, entry)
}

/** Every phrase the realiser can produce for sizes, directions and counts: the checker's vocabulary. */
export const VOCAB = { sizes: [1, 2, 3, 4, 5, 6].map(sizeWords), counts: Array.from({ length: 13 }, (_, i) => countWord(i)) }

