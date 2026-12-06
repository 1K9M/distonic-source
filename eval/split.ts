/**
 * The held-out split, and nothing else.
 *
 * Songs whose id ends in 8 or 9 are never read by the tuning path — roughly
 * a fifth of the corpus, chosen by a stable property of the id so the split
 * cannot drift between runs. Kept in its own module because the test that
 * pins this property must not load the corpus: `run.ts` reads it at import
 * and exits when it is missing, which made a clean checkout fail a unit test
 * (review R13).
 */
export function isHeldOut(id: string): boolean {
  const last = id.trim().slice(-1)
  return last === '8' || last === '9'
}
