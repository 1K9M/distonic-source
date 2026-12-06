/**
 * Numeral glosses, for every language (owner, 2026-09-29; phase 85b item 20):
 * each numeral is glossed the first time the notes say it, straight after it,
 * unless the frame already glosses it; a run the reader meets as one thing
 * ("ii, V, I") is glossed as one. A language supplies its separators, run
 * glosses, what counts as "already glossed" and the gloss of one numeral.
 */
export interface GlossConfig {
  /** Separators inside a run, as a regex alternation: `, and |, | and | to `. */
  sep: string
  runs: Record<string, string>
  /** Members a run's gloss also explains. */
  members: Record<string, string[]>
  /** Text right after a numeral that means the frame glossed it already. */
  after: RegExp
  glossOf: (numeral: string, target: string | null) => string | null
  /** A numeral's gloss, adjusted for the words before it ("the major V" needs no "major"). */
  adjust?: (gloss: string, before: string) => string
  /** How a gloss is set after its numeral. Default, English: ", the …," (or ", the …" before punctuation). */
  wrap?: (gloss: string, shut: boolean, rest: string) => string
  /** How a run's gloss is set. Default: " — the … —". */
  wrapRun?: (gloss: string, closes: boolean, rest: string) => string
}

const ROMAN = String.raw`[♭♯]?(?:VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)(?:°7|°|ø7|maj7|maj9|\+|7|9|6|13)?`
const NUMERAL = String.raw`(?:sub)?${ROMAN}(?:\/${ROMAN})?`
const ascii = (n: string) => n.replace(/♭/g, 'b').replace(/♯/g, '#')

export function numeralRun(sep: string): RegExp {
  return new RegExp(String.raw`(?<![A-Za-z0-9♭♯#/])(${NUMERAL}(?:(?:${sep})${NUMERAL})*)(?![A-Za-z0-9/])`, 'gu')
}

export function makeGlosser(c: GlossConfig) {
  const RUN = numeralRun(c.sep)
  const split = new RegExp(c.sep)
  const members = (run: string) => run.split(split)
  function glossNumerals(text: string, glossed: Set<string>, target: (numeral: string) => string | null): { text: string; added: string[] } {
    const added: string[] = []
    let out = ''
    let last = 0
    for (const m of text.matchAll(RUN)) {
      const run = m[1]
      const end = m.index! + run.length
      const after = text.slice(end)
      const closes = after === '' || /^[),.;:]/.test(after)
      const ms = members(run)
      if (ms.length > 1 && c.runs[run]) {
        if (!glossed.has(run) && !c.after.test(after)) {
          const g = c.runs[run]
          out += text.slice(last, end) + (c.wrapRun ? c.wrapRun(g, closes, after) : ` — ${g}${closes ? '' : ' —'}`)
          last = end
          added.push(g)
        }
        glossed.add(run)
        for (const x of c.members[run] ?? []) glossed.add(x)
        continue
      }
      // Any other run: each numeral on its own, glossed where it stands.
      let at = m.index!
      for (const [i, n] of ms.entries()) {
        const start = text.indexOf(n, at)
        const stop = start + n.length
        at = stop
        const rest = text.slice(stop)
        if (glossed.has(n)) continue
        glossed.add(n)
        if (c.after.test(rest) && i === ms.length - 1) continue
        const sec = /^(?:sub)?V7?\/(.+)$/.exec(ascii(n))
        let g = c.glossOf(ascii(n), sec ? target(sec[1]) : null)
        if (!g) continue
        if (c.adjust) g = c.adjust(g, text.slice(0, start))
        const shut = rest === '' || /^[),.;:]/.test(rest)
        out += text.slice(last, stop) + (c.wrap ? c.wrap(g, shut, rest) : `, ${g}${shut ? '' : ','}`)
        last = stop
        added.push(g)
      }
    }
    return { text: out + text.slice(last), added }
  }
  return { glossNumerals, RUN, members }
}
