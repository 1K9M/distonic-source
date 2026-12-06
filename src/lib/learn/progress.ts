/**
 * Quiz results, in this browser only (phase 75, §7): one localStorage key
 * holding `{ conceptId: bestScore }`. Every access is wrapped; with
 * storage empty or blocked the pages work exactly the same.
 */

import type { ConceptId } from './concepts.ts'

export const PROGRESS_KEY = 'distonic.learn.v1'

type Progress = Partial<Record<ConceptId, number>>

function read(): Progress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? (parsed as Progress) : {}
  } catch {
    return {}
  }
}

export function bestScore(id: ConceptId): number | null {
  const v = read()[id]
  return typeof v === 'number' ? v : null
}

/** Keeps the best of the old and the new; a worse run never lowers it. */
export function recordScore(id: ConceptId, score: number): void {
  try {
    const p = read()
    p[id] = Math.max(p[id] ?? 0, score)
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(p))
  } catch {
    // Blocked storage is not an error the reader needs to hear about.
  }
}

export function aced(id: ConceptId): boolean {
  return bestScore(id) === 3
}
