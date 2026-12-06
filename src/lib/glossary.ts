import { GLOSSARIES } from './glossary.i18n'
import type { Locale } from './i18n/locale'
/**
 * The words the explanations use, explained where they are used.
 *
 * A level control asks people to classify themselves before they have seen
 * anything, and most never touch it — so the text either talks over the reader
 * or under them. Explaining each term at the point it appears means one voice
 * for everybody: the sentence stays short, and the word carries its own
 * definition for whoever needs it.
 *
 * Definitions are deliberately one or two sentences and free of other jargon.
 * A definition that needs its own glossary has failed.
 */

export interface Entry {
  term: string
  /** Other spellings and inflections that should light up the same entry. */
  aliases?: string[]
  short: string
}

export const GLOSSARY: Entry[] = [
  {
    term: 'tonic',
    short: 'Home. The note and chord the music is measured from, and the one it sounds finished on.',
  },
  {
    term: 'subdominant',
    short: 'The chord a fourth above home. It moves away without much tension — the feeling of setting off.',
  },
  {
    term: 'dominant',
    short: 'The chord a fifth above home. It builds the strongest pull back to the tonic of any chord in the key.',
  },
  {
    term: 'diatonic',
    aliases: ['in the key'],
    short: 'Built only from the notes of the key, with nothing borrowed or altered.',
  },
  {
    term: 'chromatic',
    short: 'Using a note the key does not contain. That note is what makes the chord stand out.',
  },
  {
    term: 'modal interchange',
    aliases: ['borrowed chord', 'borrowed'],
    short:
      'Taking a chord from a scale that shares the same home note but is brighter or darker. The key does not change — only the shade. Some books also call secondary dominants "borrowed".',
  },
  {
    term: 'secondary dominant',
    short:
      'A chord that acts as the dominant of some chord other than home, treating that chord as if it were home for a moment.',
  },
  {
    term: 'tritone substitution',
    aliases: ['tritone sub'],
    short:
      'Replacing a dominant chord with the one a tritone away. They share the two notes that create the pull, so it resolves the same way with a different bass.',
  },
  {
    term: 'chromatic mediant',
    short:
      'A chord whose root is a third from home but which belongs to no scale the key implies. It sounds lit from somewhere else.',
  },
  {
    term: 'cadence',
    short: 'The chord move a phrase ends on — how the music comes to rest, or declines to.',
  },
  {
    term: 'suspension',
    aliases: ['suspended', 'sus4', 'sus2'],
    short:
      'The third of a chord replaced by the note next to it. With no third the chord is neither major nor minor; it simply hangs. Older books use it for any held-over note that then steps down.',
  },
  {
    term: 'voice leading',
    short:
      'How the individual notes move from one chord to the next. Small moves and held notes sound smooth; large leaps sound abrupt.',
  },
  {
    term: 'chord-scale',
    short: 'The scale that fits a particular chord in a particular context — what you can play over it.',
  },
  {
    term: 'modulation',
    aliases: ['modulates'],
    short:
      'The key itself changing and staying changed, so everything after it is measured from a new home note. A two-chord detour is not one: that "tonicises".',
  },
  {
    term: 'pivot',
    short:
      'A chord that belongs to both the old key and the new one, used as the hinge between them so the change feels prepared.',
  },
  {
    term: 'mode',
    aliases: ['modes', 'modal'],
    short:
      'One of seven scales built from the same notes but treating a different note as home. They run from bright to dark: Lydian, Ionian, Mixolydian, Dorian, Aeolian, Phrygian, Locrian.',
  },
  {
    term: 'leading tone',
    short: 'The note a semitone below home. It leans hard on the tonic, which is most of what makes a dominant pull.',
  },
  { term: 'semitone', short: 'The smallest step in this music — one fret on a guitar.' },
  { term: 'whole tone', short: 'Two semitones. Two frets.' },
  {
    term: 'scale degree',
    aliases: ['degree'],
    short: 'Which note of the scale something is built on, counting up from home as 1.',
  },
  {
    term: 'Roman numeral',
    aliases: ['numeral'],
    short:
      'A chord named by its scale degree rather than its letter, so the same numeral describes the same move in every key. Capitals are major, lower case minor; some books write all capitals.',
  },
  {
    term: 'inversion',
    aliases: ['inverted'],
    short: 'The same chord with a note other than its root in the bass.',
  },
  {
    term: 'resolve',
    aliases: ['resolves', 'resolution', 'unresolved'],
    short: 'A note or chord moving to the one it has been leaning towards, releasing the tension.',
  },
  {
    term: 'tension',
    short: 'How far a chord sits from home, and so how much it makes you expect to return.',
  },
  {
    term: 'tonicises',
    aliases: ['tonicise', 'tonicised'],
    short: 'Treats a chord other than home as if it were home, briefly, without changing the key.',
  },
  {
    term: 'perfect cadence',
    short: 'V–I ending a phrase: the most final ending a key has.',
  },
  {
    term: 'plagal cadence',
    short: 'IV–I ending a phrase. Softer than V–I; in rock about as common.',
  },
  {
    term: 'deceptive cadence',
    short: 'V heading home but landing elsewhere, usually on vi.',
  },
  {
    term: 'half cadence',
    short: 'A phrase that stops on V instead of home. It sounds open.',
  },
  {
    term: 'relative key',
    aliases: ['relative minor', 'relative major'],
    short: 'Major and minor keys with the same notes: C major and A minor.',
  },
  {
    term: 'parallel key',
    aliases: ['parallel minor', 'parallel major'],
    short: 'Major and minor keys on one home note: C major and C minor.',
  },
]

/**
 * One index and one pattern per language, built on first use.
 *
 * The glossary matches words in the prose, so it only works if its terms are
 * the words that language's phrasebook writes. When the composer spoke only
 * English this was a single global table; the moment it stopped, that table
 * matched nothing in four languages and every definition silently disappeared.
 */
interface Book {
  byKey: Map<string, Entry>
  pattern: RegExp
}

const books = new Map<Locale, Book>()

function bookFor(locale: Locale): Book {
  const cached = books.get(locale)
  if (cached) return cached
  const entries = locale === 'en' ? GLOSSARY : (GLOSSARIES[locale] ?? GLOSSARY)
  const byKey = new Map<string, Entry>()
  for (const e of entries) {
    byKey.set(e.term.toLowerCase(), e)
    for (const a of e.aliases ?? []) byKey.set(a.toLowerCase(), e)
  }
  const book = { byKey, pattern: patternFor([...byKey.keys()], locale) }
  books.set(locale, book)
  return book
}

/**
 * One expression matching every term, longest first.
 *
 * Longest first matters: "dominant" is inside "secondary dominant", and
 * matching the short one would explain the wrong thing.
 */
function patternFor(keys: string[], locale: Locale): RegExp {
  const alt = keys
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')
  /*
    `\b` is defined against ASCII word characters, so it does not fire either
    side of Japanese text — a term would never match. Japanese also has no
    spaces to anchor to, so there it matches bare.

    Nor does it fire after an accented letter: "pivô" followed by a space is
    two non-word characters to `\b`, so a Portuguese term ending in ô never
    matched. The other languages anchor on Unicode letters instead.
  */
  return locale === 'ja'
    ? new RegExp(`(${alt})`, 'giu')
    : new RegExp(`(?<![\\p{L}\\p{N}])(${alt})(?![\\p{L}\\p{N}])`, 'giu')
}

export function lookup(word: string, locale: Locale = 'en'): Entry | null {
  return bookFor(locale).byKey.get(word.toLowerCase()) ?? null
}

export interface Segment {
  text: string
  /** Set when this run of text is a glossary term. */
  entry?: Entry
  /** Set when the source marked it with ** ** for emphasis. */
  strong?: boolean
}

/**
 * Split explanation text into plain runs, emphasised runs and glossary terms.
 *
 * Emphasis is resolved first so a `**bold**` marker never swallows a term or
 * vice versa; each bold run is then scanned for terms of its own.
 */
export function segment(text: string, locale: Locale = 'en'): Segment[] {
  const out: Segment[] = []
  for (const chunk of text.split(/(\*\*[^*]+\*\*)/g)) {
    if (!chunk) continue
    const strong = chunk.startsWith('**') && chunk.endsWith('**')
    const body = strong ? chunk.slice(2, -2) : chunk
    let last = 0
    bookFor(locale).pattern.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = bookFor(locale).pattern.exec(body)) !== null) {
      if (m.index > last) out.push({ text: body.slice(last, m.index), strong })
      out.push({ text: m[0], entry: lookup(m[0], locale) ?? undefined, strong })
      last = m.index + m[0].length
    }
    if (last < body.length) out.push({ text: body.slice(last), strong })
  }
  return out
}
