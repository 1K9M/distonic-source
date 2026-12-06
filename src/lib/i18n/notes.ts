/**
 * What a note is called, in the reader's language.
 *
 * This is the part of translating Harmony that is not a translation problem.
 * English, German and Japanese popular music name notes with letters; Spanish,
 * Portuguese, French and Italian name them with syllables — Do Re Mi rather
 * than C D E. A Spanish speaker reading "the note G" has to convert it, which
 * is exactly the friction the app exists to remove.
 *
 * Chord *symbols* are left alone in every language. Chord sheets in Spain,
 * Brazil, France and Japan are written with letter symbols — Am, F, G7 — and a
 * player who pastes one expects to see it back unchanged. It is note names in
 * prose, and the labels on the keyboard, that need to speak the language.
 *
 * German is deliberately absent: it writes B for B flat and H for B natural,
 * which would need the parser to change meaning rather than the display, and
 * that is a different job with real room to be wrong.
 */

import type { Locale } from './locale'

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B']

/** Fixed-do syllables, in the same order as LETTERS. */
const SOLFEGE: Record<string, string[]> = {
  es: ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'],
  pt: ['Dó', 'Ré', 'Mi', 'Fá', 'Sol', 'Lá', 'Si'],
  fr: ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si'],
}

/** Which naming system a locale reads notes in. */
export function usesSolfege(locale: Locale): boolean {
  return locale in SOLFEGE
}

/**
 * Rename a note for display. Accidentals stay as symbols.
 *
 * `Bb` becomes `Si♭` rather than `Si bemol`: the symbol is what appears on a
 * stave and in a chord chart in every one of these languages, and spelling it
 * out would make every sentence longer for no gain in clarity.
 */
export function noteName(note: string, locale: Locale): string {
  const table = SOLFEGE[locale]
  if (!table) return note
  /*
    A bare note only. Anything with a chord suffix comes back untouched —
    `Am7` must not become `Lam7`. The module's rule is that chord symbols stay
    as letters in every language, and the cheapest place to enforce that is
    here rather than trusting every call site to know it.
  */
  const m = /^([A-G])([b#]*)$/.exec(note.trim())
  if (!m) return note
  const [, letter, rest] = m
  const i = LETTERS.indexOf(letter)
  if (i < 0) return note
  const accidental = rest.replace(/b/g, '♭').replace(/#/g, '♯')
  return table[i] + accidental
}

/** A list of notes, each renamed. */
export function noteNames(notes: string[], locale: Locale): string[] {
  return notes.map((n) => noteName(n, locale))
}

/**
 * A whole chord symbol in solfège — opt-in, and off by default.
 *
 * The module's standing rule is that chord symbols stay as letters, and the
 * rule is right as a default: chord sheets in Spain, Brazil, France and Japan
 * are written `Am F G7`, so a player reading from a sheet and looking at this
 * app needs the two to say the same thing. Renaming them by default would put
 * the app out of step with the paper in front of them.
 *
 * But it is a default, not a law. Spanish, Portuguese and French *speak* chords
 * in solfège — "La menor", "Fa", "Sol7" — and plenty of method books print
 * them that way. A learner who thinks in Do-Re-Mi reads `Lam` faster than `Am`,
 * and telling them they may not have it is the app being precious about its own
 * consistency.
 *
 * So: the root is renamed and everything after it is left exactly alone.
 * `Am7` becomes `Lam7`, `F#m7b5` becomes `Fa#m7b5`, `D/F#` becomes `Ré/Fa#` —
 * qualities, extensions and alterations are notation, not language.
 */
export function chordName(symbol: string, locale: Locale, solfege: boolean): string {
  if (!solfege || !usesSolfege(locale)) return symbol
  // A slash chord is two roots with a suffix each; both sides get the same rule.
  return symbol
    .split('/')
    .map((part) => {
      const m = /^([A-G])([b#]*)(.*)$/.exec(part.trim())
      if (!m) return part
      const [, letter, accidental, rest] = m
      /*
        ASCII accidentals here, not ♯ and ♭.

        `noteName` prints the typographic symbols, which is right in prose and
        on the keyboard. Inside a chord symbol it is not: the suffix is ASCII
        notation — `m7b5`, `#11` — so a typographic root produces `Fa♯m7b5`,
        two conventions inside one word. The symbol stays one word.
      */
      return noteName(letter, locale) + accidental + rest
    })
    .join('/')
}

/** Mode names, in each language that has its own. */
const MODES: Record<string, Record<string, string>> = {
  es: { ionian: 'jónico', dorian: 'dórico', phrygian: 'frigio', lydian: 'lidio',
        mixolydian: 'mixolidio', aeolian: 'eólico', locrian: 'locrio' },
  pt: { ionian: 'jônio', dorian: 'dórico', phrygian: 'frígio', lydian: 'lídio',
        mixolydian: 'mixolídio', aeolian: 'eólio', locrian: 'lócrio' },
  fr: { ionian: 'ionien', dorian: 'dorien', phrygian: 'phrygien', lydian: 'lydien',
        mixolydian: 'mixolydien', aeolian: 'éolien', locrian: 'locrien' },
  ja: { ionian: 'アイオニアン', dorian: 'ドリアン', phrygian: 'フリジアン', lydian: 'リディアン',
        mixolydian: 'ミクソリディアン', aeolian: 'エオリアン', locrian: 'ロクリアン' },
}

/**
 * A key's name, whole, in the reader's language.
 *
 * `centreLabel` produced "F Ionian" and that string went everywhere — the key
 * chip, the palette heading, the brief, half the explanation sentences. So a
 * French reader got French prose with an English key name embedded in it,
 * which is not a translation with a gap in it so much as a sentence in two
 * languages.
 *
 * Both halves move: the tonic through the same solfège table the keyboard
 * uses, the mode through its own name in that language. English and Japanese
 * keep letters for the tonic, which is what their chord charts use.
 */
export function keyLabel(tonic: string, mode: string, locale: Locale): string {
  const modes = MODES[locale]
  const named = modes?.[mode] ?? mode.charAt(0).toUpperCase() + mode.slice(1)
  return `${noteName(tonic, locale)} ${named}`
}

/**
 * Scale qualities, per language. Modes come from MODES above; these are the
 * rest of what a chord-scale can be called.
 */
const QUALITIES: Record<string, Record<string, string>> = {
  es: { 'major pentatonic': 'pentatónica mayor', 'minor pentatonic': 'pentatónica menor',
        'harmonic minor': 'menor armónica', 'melodic minor': 'menor melódica',
        'harmonic major': 'mayor armónica', 'natural minor': 'menor natural',
        'whole tone': 'de tonos enteros', 'phrygian dominant': 'frigia dominante',
        'lydian dominant': 'lidia dominante', 'super locrian': 'superlocria',
        'lydian augmented': 'lidia aumentada', major: 'mayor', minor: 'menor' },
  pt: { 'major pentatonic': 'pentatônica maior', 'minor pentatonic': 'pentatônica menor',
        'harmonic minor': 'menor harmônica', 'melodic minor': 'menor melódica',
        'harmonic major': 'maior harmônica', 'natural minor': 'menor natural',
        'whole tone': 'de tons inteiros', 'phrygian dominant': 'frígia dominante',
        'lydian dominant': 'lídia dominante', 'super locrian': 'superlócria',
        'lydian augmented': 'lídia aumentada', major: 'maior', minor: 'menor' },
  fr: { 'major pentatonic': 'pentatonique majeure', 'minor pentatonic': 'pentatonique mineure',
        'harmonic minor': 'mineure harmonique', 'melodic minor': 'mineure mélodique',
        'harmonic major': 'majeure harmonique', 'natural minor': 'mineure naturelle',
        'whole tone': 'par tons', 'phrygian dominant': 'phrygienne dominante',
        'lydian dominant': 'lydienne dominante', 'super locrian': 'superlocrienne',
        'lydian augmented': 'lydienne augmentée', major: 'majeure', minor: 'mineure' },
  ja: { 'major pentatonic': 'メジャーペンタトニック', 'minor pentatonic': 'マイナーペンタトニック',
        'harmonic minor': 'ハーモニックマイナー', 'melodic minor': 'メロディックマイナー',
        'harmonic major': 'ハーモニックメジャー', 'natural minor': 'ナチュラルマイナー',
        'whole tone': 'ホールトーン', 'phrygian dominant': 'フリジアンドミナント',
        'lydian dominant': 'リディアンドミナント', 'super locrian': 'スーパーロクリアン',
        'lydian augmented': 'リディアンオーグメンテッド', major: 'メジャー', minor: 'マイナー' },
}

/**
 * A chord-scale's display name, in the reader's language.
 *
 * `tonal` hands these over as "C Major Pentatonic" and they were going to the
 * screen unchanged, so the scale chooser stayed in English inside an otherwise
 * French panel. Splits on the tonic exactly as `keyLabel` does, then looks the
 * remainder up as a mode first and a quality second — alterations like `b13`
 * or `#11` are notation and pass through untouched.
 */
export function scaleLabel(display: string, locale: Locale): string {
  const m = /^([A-G][b#]*)\s+(.*)$/.exec(display.trim())
  if (!m) return display
  const [, tonic, rest] = m
  const key = rest.toLowerCase()
  const named = MODES[locale]?.[key] ?? QUALITIES[locale]?.[key]
  if (named) return `${noteName(tonic, locale)} ${named}`
  /*
    Unknown, usually because it carries an alteration. Rename the tonic, keep
    the rest: "Sol lydian b7" is half-translated and still readable, where
    "G lydian b7" inside French prose is not.
  */
  return `${noteName(tonic, locale)} ${rest}`
}
