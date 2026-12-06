/**
 * Working / held-out partition of the books corpus (phase 94, workstream 1).
 *
 * The books were a test set nobody tuned against (README). From phase 94 the
 * nightly experiments read them, so a fifth is now reserved: scored only in
 * the weekly report (`make scoreboard HELDOUT=1`), never by the working path.
 *
 * Split by SONG, not by fixture: a book analysis and a video breakdown of the
 * same song share one key (normalised artist + title) and land on one side,
 * the way bench/split.ts keeps both RS200 analysts together.
 *
 * Recorded, not generated: changing the seed or the fraction invalidates every
 * held-out number reported against it.
 */
import { createHash } from 'node:crypto'
import { loadFixtures, type Fixture } from './validate'

export const BOOKS_SPLIT_SEED = 'books-phase94-2026-11-14'
export const BOOKS_HELD_OUT_FRACTION = 0.2

/** The song a fixture is about, independent of who analysed it. */
export function songKey(f: Pick<Fixture, 'artist' | 'title'>): string {
  const norm = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
  return `${norm(f.artist)}|${norm(f.title)}`
}

export function isBookHeldOut(f: Pick<Fixture, 'artist' | 'title'>): boolean {
  const digest = createHash('sha256').update(`${BOOKS_SPLIT_SEED}:${songKey(f)}`).digest()
  return digest.readUInt32BE(0) / 0xffffffff < BOOKS_HELD_OUT_FRACTION
}

/** The fixtures experiments may read. The held-out fifth is not reachable from here. */
export function loadBookWorking(fixtures: Fixture[] = loadFixtures()): Fixture[] {
  return fixtures.filter((f) => !isBookHeldOut(f))
}

/** For the weekly report only. Anything tuned against these has spent them. */
export function loadBookHeldOut(fixtures: Fixture[] = loadFixtures()): Fixture[] {
  return fixtures.filter(isBookHeldOut)
}
