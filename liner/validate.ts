/**
 * The liner-notes publish gate (gallery polish 2, C; song-notes pilot, E1):
 * writer-independent checks on a set of notes against the payload —
 * coverage, order, the two-facts rule, stock phrases, the lyric-quote rule,
 * no chord definitions. It grades template output, model output and the
 * song-notes writer alike, and runs in the browser (no SDK import here).
 *
 * The cross-song repetition rule is offline only: at runtime there are no
 * other songs to compare with and the gate must never reject output for
 * what another song says. Pass `others` to run it (the offline loop does).
 */

import { CONCEPT_IDS } from '../src/lib/learn/concepts.ts'
import type { Payload } from './payload.ts'

export interface Notes {
  /** `covers`: other sections the paragraph speaks for, when they repeat the same chords. */
  sections: { section: string; text: string; concepts: string[]; covers?: string[] }[]
  inside: { section: string; clause: string; covers?: string[] }[]
  chords: { symbol: string; section: string; text: string; concept: string | null }[]
}


const BANNED = /feel(s)? dangerous|the bar that makes|\bsuddenly\b|\bmagic(al)?\b|!|\bamazing\b|\bstunning\b|\biconic\b|\bincredible\b|\bbreathtaking\b|\bmasterful\b|\bgenius\b|\bunforgettable\b|\blegendary\b|\bmesmeri[sz]ing\b/i
const POSITION = /\b(first|second|third|fourth|fifth|last|final|opening|closing|penultimate|bar|line|beat|downbeat|turnaround)\b/i
/** "A secondary dominant is…": a definition of the chord type, which /learn is for. "The intro is…" is not one. */
const DEFINITION = /^(an?|the)\s+(?:[\w-]+\s+){0,3}(chord|triad|dominant|cadence|interchange|mixture|mediant|substitution|seventh|borrowing|modulation)s?\s+(is|are)\b/i
/** A quotation of more than three words: how a sung line would arrive. */
const LONG_QUOTE = /["“«「『]([^"”»」』]{0,400})["”»」』]/g

const words = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s#♭♯-]/gu, ' ').split(/\s+/).filter(Boolean)
export const opener = (s: string) => words(s).slice(0, 6).join(' ')
export const sentences = (s: string) =>
  s
    .split(/(?<=[.?。])\s+/)
    .map((x) => x.trim())
    .filter((x) => x.length > 20)

/** A concrete fact about movement, per language: the two-facts rule reads the notes in the language they are written in. */
const MOVES: Record<string, RegExp> = {
  en: /semitone|tone|→|falls|rises|holds/i,
  fr: /demi-ton|\bton\b|triton|monte|descend|glisse|→/i,
  es: /semitono|\btono\b|tritono|sube|baja|desliza|→/i,
  pt: /semitom|meio tom|\btom\b|trítono|sobe|desce|desliza|→/i,
  ja: /半音|全音|三全音|上がって|下がって|→/,
}
/** Where a chord sits, per language (English as before). */
const PLACES: Record<string, RegExp> = {
  en: POSITION,
  fr: /\b(premier|première|dernier|dernière|avant|après|entre|vers|quand|arrive|revient)\b/i,
  es: /\b(primer|primera|último|última|antes|después|entre|hacia|cuando|llega|vuelve)\b/i,
  pt: /\b(primeiro|primeira|último|última|antes|depois|entre|para|quando|chega|volta)\b/i,
  ja: /から|のあと|が来ると|最後|最初/,
}

const mentions = (text: string, symbol: string) => new RegExp(`(^|[^A-Za-z0-9#b♭♯])${symbol.replace(/[#+()]/g, (c) => `\\${c}`)}(?![A-Za-z0-9#])`).test(text)

/** Every reason these notes may not be stored. Empty means they pass. */
export function validate(n: Notes, p: Payload, others?: { openers: Set<string>; sentences: Set<string> }, lang = 'en', sectionName: (s: string) => string = (s) => s, shown: (symbol: string) => string = (s) => s): string[] {
  const errs: string[] = []
  const symbols = [...new Set(p.sections.flatMap((s) => s.chords.map((c) => shown(c.symbol))))]
  const got = n.sections.flatMap((s) => [s.section, ...(s.covers ?? [])].map((x) => x.toLowerCase()))
  for (const need of p.mustCover) if (!got.includes(need)) errs.push(`no paragraph for "${need}" (it has chords outside the key or a detected move)`)
  const order = p.mustCover.filter((s) => got.includes(s))
  if (got.filter((s) => order.includes(s)).join('|') !== order.join('|')) errs.push(`paragraphs are not in the song's order (${order.join(', ')})`)
  for (const s of p.inside) if (!n.inside.some((x) => [x.section, ...(x.covers ?? [])].some((y) => y.toLowerCase() === s))) errs.push(`no clause saying "${s}" stays inside the key`)
  const ownOpeners = new Set<string>()
  const texts: { where: string; text: string }[] = [
    ...n.sections.map((s) => ({ where: `section "${s.section}"`, text: s.text })),
    ...n.inside.map((s) => ({ where: `inside clause for "${s.section}"`, text: s.clause })),
    ...n.chords.map((c) => ({ where: `chord ${c.symbol} in ${c.section}`, text: c.text })),
  ]
  for (const { where, text } of texts) {
    if (BANNED.test(text)) errs.push(`${where}: uses a banned word or an exclamation mark ("${text.match(BANNED)![0]}")`)
    for (const m of text.matchAll(LONG_QUOTE)) if (m[1].trim().split(/\s+/).length > 3) errs.push(`${where}: quotes more than three words ("${m[1].slice(0, 40)}…") — never quote lyrics`)
    const o = opener(text)
    if (o.split(' ').length >= 6) {
      if (others?.openers.has(o)) errs.push(`${where}: opens with words another song's notes already use ("${o}")`)
      if (ownOpeners.has(o)) errs.push(`${where}: opens the same way as another paragraph here ("${o}")`)
      ownOpeners.add(o)
    }
    if (others) for (const s of sentences(text)) if (others.sentences.has(s.toLowerCase())) errs.push(`${where}: repeats a sentence from another song ("${s.slice(0, 60)}…")`)
  }
  for (const s of n.sections) {
    const chordsNamed = symbols.filter((x) => mentions(s.text, x)).length
    const facts = chordsNamed + (s.text.toLowerCase().includes(sectionName(s.section).toLowerCase()) ? 1 : 0) + ((PLACES[lang] ?? POSITION).test(s.text) ? 1 : 0) + ((MOVES[lang] ?? MOVES.en).test(s.text) ? 1 : 0)
    if (chordsNamed === 0 || facts < 2) errs.push(`section "${s.section}": fewer than two concrete facts from this song (name its chords, where they sit, how they move)`)
    for (const c of s.concepts) if (!(CONCEPT_IDS as readonly string[]).includes(c)) errs.push(`section "${s.section}": unknown concept "${c}"`)
  }
  for (const want of p.chordList) {
    const c = n.chords.find((x) => x.symbol === want.symbol && x.section.toLowerCase() === want.section)
    if (!c) {
      errs.push(`no note for ${want.symbol} in the ${want.section}`)
      continue
    }
    if (!mentions(c.text, shown(want.symbol))) errs.push(`chord ${want.symbol} in ${want.section}: the note never names the chord`)
    if (DEFINITION.test(c.text)) errs.push(`chord ${want.symbol} in ${want.section}: opens with a definition — say what it does here and link the concept instead`)
    if (sentences(c.text).length > 2 && c.text.split(/(?<=[.?。])\s+/).length > 2) errs.push(`chord ${want.symbol} in ${want.section}: more than two sentences`)
    if (c.concept && !(CONCEPT_IDS as readonly string[]).includes(c.concept)) errs.push(`chord ${want.symbol}: unknown concept "${c.concept}"`)
  }
  return errs
}

/**
 * The concept links are the engine's, not the model's (owner: "keep the /learn
 * concept links exactly as now"): a section links what the engine detected in
 * it, a chord what the overview would link it to. Applied to every language.
 */
export function withEngineConcepts(n: Notes, p: Payload): Notes {
  return {
    ...n,
    sections: n.sections.map((s) => ({ ...s, concepts: [...new Set(p.sections.filter((x) => x.section === s.section.toLowerCase()).flatMap((x) => x.moves))] })),
    chords: n.chords.map((c) => ({ ...c, concept: p.chordList.find((x) => x.symbol === c.symbol && x.section === c.section.toLowerCase())?.concept ?? null })),
  }
}

