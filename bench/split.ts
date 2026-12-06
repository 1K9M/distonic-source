import { createHash } from 'node:crypto'
import { loadBillboard } from './adapters/billboard'
import { loadRS200, type BenchSong } from './adapters/rs200'

/**
 * Tuning / held-out partition.
 *
 * Enforced structurally rather than by convention: there is no function that
 * returns everything, so tuning code cannot reach the held-out songs by
 * forgetting a filter. `loadTuning()` and `loadHeldOut()` are the only doors,
 * and a test asserts the tuning path never opens the second one.
 *
 * Split by SONG, never by chord — the same song appearing on both sides would
 * leak, and in RS200 a song appears twice already, once per analyst. Both
 * analyses of a song always land on the same side.
 */

/** Recorded, not generated. Changing it invalidates every number in reports/. */
export const SPLIT_SEED = 'harmony-r0-2026-09-01'
export const HELD_OUT_FRACTION = 0.3

/** Deterministic and stable: a hash of the seed and the song id, nothing else. */
export function isHeldOut(songId: string): boolean {
  const digest = createHash('sha256').update(`${SPLIT_SEED}:${songId}`).digest()
  // First four bytes as a fraction of the range.
  const value = digest.readUInt32BE(0) / 0xffffffff
  return value < HELD_OUT_FRACTION
}

function all(): BenchSong[] {
  return [...loadRS200(), ...loadBillboard()]
}

/** Songs available for tuning. The held-out set is not reachable from here. */
export function loadTuning(): BenchSong[] {
  return all().filter((s) => !isHeldOut(s.id))
}

/**
 * Songs reserved for final reporting. Anything that tunes a threshold against
 * these has invalidated the number it later reports.
 */
export function loadHeldOut(): BenchSong[] {
  return all().filter((s) => isHeldOut(s.id))
}

/** Both, for reports that state the two separately. Never for tuning. */
export function loadForReporting(): { tuning: BenchSong[]; heldOut: BenchSong[] } {
  const songs = all()
  return {
    tuning: songs.filter((s) => !isHeldOut(s.id)),
    heldOut: songs.filter((s) => isHeldOut(s.id)),
  }
}
