/**
 * Roman numerals, said the way a guitarist says them.
 *
 * "bVII" is the right notation and the wrong thing to read aloud. On the page
 * the numeral stays — it is the notation this tool exists to teach — but
 * anywhere a sentence is being written, the spoken form goes in instead.
 */

const WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven']
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']

/** `bVII` -> "flat seven", `iv` -> "four minor", `V/vi` -> "five of six minor". */
export function spokenNumeral(numeral: string): string {
  if (!numeral || numeral === '?') return numeral

  // Secondary functions read as "X of Y".
  const slash = numeral.match(/^(subV|V)\/(.+)$/)
  if (slash) {
    const head = slash[1] === 'subV' ? 'sub-five' : 'five'
    return `${head} of ${spokenNumeral(slash[2])}`
  }

  const m = /^([b#]*)([IViv]+)(.*)$/.exec(numeral)
  if (!m) return numeral
  const [, accidental, body, rest] = m

  const index = ROMAN.indexOf(body.toUpperCase())
  if (index < 0) return numeral

  const prefix = accidental === 'b' ? 'flat ' : accidental === '#' ? 'sharp ' : ''
  let word = prefix + WORDS[index]

  // Case carries quality; a slash bass and extensions are noise when spoken.
  const isMinor = body === body.toLowerCase()
  const suffix = rest.replace(/\/.*$/, '')
  if (suffix.includes('°')) word += ' diminished'
  else if (suffix.includes('ø')) word += ' half-diminished'
  else if (suffix.includes('+')) word += ' augmented'
  else if (isMinor) word += ' minor'

  if (/^7|^9|^11|^13/.test(suffix)) word += ' seven'
  else if (suffix.startsWith('maj')) word += ' major seven'

  return word
}

// ------------------------------------------- canonical form, for matching ---

/**
 * One numeral, reduced to the function it performs.
 *
 * Figured bass, sevenths, suspensions and added tones all come off: `I64`,
 * `V7`, `Vs4` and `V42/IV` become `I`, `V`, `V` and `V/IV`. Case is kept
 * because case is the quality, and the applied-chord slash is kept because
 * tonicising vi is a different move from tonicising IV.
 *
 * Returns null for anything with no function to compare — RS200's `R` claims a
 * root and no quality, and the app writes `?` when it cannot place a chord.
 */
export function canonical(numeral: string): string | null {
  if (!numeral || numeral === '?' || numeral === 'R' || numeral === '.') return null

  const slash = numeral.split('/')
  const head = slash[0]
  const applied = slash.length > 1 ? slash.slice(1).join('/') : null

  const m = /^([b#]*)([IViv]+)(.*)$/.exec(head)
  if (!m) return null
  const [, accidental, body, rest] = m
  if (!/^(i|ii|iii|iv|v|vi|vii)$/i.test(body)) return null

  // Quality markers that change what the chord IS, rather than how it is
  // voiced. Everything else — figures, sevenths, suspensions, adds — goes.
  const quality = rest.includes('°') ? '°' : rest.includes('ø') ? 'ø' : rest.includes('+') ? '+' : ''

  // An applied chord's target is itself a numeral and gets the same treatment;
  // a bass note after the slash is not a target and is dropped.
  const target = applied && /^[b#]*[IViv]+/.test(applied) ? canonical(applied) : null

  return `${accidental}${body}${quality}${target ? `/${target}` : ''}`
}

/** A progression, reduced. Unplaceable chords break the run rather than joining it. */
export function canonicalise(numerals: string[]): (string | null)[] {
  return numerals.map(canonical)
}

