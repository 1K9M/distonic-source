import { Note, RomanNumeral } from 'tonal'

/**
 * Roman numeral + key -> chord symbol.
 *
 * The corpora store numerals and a key; the analyser consumes chord symbols.
 * So render their annotations forward, feed the symbols to the pipeline, and
 * see whether it recovers the annotation that was thrown away.
 *
 * Spelling is load-bearing and is never done by pitch class. In F major, bVII
 * is Eb and not D#; feeding D# to the analyser would have it read a chord that
 * is not there, and the benchmark would be measuring the renderer's error as
 * though it were the analyser's.
 *
 * RS200 (de Clercq & Temperley) notation, by frequency in the corpus:
 *   I IV V i bVII vi bVI ii bIII      plain triads, case carries quality
 *   V7 ii7 vi7 IV7                    diatonic seventh
 *   IVd7 Id7                          dominant seventh on a non-V degree
 *   I6 I64 V6 IV64                    figured-bass inversions
 *   V42/IV                            applied chord, inverted
 *   Vs4 Vs2                           suspensions
 *   R                                 a root with no quality claimed
 */

export interface RenderResult {
  symbol: string | null
  /** Set when the numeral could not be expressed rather than being coerced. */
  gap?: string
}

/** Figured bass -> which chord tone is in the bass, as a scale-step offset. */
const FIGURES: Record<string, { seventh: boolean; inversion: number }> = {
  '': { seventh: false, inversion: 0 },
  '6': { seventh: false, inversion: 1 },
  '64': { seventh: false, inversion: 2 },
  '7': { seventh: true, inversion: 0 },
  '65': { seventh: true, inversion: 1 },
  '43': { seventh: true, inversion: 2 },
  '42': { seventh: true, inversion: 3 },
  '2': { seventh: true, inversion: 3 },
  // Extensions above the seventh: scored on root, so the extension does not
  // change the answer, but they must parse rather than becoming gaps.
  '9': { seventh: true, inversion: 0 },
  '11': { seventh: true, inversion: 0 },
  '13': { seventh: true, inversion: 0 },
}

function rootOf(key: string, numeral: string): string | null {
  const rn = RomanNumeral.get(numeral)
  if (rn.empty || !rn.interval) return null
  const note = Note.transpose(key, rn.interval)
  return note ? Note.pitchClass(note) : null
}

/** Stack a triad or seventh on `root`, spelled from the numeral's quality. */
function chordTones(root: string, minor: boolean, dim: boolean, aug: boolean, seventh: boolean, dominant: boolean): string[] {
  const third = Note.transpose(root, minor || dim ? '3m' : '3M')
  const fifth = Note.transpose(root, dim ? '5d' : aug ? '5A' : '5P')
  const tones = [root, third, fifth]
  if (seventh) {
    // A "diatonic" seventh on a major triad is major unless the degree is V or
    // it is explicitly marked d7; minor triads take a minor seventh.
    const quality = dominant || minor || dim ? (dim ? '7d' : '7m') : '7M'
    tones.push(Note.transpose(root, quality === '7d' ? '6M' : quality))
  }
  return tones.map((n) => Note.pitchClass(n))
}

export function renderNumeral(key: string, raw: string): RenderResult {
  const token = raw.trim().replace(/\.$/, '')
  if (!token) return { symbol: null }

  // `R` is the corpus's own "no third heard": the key's root sounding with no
  // quality claimed, used for riff and groove tracks. Its ROOT is perfectly
  // well defined, and root is what the headline metric scores — so dropping it
  // discarded 10% of all pairs, and precisely the ambiguous ones, which
  // inflated the measured ceiling. Rendered as a power chord, which is exactly
  // how this project already represents a chord with no third.
  if (token === 'R') return { symbol: `${Note.pitchClass(key)}5` }

  // Applied / secondary: the part after the slash re-tonicises.
  const applied = token.match(/^(.+?)\/(.+)$/)
  if (applied) {
    const targetRoot = rootOf(key, applied[2])
    if (!targetRoot) return { symbol: null, gap: `applied target: ${applied[2]}` }
    // Minor targets tonicise their own minor tonic, which shifts nothing about
    // the applied chord's own root — it is measured from the target.
    return renderNumeral(targetRoot, applied[1])
  }

  const m = /^([b#]*)([IViv]+)(.*)$/.exec(token)
  if (!m) return { symbol: null, gap: `unparsed: ${token}` }
  const [, , body, restRaw] = m

  let rest = restRaw
  let dominant = false
  let sus: string | null = null
  let dim = false
  let aug = false

  if (rest.startsWith('d')) {
    dominant = true
    rest = rest.slice(1)
  }
  const susMatch = rest.match(/^s([24])/)
  if (susMatch) {
    sus = susMatch[1]
    rest = rest.slice(susMatch[0].length)
  }
  if (rest.startsWith('o') || rest.startsWith('°')) {
    dim = true
    rest = rest.replace(/^[o°]/, '')
  }
  // `h` is the corpus's half-diminished.
  let halfDim = false
  if (rest.startsWith('h')) {
    halfDim = true
    rest = rest.slice(1)
  }
  // Altered extensions ride on top and do not change the root.
  rest = rest.replace(/[#b]\d+$/, '')
  if (rest.startsWith('+')) {
    aug = true
    rest = rest.slice(1)
  }

  const figure = FIGURES[rest]
  if (!figure) return { symbol: null, gap: `figure: ${token}` }

  const root = rootOf(key, m[1] + body)
  if (!root) return { symbol: null, gap: `root: ${token}` }

  const minor = body === body.toLowerCase()
  // A seventh on V, or marked d7, is dominant quality.
  const isFive = body.toUpperCase() === 'V' && m[1] === ''
  const tones = chordTones(root, minor || halfDim, dim, aug, figure.seventh, dominant || (figure.seventh && isFive))

  let symbol: string
  if (sus) symbol = `${root}sus${sus}`
  else if (halfDim) symbol = `${root}m7b5`
  else if (dim) symbol = figure.seventh ? `${root}dim7` : `${root}dim`
  else if (aug) symbol = `${root}aug`
  else if (figure.seventh) {
    if (minor) symbol = `${root}m7`
    else if (dominant || isFive) symbol = `${root}7`
    else symbol = `${root}maj7`
  } else symbol = minor ? `${root}m` : root

  // Inversions become slash notation, which is what the analyser reads.
  if (figure.inversion > 0 && tones[figure.inversion]) {
    symbol += `/${tones[figure.inversion]}`
  }

  return { symbol }
}
