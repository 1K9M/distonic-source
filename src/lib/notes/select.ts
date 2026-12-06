/**
 * C4: which pool entry realises a slot.
 *
 *   index = hash(chartHash, lang, poolsVersion, slotIndex) mod poolSize
 *
 * No entry twice in one song (step forward on a collision); a pool with
 * nothing left, or nothing whose contract fits, falls back to the kind's one
 * plain frame. Nothing here looks at any other song: variation across the
 * gallery is checked offline, never enforced at runtime.
 */

import { CERTAINTY_RANK, type PoolEntry, type Pools, type Slot } from './types.ts'

export function fnv(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Binding kinds that are observations of the chart: a sentence using only these restates what is on the page. */
const OBSERVED_KINDS = new Set(['note', 'notes', 'chord', 'chords', 'interval', 'direction', 'count', 'position', 'section', 'path', 'word', 'tones', 'shared'])

/**
 * The contract (E3): every `requires` bound, and the entry's certainty no
 * higher than the fact's evidence — unless every binding it uses is an
 * observation, in which case it only restates the chart.
 */
export function contractOk(e: PoolEntry, slot: Slot): boolean {
  if (!e.requires.every((r) => r in slot.bindings)) return false
  if (CERTAINTY_RANK[e.certainty] <= CERTAINTY_RANK[slot.fact.status]) return true
  return e.requires.every((r) => OBSERVED_KINDS.has(slot.bindings[r].kind))
}

/** Entries a slot may use: its kind and variant, contract satisfied. */
export function eligible(pools: Pools, slot: Slot, fallback = false): PoolEntry[] {
  return pools.entries.filter(
    (e) =>
      e.kind === slot.kind &&
      !e.hold &&
      !!(e as PoolEntry & { fallback?: boolean }).fallback === fallback &&
      (fallback ? e.variant === slot.variant || e.variant === '*' || (slot.variant.startsWith('move:') && e.variant === 'move') : e.variant === slot.variant) &&
      contractOk(e, slot) &&
      (slot.kind !== 'opinion' || e.factKey === slot.fact.key),
  )
}

/**
 * Bindings that carry context — a chord's notes, a scale, what two chords
 * share, the step home, the rise and fall of a line (owner, 2026-09-29: more
 * context and intuition, bound to facts). A frame using more of them is
 * preferred wherever its facts hold; plainer frames take over as the richer
 * ones are used up in the song.
 */
const RICH = new Set(['tones', 'nextTones', 'targetTones', 'outsideDetail', 'sourceNotes', 'keyChord', 'keyChordTones', 'shared', 'nearMiss', 'lowered', 'riseFall', 'enharmonicPair', 'homeStep', 'leanSide', 'sharpTo', 'homeNext'])
const richness = (e: PoolEntry) => e.requires.filter((r) => RICH.has(r)).length

export function choose(pools: Pools, slot: Slot, seed: { hash: string; lang: string; slotIndex: number }, used: Set<string>): PoolEntry | null {
  const all = eligible(pools, slot)
  const tiers = [...new Set(all.map(richness))].sort((a, b) => b - a)
  for (const t of tiers) {
    const pool = all.filter((e) => richness(e) === t)
    const start = fnv(`${seed.hash}|${seed.lang}|${pools.version}|${seed.slotIndex}`) % pool.length
    for (let k = 0; k < pool.length; k++) {
      const e = pool[(start + k) % pool.length]
      if (e.reuse || !used.has(e.id)) {
        used.add(e.id)
        return e
      }
    }
  }
  // The kind's plain frame: the variant's own first, then a move's, then the kind's catch-all.
  const rank = (e: PoolEntry) => (e.variant === slot.variant ? 0 : slot.variant.startsWith('move:') && e.variant === 'move' ? 1 : e.variant === '*' && !slot.variant.startsWith('move:') ? 2 : 9)
  const fb = eligible(pools, slot, true).filter((e) => rank(e) < 9).sort((a, b) => rank(a) - rank(b))
  return fb[0] ?? null
}
