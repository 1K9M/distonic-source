/** /learn's addresses (phase 75): the map, or one concept. */

import { CONCEPTS, type ConceptId } from './concepts.ts'

export function conceptFromPath(pathname: string): ConceptId | null {
  const m = /^\/learn\/([a-z-]+)\/?$/.exec(pathname)
  return m && m[1] in CONCEPTS ? (m[1] as ConceptId) : null
}

export function isLearnPath(pathname: string): boolean {
  return pathname === '/learn' || pathname === '/learn/' || /^\/learn\/[a-z-]+\/?$/.test(pathname)
}
