/**
 * French, Spanish and Portuguese realisers (phase 92): one shape, three
 * tables. Notes are named in solfège, as the app names them in these
 * languages (Ré♯, Si♭); chord symbols follow the page's setting — letters, or
 * the root in solfège (Lam7, Fa#) — so the notes and the chart agree. Section
 * names come from the chart's English labels, with their article; the
 * contractions a hole cannot promise ("de le couplet") are fixed after
 * rendering. Every value is still one the plan computed with theory/.
 */
import { chordName, keyLabel, noteName as solfege } from '../../i18n/notes.ts'
import type { Locale } from '../../i18n/locale.ts'
import { readChord } from '../../theory/index.ts'
import { pc, pretty, signed } from '../../theory/pitch.ts'
import type { TheoryValue } from '../types.ts'
import type { KeyLineFacts, PathValue, Words } from '../words.ts'
import { makeGlosser } from './gloss.ts'

export interface RomanceTable {
  lang: Locale
  and: string
  /** 1 → "un demi-ton", 2 → "un ton", 6 → "un triton", n → "trois demi-tons". */
  size: (n: number) => string
  /** Direction after a size: "plus haut" / "plus bas". */
  direction: (up: boolean) => string
  /** Which side of its target: "sous" / "au-dessus de". */
  side: (below: boolean) => string
  counts: string[]
  ordinals: string[]
  /** Chart label → [phrase with article, ordinal form for "the second X" or null]. */
  sections: Record<string, { the: string; nth: (ord: string) => string; bare: string }>
  part: (name: string) => string
  song: string
  theKey: string
  modes: Record<string, string>
  /** "Mi (écrit Fa♭)", "Mi (écrit Fa♭ dans Dbm)". */
  spelled: (common: string, spelling: string, chord?: string) => string
  /** "Fa♭ étant Mi", for a chord's own list. */
  being: (spelling: string, common: string) => string
  outsideDetail: (parts: string[], n: number) => string
  brings: (notes: string) => string
  riseFall: (ups: string, downs: string, semis: boolean) => string
  path: { on: (note: string, chord: string) => string; step: (up: boolean, note: string, chord: string) => string; back: (up: boolean, note: string, chord: string) => string; and: string }
  keyLine: (key: string, reason: string, dissent: string) => string
  reasons: { colour: (chord: string, numeral: string) => string; cadence: (tonic: string) => string; tonic: (tonic: string) => string; other: string }
  dissent: { same: (from: string, key: string) => string; close: (key: string) => string }
  convention: string
  drawer: (label: string, text: string) => string
  /** See Words.typeset. */
  typeset?: (text: string) => string
  pathLead: (label: string, text: string) => string
  roles: { home: string; standIn: string; away: string; pull: string }
  /** The song's main progression: "The song keeps coming back to…" and "X is {role}". */
  songLine: (progression: string, numerals: string, times: string) => string
  is: string
  /** Contractions and elisions, applied after a frame is filled. */
  contract: [RegExp, string][]
  gloss: {
    sep: string
    runs: Record<string, string>
    members: Record<string, string[]>
    after: RegExp
    home: string
    secondary: (target: string) => string
    tritone: (target: string) => string
    chord: (quality: string, where: string) => string
    qualities: Record<string, string>
    lowered: (deg: string) => string
    raised: (deg: string) => string
    keyDegree: (deg: string) => string
    degrees: string[]
  }
}

const NATURAL = ['C', null, 'D', null, 'E', 'F', null, 'G', null, 'A', null, 'B']
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const SECTION_RE = /^(intro|verse|pre-?chorus|chorus|bridge|outro|solo|interlude|refrain|hook|coda|tag|ending|breakdown|riff|instrumental|middle eight|post-?chorus)(\s+\d+)?$/i
const SOLFEGE_NAMES = /^(Do|Dó|Ré|Re|Mi|Fa|Fá|Sol|La|Lá|Si)(?![a-zà-ÿ])/
/** A chord printed with a solfège root (Lam, Sim7, Fa#m): kept capitalised like any chord symbol. */
const CHORD_SOLFEGE = /^(?:Do|Dó|Ré|Re|Mi|Fa|Fá|Sol|La|Lá|Si)[#b]?(?:(?:m(?!a[a-z]|i[a-z]|[a-ln-z])|maj|min|dim|aug|sus|add|[0-9]|°|ø|\+)(?:maj|min|dim|aug|sus|add|[0-9#b+°ø()])*)?(?:\/(?:Do|Dó|Ré|Re|Mi|Fa|Fá|Sol|La|Lá|Si)[#b]?)?$/

function oddCommon(n: string): string | null {
  const m = /^([A-G])(##|bb|#|b)?$/.exec(n.replace(/♯/g, '#').replace(/♭/g, 'b'))
  if (!m) return null
  const [, letter, acc = ''] = m
  if (!(acc.length === 2 || (acc === 'b' && (letter === 'F' || letter === 'C')) || (acc === '#' && (letter === 'E' || letter === 'B')))) return null
  const p = pc(n)
  return p === null ? null : (NATURAL[p] ?? SHARP[p])
}

export function makeRomance(t: RomanceTable, solfegeChords = false): Words {
  /** A chord symbol as the page prints it. */
  const sym = (s: string) => (solfegeChords ? chordName(s, t.lang, true) : s)
  const note = (n: string) => solfege(n.replace(/♯/g, '#').replace(/♭/g, 'b'), t.lang)
  const named = (n: string, chord?: string) => {
    const common = oddCommon(n)
    return common ? t.spelled(note(common), note(n), chord === undefined ? undefined : sym(chord)) : note(n)
  }
  const list = (items: string[]) => (items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} ${t.and} ${items[items.length - 1]}`)
  const spelledList = (ns: string[], sep: string) => {
    const odd = ns.filter((n) => oddCommon(n))
    return `${ns.map(note).join(sep)}${odd.length ? `, ${odd.map((n) => t.being(note(n), note(oddCommon(n)!))).join(', ')}` : ''}`
  }
  const count = (n: number) => t.counts[n] ?? String(n)
  const key = (tonic: string, mode: string) => `${note(tonic)} ${t.modes[mode] ?? keyLabel(tonic, mode, t.lang).split(' ').slice(1).join(' ')}`
  const section = (name: string) => {
    const n = name.trim()
    if (!n || /^song$/i.test(n)) return t.song
    const m = SECTION_RE.exec(n)
    if (!m) return t.part(n)
    const base = m[1].toLowerCase().replace(/^pre-?chorus$/, 'pre-chorus').replace(/^post-?chorus$/, 'post-chorus')
    const s = t.sections[base] ?? t.sections.verse
    return m[2] ? `${s.the} ${m[2].trim()}` : s.the
  }
  const capital = (x: string) => x.charAt(0).toUpperCase() + x.slice(1)
  const lowerFirst = (x: string) => {
    const w = /^[^\s,(:;]+/.exec(x)?.[0] ?? ''
    if (SOLFEGE_NAMES.test(w) || CHORD_SOLFEGE.test(w)) return x
    return /^[A-ZÀ-Ý][a-zà-ÿ]{2,}$/.test(w) && readChord(w).kind !== 'chord' ? x.charAt(0).toLowerCase() + x.slice(1) : x
  }
  const degree = (d: number) => t.gloss.degrees[d] ?? String(d)
  function glossOf(numeral: string, target: string | null): string | null {
    const sec = /^(V7?|subV7?)\/(.+)$/.exec(numeral)
    if (sec) return target ? (sec[1].startsWith('sub') ? t.gloss.tritone(sym(target)) : t.gloss.secondary(sym(target))) : null
    const m = /^([b#]?)(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(maj7|maj9|ø7|°7|°|\+|7|9|6|13)?(?:\/.*)?$/.exec(numeral)
    if (!m) return null
    const [, acc, roman, suffix = ''] = m
    const deg = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'].indexOf(roman.toUpperCase()) + 1
    if (deg === 1 && !acc && !suffix) return t.gloss.home
    const minor = roman === roman.toLowerCase()
    const q = suffix === '°' || suffix === '°7' ? 'diminished' : suffix === 'ø7' ? 'half-diminished' : suffix === '+' ? 'augmented' : suffix === 'maj7' || suffix === 'maj9' ? 'major-seventh' : suffix === '7' || suffix === '9' || suffix === '13' ? (minor ? 'minor-seventh' : 'dominant-seventh') : minor ? 'minor' : 'major'
    const where = acc === 'b' ? t.gloss.lowered(degree(deg)) : acc === '#' ? t.gloss.raised(degree(deg)) : t.gloss.keyDegree(degree(deg))
    return t.gloss.chord(t.gloss.qualities[q], where)
  }
  const glosser = makeGlosser({ sep: t.gloss.sep, runs: t.gloss.runs, members: t.gloss.members, after: t.gloss.after, glossOf })
  function path(v: PathValue, inserted: TheoryValue[]): string {
    const parts: string[] = []
    v.steps.forEach((s, i) => {
      const n = named(s.note)
      inserted.push({ kind: 'note', value: { note: s.note, chord: s.chord }, text: n })
      if (i === 0) {
        parts.push(t.path.on(n, sym(s.chord)))
        return
      }
      const prev = v.steps[i - 1]
      const up = signed(prev.note, s.note) > 0
      const last = i === v.steps.length - 1
      parts.push(last && v.closed ? t.path.back(up, n, sym(s.chord)) : t.path.step(up, n, sym(s.chord)))
    })
    return parts.length > 1 ? `${parts.slice(0, -1).join(', ')}${t.path.and}${parts[parts.length - 1]}` : parts[0]
  }
  const w: Words = {
    lang: t.lang,
    gap: ' ',
    typeset: t.typeset,
    note: (n, chord) => named(n, chord),
    notes: (ns) => list(ns.map((n) => named(n))),
    interval: (s) => t.size(Math.abs(s)),
    direction: (s) => (s === 0 ? '' : t.direction(s > 0)),
    count,
    ordinal: (n) => t.ordinals[n] ?? String(n),
    numeral: (n) => n.replace(/(^|\/)b/g, '$1♭').replace(/(^|\/)#/g, '$1♯'),
    chord: sym,
    chords: (ss) => list(ss.map(sym)),
    section,
    key,
    scale: (name) => {
      const [tonic, ...rest] = name.split(/\s+/)
      return key(tonic, rest.join(' ').toLowerCase())
    },
    position: (_p, s) => s,
    steps: (n) => count(n),
    tones: (ns) => spelledList(ns, '-'),
    scaleNotes: (ns) => spelledList(ns, ' '),
    gloss: (numeral, target) => glossOf(numeral, target ?? null),
    outsideDetail: (items) => {
      const parts = items.map((x, i) => {
        const notes = list(x.outside.map((n) => named(n)))
        return `${sym(x.chord)} (${spelledList(x.notes, '-')}) ${i === 0 ? t.brings(notes) : notes}`
      })
      return t.outsideDetail(parts, items.reduce((k, x) => k + x.outside.length, 0))
    },
    riseFall: (ups, downs, semis) => t.riseFall(count(ups), count(downs), semis),
    cadence: (k) => k,
    list,
    side: (semitones) => t.side(semitones > 0),
    theKey: t.theKey,
    sectionAt: (phrase, occurrence, occurrences) => {
      if (occurrences <= 1) return phrase
      const hit = Object.values(t.sections).find((x) => x.the === phrase)
      return hit ? hit.nth(t.ordinals[occurrence] ?? String(occurrence)) : phrase
    },
    path,
    agree: (text) => t.contract.reduce((x, [re, by]) => x.replace(re, by), text),
    capital,
    lowerFirst,
    glossNumerals: glosser.glossNumerals,
    keyLine: (k: KeyLineFacts) => {
      const r = k.reason
      const reason = r.kind === 'colour' ? t.reasons.colour(sym(r.symbol), w.numeral(r.numeral)) : r.kind === 'cadence' ? t.reasons.cadence(sym(r.tonic)) : r.kind === 'tonic' ? t.reasons.tonic(sym(r.tonic)) : t.reasons.other
      const ru = k.runnerUp
      const dissent = !ru ? '' : k.samePitches ? t.dissent.same(note(ru.tonic), key(ru.tonic, ru.mode)) : t.dissent.close(key(ru.tonic, ru.mode))
      return t.keyLine(key(k.tonic, k.mode), reason, dissent)
    },
    convention: t.convention,
    // As in English, the drawer names an unnamed part by its label alone ("Ici, dans «Parte A», …").
    drawer: (written, text) => t.contract.reduce((x, [re, by]) => x.replace(re, by), t.drawer(SECTION_RE.test(written.trim()) || !written.trim() || /^song$/i.test(written.trim()) ? section(written) : `«${written.trim()}»`, lowerFirst(text))),
    pathLead: (written, text) => t.contract.reduce((x, [re, by]) => x.replace(re, by), t.pathLead(section(written), lowerFirst(text))),
    songLine: ({ chords, numerals, times, roles }) => {
      const main = t.songLine(chords.join('–'), numerals.join('–'), count(times))
      return roles.length ? `${main} ${roles.map((r) => `${r.chord} ${t.is} ${r.role}`).join('; ')}.` : main
    },
    role: (fn, deg) => (fn === 'tonic' ? (deg === 1 ? t.roles.home : t.roles.standIn) : fn === 'subdominant' ? t.roles.away : fn === 'dominant' ? t.roles.pull : null),
  }
  void pretty
  return w
}
