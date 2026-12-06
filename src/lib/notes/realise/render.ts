/**
 * The frame renderer, for every language (phase 92): fills `{name}` holes
 * from slot bindings (`{Name}` capitalises), records every value it inserts
 * so the checker can re-derive it, and hands the language its own grammar
 * fixes. Words come only from the `Words` it is given.
 */
import type { Sentence, Slot, TheoryValue } from '../types.ts'
import type { PathValue, Words } from '../words.ts'

const HOLE = /\{([A-Za-z][A-Za-z0-9]*)\}/g

/** Render one frame against one or more slots' bindings. Returns null if a hole has no binding. */
export function renderWith(w: Words, frame: string, slots: Slot[], slotIds: number[], entry: string): Sentence | null {
  const bindings: Record<string, TheoryValue> = Object.assign({}, ...slots.map((s) => s.bindings))
  const inserted: TheoryValue[] = []
  let missing = false
  const text = frame.replace(HOLE, (_, raw: string) => {
    const key = raw.charAt(0).toLowerCase() + raw.slice(1)
    const b = bindings[key]
    if (!b) {
      missing = true
      return ''
    }
    let t = b.kind === 'path' ? w.path(b.value as PathValue, inserted) : b.text
    if (raw !== key) t = w.capital(t)
    // Recorded as printed, capital and all, so the checker can find it in the sentence.
    if (b.kind !== 'path') inserted.push(t === b.text ? b : { ...b, text: t })
    return t
  })
  if (missing) return null
  const clean = w.agree(text).replace(/\s+/g, ' ').replace(/\s+([,.;:])/g, '$1').trim()
  const first = inserted.find((v) => clean.startsWith(v.text))
  const head = w.typeset ? w.typeset(w.capital(clean)) : w.capital(clean)
  // A value that opens the sentence is recorded capitalised, as it is printed.
  if (first && head !== clean) inserted[inserted.indexOf(first)] = { ...first, text: w.capital(first.text) }
  return { text: head, slots: slotIds, entry, inserted }
}
