/**
 * C1: what each section's paragraph leads with.
 *
 * The interesting-moments scores (interest.ts, carried in the payload) are
 * the ranker; this groups them by section, adds the two candidate kinds the
 * moments do not score — chord-tone paths and cadences — and picks a lead
 * plus at most two supporters (at most one of the lead's type; ties to the
 * earlier position). Weights live in weights.json so the offline loop can
 * propose changes without touching code.
 *
 * Section keys and modulations are not claimable facts: a pivot enters as a
 * `pivot` candidate and is only ever written as motion.
 */

import type { Payload, PayloadSection } from '../../../liner/payload.ts'
import type { MomentReason } from '../interest.ts'
import type { Candidate } from './types.ts'
import WEIGHTS from './weights.json'

export type Weights = typeof WEIGHTS

const TYPE_OF: Record<MomentReason['kind'], 'relationship' | 'outside' | 'uncommon' | 'pivot' | 'ambiguous'> = {
  'secondary-dominant': 'relationship',
  'tritone-sub': 'relationship',
  'modal-interchange': 'relationship',
  'chromatic-mediant': 'relationship',
  'outside-key': 'outside',
  uncommon: 'uncommon',
  pivot: 'pivot',
  'direct-key-change': 'pivot',
  ambiguous: 'ambiguous',
}

/** Every candidate in a group of sections (all occurrences of one name), best first. */
export function candidates(p: Payload, group: PayloadSection[], w: Weights = WEIGHTS): Candidate[] {
  const out: Candidate[] = []
  const seenChord = new Map<string, Candidate>()
  for (const s of group)
    for (const c of s.chords) {
      if (!c.moment) continue
      const type = TYPE_OF[c.moment.reason.kind]
      const score = c.moment.score * w.moment * w.type[type]
      const had = seenChord.get(c.symbol)
      if (had) {
        if (score > had.score) had.score = score
        continue
      }
      const cand: Candidate = { type, score, at: c.index, position: c.index }
      seenChord.set(c.symbol, cand)
      out.push(cand)
    }
  const indices = new Set(group.map((s) => s.index))
  p.paths.forEach((path, i) => {
    // A path through the key's own notes is a scale fragment, not a story: only one that
    // touches an outside note, or spells a pitch two ways, may lead or support.
    if (!indices.has(path.sectionIndex) || !(path.outside || path.respellings.length)) return
    const score = w.path.base + w.path.perChord * path.span + (path.closed ? w.path.closed : 0) + (path.outside ? w.path.outside : 0) + (path.respellings.length ? w.path.respelled : 0)
    out.push({ type: 'path', score, at: i, position: path.steps[0].index })
  })
  const seenCadence = new Set<string>()
  for (const s of w.cadenceHeld ? [] : group)
    for (const c of s.chords) {
      if (!c.cadence || seenCadence.has(c.cadence)) continue
      seenCadence.add(c.cadence)
      out.push({ type: 'cadence', score: w.cadence[c.cadence], at: c.index, position: c.index })
    }
  return out.sort((a, b) => b.score - a.score || a.position - b.position)
}

/** Lead plus at most `w.supporters` supporters, at most one of them of the lead's type. */
export function rank(p: Payload, group: PayloadSection[], w: Weights = WEIGHTS): { lead: Candidate | null; supporters: Candidate[] } {
  const all = candidates(p, group, w)
  const lead = all[0] ?? null
  const supporters: Candidate[] = []
  let sameType = 0
  for (const c of all.slice(1)) {
    if (supporters.length >= w.supporters) break
    // One path to a paragraph: two lines through the same chords is one too many.
    if (c.type === 'path' && (lead?.type === 'path' || supporters.some((x) => x.type === 'path'))) continue
    if (lead && c.type === lead.type) {
      if (sameType >= 1) continue
      sameType++
    }
    supporters.push(c)
  }
  return { lead, supporters }
}

export const WEIGHTS_VERSION = WEIGHTS.version
