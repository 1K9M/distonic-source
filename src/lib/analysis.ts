import { Chord, Interval, Mode, Note, Scale } from 'tonal'
import { centreNotes } from './key.ts'
import { normaliseSymbol } from './parser.ts'
import type { ChordOccurrence } from './parser.ts'
import { scaleName } from './scales.ts'
import { BRIGHTNESS, degree, fifthsApart } from './theory/scales.ts'
import { MODES } from './types.ts'
import type { Pivot } from './pivot'
import type {
  ChordAnalysis,
  HarmonicFunction,
  ModeName,
  Relationship,
  TonalCentre,
} from './types'

/**
 * Chord-in-context analysis.
 *
 * Everything is computed relative to a *tonal centre* (root + mode), never a
 * major/minor key, and relationships are tested in a fixed order of
 * explanatory power:
 *
 *   secondary dominant -> tritone sub -> modal interchange -> chromatic mediant
 *
 * Secondary dominants come first because D7 in C is diatonic to C Lydian and
 * would otherwise be filed as interchange, which tells a player nothing about
 * why it is there.
 */

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']

/** The scale degree whose alteration *is* the mode's identity. */
const CHARACTERISTIC_DEGREE: Partial<Record<ModeName, number>> = {
  dorian: 6,
  phrygian: 2,
  lydian: 4,
  mixolydian: 7,
  locrian: 5,
}

/**
 * What a degree does in a mode.
 *
 * Exported so the key palette colours its chords by the same rule the ribbon
 * does — two tables that mean the same thing drift, and the moment they drift
 * the same chord is two colours on one screen.
 */
export function functionForDegree(mode: ModeName, degree: number): HarmonicFunction {
  return CHARACTERISTIC_DEGREE[mode] === degree ? 'modal' : DEGREE_FUNCTION[degree]
}

const DEGREE_FUNCTION: Record<number, HarmonicFunction> = {
  1: 'tonic',
  2: 'subdominant',
  3: 'tonic',
  4: 'subdominant',
  5: 'dominant',
  6: 'tonic',
  7: 'dominant',
}

/**
 * Parallel scales we'll accept as an interchange source.
 *
 * Split deliberately. Anything reachable from a parallel *mode* is everyday
 * rock borrowing (bIII, bVI, bVII, iv, bII) and gets called interchange. The
 * exotic sources only come into play after chromatic mediance has had its
 * turn, which is what stops E major in C being filed as "borrowed from C
 * harmonic major" — a true but useless statement.
 */
const MODE_SOURCES: string[] = [...MODES]
const EXOTIC_SOURCES: string[] = ['harmonic minor', 'melodic minor', 'harmonic major']
/** Modes with a minor third over the tonic. */
const MINOR_FAMILY = ['aeolian', 'dorian', 'phrygian', 'locrian'] as const

/**
 * The modes in order of brightness (theory/scales.ts), which is the order of
 * plausibility as a borrowing source: a song borrows from its neighbours first.
 *
 * `sourcesContaining` used to return them in MODES order, so B Ionian — three
 * steps of brightness away — beat B Dorian for a song in B aeolian, and the
 * drawer named a source nobody would hear. The rotation that produces the
 * chord-scale starts from the first source, which is how that became E Lydian
 * (A#, D#) on Hotel California's E major instead of E Mixolydian.
 */

/** Modes whose fifth degree carries a minor triad, so V needs a raised third. */
const MINOR_FIFTH_MODES: string[] = ['aeolian', 'dorian', 'phrygian']

type TriadQuality = 'major' | 'minor' | 'diminished' | 'augmented'

interface ChordFacts {
  chord: ReturnType<typeof Chord.get>
  root: string
  rootChroma: number
  notes: string[]
  chromas: number[]
  triadQuality: TriadQuality | null
  isDominantSeventh: boolean
  hasThird: boolean
}

function chordFacts(symbol: string): ChordFacts | null {
  const chord = Chord.get(normaliseSymbol(symbol))
  if (chord.empty || !chord.tonic) return null
  const root = Note.pitchClass(chord.tonic)
  const rootChroma = Note.chroma(root)
  if (rootChroma === undefined) return null

  const notes = chord.notes
  const chromas = notes.map((n) => Note.chroma(n)).filter((n): n is number => n !== undefined)
  const hasThird = chord.intervals.includes('3M') || chord.intervals.includes('3m')

  let triadQuality: TriadQuality | null = null
  if (hasThird) {
    const major = chord.intervals.includes('3M')
    if (major && chord.intervals.includes('5A')) triadQuality = 'augmented'
    else if (!major && chord.intervals.includes('5d')) triadQuality = 'diminished'
    else triadQuality = major ? 'major' : 'minor'
  }

  const isDominantSeventh =
    chord.intervals.includes('3M') && chord.intervals.includes('7m')

  return { chord, root, rootChroma, notes, chromas, triadQuality, isDominantSeventh, hasThird }
}

// ---------------------------------------------------------------- numerals ---

interface DegreeInfo {
  numeral: string // "bVII", "#IV", "V" — always uppercase, no quality
  degreeNumber: number // 1-7
  alteration: number // -2..+2
  semitones: number // 0-11 above the tonic
}

function degreeOf(tonic: string, root: string): DegreeInfo {
  // theory/ names the degree; past doubly altered it declines and tonal's reading stands (CONVENTIONS.md §2).
  const d = degree(tonic, root)
  if (d) return { numeral: d.numeral, degreeNumber: d.number, alteration: d.alteration, semitones: d.semitones }
  const iv = Interval.get(Interval.distance(tonic, root))
  const num = ((iv.num ?? 1) - 1) % 7
  const alt = iv.alt ?? 0
  const acc = alt < 0 ? 'b'.repeat(-alt) : alt > 0 ? '#'.repeat(alt) : ''
  const semitones = ((Note.chroma(root)! - Note.chroma(tonic)!) % 12 + 12) % 12
  return {
    numeral: acc + ROMAN[num],
    degreeNumber: num + 1,
    alteration: alt,
    semitones,
  }
}

/** Quality decoration appended to a numeral, e.g. "7", "maj7", "ø7". */
function numeralSuffix(f: ChordFacts): string {
  const type = f.chord.type
  if (!f.hasThird) return '' // power chords, sus, quartal: no quality claimed
  if (type.includes('half-diminished')) return 'ø7'
  if (type.includes('diminished seventh')) return '°7'
  if (f.triadQuality === 'diminished') return '°'
  if (f.triadQuality === 'augmented') return '+'
  const has = (i: string) => f.chord.intervals.includes(i)
  if (has('7M')) return has('9M') ? 'maj9' : 'maj7'
  if (has('7m')) {
    if (has('13M')) return '13'
    if (has('9M') || has('9m') || has('9A')) return '9'
    return '7'
  }
  if (has('6M')) return '6'
  return ''
}

function caseNumeral(numeral: string, quality: TriadQuality | null): string {
  const lower = quality === 'minor' || quality === 'diminished'
  const acc = numeral.match(/^[b#]*/)?.[0] ?? ''
  const body = numeral.slice(acc.length)
  return acc + (lower ? body.toLowerCase() : body)
}

// -------------------------------------------------------------- the engine ---

export interface AnalysisContext {
  /** The chord that follows, used to disambiguate dominant functions. */
  nextSymbol?: string
}

export function analyseChord(
  symbol: string,
  centre: TonalCentre,
  context: AnalysisContext = {},
): ChordAnalysis {
  const f = chordFacts(symbol)
  const scale = centreNotes(centre)
  const scaleChromas = new Set(scale.map((n) => Note.chroma(n)!))
  const tonicChroma = Note.chroma(centre.tonic)!

  if (!f) {
    return {
      romanNumeral: '?',
      qualityCertain: false,
      function: 'chromatic',
      isDiatonic: false,
      nonKeyNotes: [],
      relationship: 'unknown',
      chordScales: [],
      symbol,
      root: '',
      bass: null,
      notes: [],
      chordName: 'unrecognised',
      degree: null,
      semitonesFromTonic: 0,
      tension: 1,
      borrowedFrom: [],
      target: null,
    }
  }

  const deg = degreeOf(centre.tonic, f.root)
  const isDiatonic = f.chromas.every((c) => scaleChromas.has(c))
  const nonKeyNotes = f.notes.filter((n) => !scaleChromas.has(Note.chroma(n)!))
  const diatonicDegreeIndex = scale.findIndex((n) => Note.chroma(n) === f.rootChroma)
  const modeTriads = Mode.triads(centre.mode, centre.tonic)

  // Casing: from the real quality when we know it, otherwise from what the
  // mode says lives on that degree. A 5 chord in Phrygian reads "i", not "I".
  let castQuality = f.triadQuality
  if (!castQuality && diatonicDegreeIndex >= 0) {
    const t = Chord.get(modeTriads[diatonicDegreeIndex])
    castQuality = t.intervals.includes('5d')
      ? 'diminished'
      : t.intervals.includes('3M')
        ? 'major'
        : 'minor'
  }

  const { relationship, target, borrowedFrom, numeralOverride } = classify(
    f,
    centre,
    scale,
    isDiatonic,
    context,
  )

  const bass = f.chord.bass ? Note.pitchClass(f.chord.bass) : null
  const slash = bass && Note.chroma(bass) !== f.rootChroma ? `/${bass}` : ''

  const romanNumeral =
    numeralOverride ?? caseNumeral(deg.numeral, castQuality) + numeralSuffix(f) + slash

  const fn: HarmonicFunction = isDiatonic
    ? CHARACTERISTIC_DEGREE[centre.mode] === deg.degreeNumber
      ? 'modal'
      : DEGREE_FUNCTION[deg.degreeNumber]
    : relationship === 'modal-interchange'
      ? 'modal'
      : relationship === 'minor-dominant'
        ? 'dominant'
        : 'chromatic'

  const cof = circleOfFifthsDistance(f.rootChroma, tonicChroma)
  let tension: number
  if (isDiatonic) tension = deg.degreeNumber === 1 ? 0 : 0.08 + cof * 0.05
  // The minor key's V is an everyday chord that badly wants to resolve: it
  // belongs near the diatonic dominant, not out with the chromaticism.
  else if (relationship === 'modal-interchange' || relationship === 'minor-dominant')
    tension = 0.45 + cof * 0.03
  else tension = 0.62 + cof * 0.03
  tension = Math.max(0, Math.min(1, tension + 0.05 * nonKeyNotes.length))

  return {
    romanNumeral,
    qualityCertain: f.hasThird,
    function: fn,
    isDiatonic,
    nonKeyNotes,
    relationship,
    chordScales: chordScalesFor(f, centre, scale, relationship, target, borrowedFrom),
    symbol,
    root: f.root,
    bass,
    notes: f.notes,
    chordName: f.chord.name || f.chord.symbol,
    degree: diatonicDegreeIndex >= 0 ? diatonicDegreeIndex + 1 : null,
    semitonesFromTonic: deg.semitones,
    tension,
    borrowedFrom,
    target,
  }
}

// ------------------------------------------------------------ relationships ---

interface Classification {
  relationship: Relationship
  target: string | null
  borrowedFrom: string[]
  numeralOverride?: string
}

/** Numeral of a diatonic degree, cased by the mode's own triad quality. */
function diatonicNumeral(centre: TonalCentre, scale: string[], note: string): string | null {
  const idx = scale.findIndex((n) => Note.chroma(n) === Note.chroma(note))
  if (idx < 0) return null
  const t = Chord.get(Mode.triads(centre.mode, centre.tonic)[idx])
  const quality: TriadQuality = t.intervals.includes('5d')
    ? 'diminished'
    : t.intervals.includes('3M')
      ? 'major'
      : 'minor'
  const d = degreeOf(centre.tonic, scale[idx])
  return caseNumeral(d.numeral, quality) + (quality === 'diminished' ? '°' : '')
}

/**
 * Every relationship test, run once, each with the condition that made it
 * fire. `classify` takes the first in its fixed order of explanatory power;
 * `relationshipCandidates` returns them all (song-notes pilot, B2), so a
 * chord two tests accept can be written up as two readings instead of one.
 */
interface Predicates {
  secondary: { target: string } | null
  resolvesToSub: boolean
  tritone: { target: string } | null
  minorDominant: boolean
  /** Every parallel mode containing the chord, nearest first (what the minor key's V reports). */
  allModes: string[]
  /** The ones a borrowing is read from first. */
  fromModes: string[]
  /** Major-family modes in a minor key: read only when nothing else claims the chord (D489). */
  fromLateModes: string[]
  fromExotic: string[]
  mediant: boolean
  secondaryOnTrust: { target: string } | null
}

function predicates(f: ChordFacts, centre: TonalCentre, scale: string[], context: AnalysisContext): Predicates {
  const tonicChroma = Note.chroma(centre.tonic)!
  const hasContext = !!context.nextSymbol
  const nextRoot = context.nextSymbol ? Chord.get(normaliseSymbol(context.nextSymbol)).tonic : null
  const nextChroma = nextRoot ? Note.chroma(nextRoot) : undefined

  // --- secondary dominant: V of some diatonic degree other than the tonic ---
  //
  // A real dominant 7th is self-identifying. A plain major triad is not — E in
  // C is V/vi only if it actually goes to Am; standing alone it is a mediant.
  const secTargetChroma = (f.rootChroma + 5) % 12
  const secTarget = scale.find((n) => Note.chroma(n) === secTargetChroma)
  const secTargetOk =
    !!secTarget &&
    secTargetChroma !== tonicChroma &&
    diatonicNumeral(centre, scale, secTarget)?.includes('°') !== true
  const secOk =
    secTargetOk &&
    (f.isDominantSeventh || (f.triadQuality === 'major' && nextChroma === secTargetChroma))

  // --- tritone sub: a dominant a semitone above its target -----------------
  //
  // Defined by its resolution, so we insist on seeing it — except for the
  // canonical standalone bII7, where the target is the tonic itself.
  const subTargetChroma = (f.rootChroma + 11) % 12
  const subTarget = scale.find((n) => Note.chroma(n) === subTargetChroma)
  const subOk =
    f.isDominantSeventh &&
    !!subTarget &&
    (nextChroma === subTargetChroma || (!hasContext && subTargetChroma === tonicChroma))

  // --- the minor key's own dominant ----------------------------------------
  //
  // F# major in B aeolian is not borrowed from B Ionian, however true it is
  // that B Ionian contains it: it is the cadence the mode cannot spell, and
  // A# is a leading tone pulling *up* to B. The secondary-dominant branch
  // cannot catch it, because its target is the tonic and a chord cannot
  // tonicise its own key — which is exactly why it used to fall through to
  // interchange and get explained as weather.
  const minorDominant =
    MINOR_FIFTH_MODES.includes(centre.mode) &&
    (f.rootChroma + 5) % 12 === tonicChroma &&
    (f.triadQuality === 'major' || f.isDominantSeventh)

  // --- modal interchange, everyday flavour ---------------------------------
  //
  // Parallel Lydian is struck off for a song already in Ionian. The only
  // chords it adds are the ones built on #4 — II major, vii minor, #iv° —
  // and no analysis of a major-key pop song explains those as borrowing. II
  // is V/V; the sources call Yesterday's G "V-of-V", not "borrowed from F
  // Lydian", and F Lydian's B natural contradicts a song that is otherwise
  // all Bb.
  const modeSources =
    centre.mode === 'ionian' ? MODE_SOURCES.filter((m) => m !== 'lydian') : MODE_SOURCES
  /*
    D489: in a minor-family key, Lydian and Mixolydian are the last place a
    chord is said to be borrowed from. D–F♯–A fits C Lydian, but nobody hears
    Toxic's D as Lydian colour in C minor: it is a major chord a fifth above
    v, read as V/v. So the minor-side modes and the parallel major (Ionian:
    the Picardy third, the major key's vi and iii) go first, then the
    mediant and "V of a degree the key has", and only then Lydian or
    Mixolydian.
  */
  const minorKey = (MINOR_FAMILY as readonly string[]).includes(centre.mode)
  const lateSource = (m: string) => minorKey && (m === 'lydian' || m === 'mixolydian')
  const allModes = sourcesContaining(f, centre, modeSources)

  // --- chromatic mediant ---------------------------------------------------
  const interval = (((f.rootChroma - tonicChroma) % 12) + 12) % 12
  const isThirdRelated = [3, 4, 8, 9].includes(interval)

  return {
    secondary: secOk ? { target: diatonicNumeral(centre, scale, secTarget!)! } : null,
    resolvesToSub: subOk && nextChroma === subTargetChroma,
    tritone: subOk ? { target: diatonicNumeral(centre, scale, subTarget!)! } : null,
    minorDominant,
    allModes,
    fromModes: allModes.filter((m) => !lateSource(m.slice(centre.tonic.length + 1))),
    fromLateModes: allModes.filter((m) => lateSource(m.slice(centre.tonic.length + 1))),
    fromExotic: sourcesContaining(f, centre, EXOTIC_SOURCES),
    mediant: isThirdRelated && (f.triadQuality === 'major' || f.triadQuality === 'minor'),
    // A plain major triad that does not resolve is normally too weak a claim to
    // call a secondary dominant, which is why the first test insists on hearing
    // the resolution. But once interchange and mediance have both declined it,
    // "V of a degree this key actually has" is the only reading left that says
    // anything, and it is the one the books give.
    secondaryOnTrust: secTargetOk && f.triadQuality === 'major' ? { target: diatonicNumeral(centre, scale, secTarget!)! } : null,
  }
}

function classify(
  f: ChordFacts,
  centre: TonalCentre,
  scale: string[],
  isDiatonic: boolean,
  context: AnalysisContext,
): Classification {
  if (isDiatonic) return { relationship: 'diatonic', target: null, borrowedFrom: [] }
  const p = predicates(f, centre, scale, context)

  if (p.secondary && !p.resolvesToSub)
    return { relationship: 'secondary-dominant', target: p.secondary.target, borrowedFrom: [], numeralOverride: `V/${p.secondary.target}` }
  if (p.tritone)
    return { relationship: 'tritone-sub', target: p.tritone.target, borrowedFrom: [], numeralOverride: `subV/${p.tritone.target}` }
  // The parallel modes that do contain the minor key's dominant are still
  // worth naming — the brightness fact reads them — but they are not why the
  // chord is there.
  if (p.minorDominant) return { relationship: 'minor-dominant', target: null, borrowedFrom: p.allModes }

  const borrowedFrom = [...p.fromModes, ...p.fromExotic]
  if (p.fromModes.length > 0) return { relationship: 'modal-interchange', target: null, borrowedFrom }
  if (p.mediant) return { relationship: 'chromatic-mediant', target: null, borrowedFrom }
  if (p.secondaryOnTrust)
    return { relationship: 'secondary-dominant', target: p.secondaryOnTrust.target, borrowedFrom: [], numeralOverride: `V/${p.secondaryOnTrust.target}` }
  if (p.fromLateModes.length > 0) return { relationship: 'modal-interchange', target: null, borrowedFrom: [...p.fromLateModes, ...p.fromExotic] }
  if (p.fromExotic.length > 0) return { relationship: 'modal-interchange', target: null, borrowedFrom }
  return { relationship: 'unknown', target: null, borrowedFrom }
}

/** One relationship a chord satisfies, with the condition that makes it so. */
export interface RelationshipCandidate {
  relationship: Exclude<Relationship, 'diatonic' | 'unknown'>
  /** The numeral this reading gives the chord: `V/vi`, `subV/I`, `III`. */
  numeral: string
  target: string | null
  borrowedFrom: string[]
  /** Why it fires, as a fact: `dominant seventh`, `resolves to vi`, `third-related root`. */
  condition: string
}

/**
 * Every relationship the engine's tests accept for this chord, in the order
 * `classify` tries them — the first is the one `analyseChord` reports. Empty
 * for a diatonic or unreadable chord. Additive: nothing here changes a
 * reading.
 */
export function relationshipCandidates(symbol: string, centre: TonalCentre, context: AnalysisContext = {}): RelationshipCandidate[] {
  const f = chordFacts(symbol)
  if (!f) return []
  const scale = centreNotes(centre)
  const scaleChromas = new Set(scale.map((n) => Note.chroma(n)!))
  if (f.chromas.every((c) => scaleChromas.has(c))) return []
  const p = predicates(f, centre, scale, context)
  const deg = degreeOf(centre.tonic, f.root)
  const plain = caseNumeral(deg.numeral, f.triadQuality) + numeralSuffix(f)
  const out: RelationshipCandidate[] = []
  if (p.secondary)
    out.push({ relationship: 'secondary-dominant', numeral: `V/${p.secondary.target}`, target: p.secondary.target, borrowedFrom: [], condition: f.isDominantSeventh ? 'dominant seventh' : `resolves to ${p.secondary.target}` })
  if (p.tritone) out.push({ relationship: 'tritone-sub', numeral: `subV/${p.tritone.target}`, target: p.tritone.target, borrowedFrom: [], condition: p.resolvesToSub ? `dominant seventh a semitone above ${p.tritone.target}, and it resolves there` : 'dominant seventh on bII, standing alone' })
  if (p.minorDominant) out.push({ relationship: 'minor-dominant', numeral: plain, target: null, borrowedFrom: p.allModes, condition: 'major chord on the fifth of a mode whose v is minor' })
  if (p.fromModes.length > 0)
    out.push({ relationship: 'modal-interchange', numeral: plain, target: null, borrowedFrom: [...p.fromModes, ...p.fromExotic], condition: `every note is in ${p.fromModes[0]}` })
  if (p.mediant) out.push({ relationship: 'chromatic-mediant', numeral: plain, target: null, borrowedFrom: [], condition: 'root a third from the tonic, major or minor triad' })
  // The last two tests are fallbacks: classify reaches them only when every
  // test above declined, so they are a reading only when nothing else is.
  if (out.length === 0 && p.secondaryOnTrust)
    out.push({ relationship: 'secondary-dominant', numeral: `V/${p.secondaryOnTrust.target}`, target: p.secondaryOnTrust.target, borrowedFrom: [], condition: `major triad a fifth above ${p.secondaryOnTrust.target}, which does not follow` })
  if (out.length === 0 && p.fromLateModes.length > 0)
    out.push({ relationship: 'modal-interchange', numeral: plain, target: null, borrowedFrom: [...p.fromLateModes, ...p.fromExotic], condition: `every note is in ${p.fromLateModes[0]}` })
  if (out.length === 0 && p.fromExotic.length > 0)
    out.push({ relationship: 'modal-interchange', numeral: plain, target: null, borrowedFrom: p.fromExotic, condition: `every note is in ${p.fromExotic[0]}` })
  return out
}

/** Parallel scales on the centre's tonic that contain every note of the chord. */
function sourcesContaining(f: ChordFacts, centre: TonalCentre, sources: string[]): string[] {
  const out: string[] = []
  for (const source of sources) {
    if (source === centre.mode) continue
    const s = Scale.get(`${centre.tonic} ${source}`)
    if (s.empty) continue
    const chromas = new Set(s.notes.map((n) => Note.chroma(n)!))
    if (f.chromas.every((c) => chromas.has(c))) out.push(`${centre.tonic} ${source}`)
  }
  // Nearest in brightness first; anything off the modal wheel keeps its place
  // behind them. See BRIGHTNESS.
  const rank = (name: string) => {
    const i = BRIGHTNESS.indexOf(name.slice(centre.tonic.length + 1) as ModeName)
    return i < 0 ? 99 : Math.abs(i - BRIGHTNESS.indexOf(centre.mode))
  }
  return out.sort((a, b) => rank(a) - rank(b))
}

// ------------------------------------------------------------- chord scales ---

function chordScalesFor(
  f: ChordFacts,
  centre: TonalCentre,
  scale: string[],
  relationship: Relationship,
  target: string | null,
  borrowedFrom: string[],
): string[] {
  const out: string[] = []
  const push = (s: string) => {
    if (s && !out.includes(s)) out.push(s)
  }
  const root = f.root
  const degIdx = scale.findIndex((n) => Note.chroma(n) === f.rootChroma)
  const parent = scaleName(centre.tonic, centre.mode)

  if (relationship === 'secondary-dominant') {
    // Minor targets take the b13; major targets keep the natural 6.
    const targetIsMinor = target ? target === target.toLowerCase() : false
    const targetRoot = Note.pitchClass(Note.transpose(root, '4P'))
    if (targetIsMinor) {
      push(scaleName(root, 'mixolydian b13'))
      push(scaleName(targetRoot, 'harmonic minor'))
      push(scaleName(root, 'phrygian dominant'))
    } else {
      push(scaleName(root, 'mixolydian'))
      push(scaleName(root, 'lydian dominant'))
    }
    push(scaleName(root, 'altered'))
    push(scaleName(root, 'half-whole diminished'))
    return out
  }

  if (relationship === 'minor-dominant') {
    // From the key, not from the chord. F# Mixolydian would put G# and D# over
    // a song in B minor; the fifth mode of B harmonic minor is what the raised
    // leading tone actually implies.
    push(scaleName(root, 'phrygian dominant'))
    push(scaleName(centre.tonic, 'harmonic minor'))
    push(scaleName(root, 'altered'))
    push(parent)
    return out
  }

  if (relationship === 'tritone-sub') {
    push(scaleName(root, 'lydian dominant'))
    push(scaleName(root, 'altered'))
    push(scaleName(root, 'mixolydian'))
    return out
  }

  if (relationship === 'modal-interchange' && borrowedFrom.length > 0) {
    // Rotate each source scale to start on the chord root and name the result.
    for (const source of borrowedFrom.slice(0, 3)) {
      const notes = Scale.get(source).notes
      const i = notes.findIndex((n) => Note.chroma(n) === f.rootChroma)
      if (i < 0) continue
      const rotated = [...notes.slice(i), ...notes.slice(0, i)]
      const detected = Scale.detect(rotated, { tonic: rotated[0] })[0]
      if (detected) push(titleForDetected(detected))
    }
  }

  if (relationship === 'chromatic-mediant') {
    // A major mediant whose fifth-below is a degree the key has is heard as
    // pointing there whether or not it goes — Creep's B in G. Mixolydian keeps
    // the key's own note on the b7 (A natural under B), where B Ionian would
    // import A#, C# and D# that the song never plays.
    const pointsAtDegree =
      f.triadQuality === 'major' && scale.some((n) => Note.chroma(n) === (f.rootChroma + 5) % 12)
    if (pointsAtDegree) push(scaleName(root, 'mixolydian'))
    // Otherwise treat it as its own little tonic: the triad's own colour.
    push(scaleName(root, f.triadQuality === 'minor' ? 'aeolian' : 'ionian'))
    push(scaleName(root, f.triadQuality === 'minor' ? 'minor pentatonic' : 'major pentatonic'))
    push(parent)
    return out
  }

  if (relationship === 'diatonic' && degIdx >= 0) {
    const modeIdx = (MODES.indexOf(centre.mode) + degIdx) % 7
    push(scaleName(root, MODES[modeIdx]))
  }

  // Whether the key has already had its say. Root Lydian and root Dorian below
  // are guesses made from the chord alone; once a scale derived from the key is
  // on the list they are noise, and on a borrowed chord they contradict it.
  const keyHasSpoken = out.length > 0

  if (!f.hasThird) {
    // Power chord: the mode is a suggestion, the pentatonic is what gets played.
    push(scaleName(root, 'minor pentatonic'))
    push(scaleName(root, 'blues (minor)'))
    if (degIdx < 0) push(scaleName(root, 'phrygian'))
  } else if (f.triadQuality === 'major' && !f.isDominantSeventh) {
    push(scaleName(root, 'major pentatonic'))
    if (relationship !== 'diatonic' && !keyHasSpoken) push(scaleName(root, 'lydian'))
  } else if (f.triadQuality === 'minor') {
    push(scaleName(root, 'minor pentatonic'))
    if (relationship !== 'diatonic' && !keyHasSpoken) push(scaleName(root, 'dorian'))
  } else if (f.triadQuality === 'diminished') {
    push(scaleName(root, 'locrian'))
    push(scaleName(root, 'half-whole diminished'))
  } else if (f.isDominantSeventh) {
    push(scaleName(root, 'mixolydian'))
    push(scaleName(root, 'lydian dominant'))
    push(scaleName(root, 'altered'))
  }

  push(parent)
  return out.slice(0, 6)
}

/** "eb lydian" from Scale.detect -> "Eb Lydian". */
function titleForDetected(detected: string): string {
  const i = detected.indexOf(' ')
  if (i < 0) return detected
  return scaleName(Note.pitchClass(detected.slice(0, i)), detected.slice(i + 1))
}

// -------------------------------------------------------------------- misc ---

/** Steps apart on the circle of fifths, 0–6 (theory/scales.ts). */
export function circleOfFifthsDistance(a: number, b: number): number {
  return fifthsApart(a, b)
}

export interface AnalysedChord extends ChordAnalysis {
  occurrence: ChordOccurrence
  /** The centre this chord was actually read against — its section's, not the song's. */
  centre: TonalCentre
  /** Set only on the hinge chord of a modulation. See lib/pivot.ts. */
  pivot?: Pivot
  /**
   * Secondary dominants only: whether the chord it points at actually comes
   * next (phase 86, rule 1). Phase 80 found the target follows only 40% of
   * the time in Billboard and RS200 — Stephenson and Levine: rock and jazz
   * often send V/x elsewhere — yet every one was explained as "tonicises X".
   * `next` is the next chord with a different root (a held or re-voiced chord
   * is the same chord), null at the end of the song; `target` is the root a
   * fourth above, the chord it is shaped to lead to.
   */
  landing?: { resolves: boolean; target: string; next: string | null }
}

/**
 * Analyse every chord in playing order, threading next-chord context.
 *
 * `centreFor` resolves the centre per chord rather than taking one for the
 * song, so a modulating bridge is read in its own key instead of as a pile of
 * chromaticism in the verse's.
 */
export function analyseSong(
  occurrences: ChordOccurrence[],
  centreFor: TonalCentre | ((o: ChordOccurrence) => TonalCentre),
): AnalysedChord[] {
  const resolve = typeof centreFor === 'function' ? centreFor : () => centreFor
  const cache = new Map<string, ChordAnalysis>()
  const out: AnalysedChord[] = occurrences.map((o, i) => {
    const next = occurrences[i + 1]?.symbol
    const centre = resolve(o)
    const key = `${centre.tonic}|${centre.mode}|${o.symbol}>${next ?? ''}`
    let a = cache.get(key)
    if (!a) {
      a = analyseChord(o.symbol, centre, { nextSymbol: next })
      cache.set(key, a)
    }
    return { ...a, occurrence: o, centre }
  })

  const rootOf = (symbol: string) => {
    const t = Chord.get(symbol).tonic
    return t ? (Note.chroma(t) ?? null) : null
  }
  out.forEach((c, i) => {
    if (c.relationship !== 'secondary-dominant' || !c.root) return
    const root = rootOf(c.symbol)
    if (root === null) return
    let next: AnalysedChord | null = null
    for (let j = i + 1; j < out.length; j++)
      if (rootOf(out[j].symbol) !== root) {
        next = out[j]
        break
      }
    const target = Note.pitchClass(Note.transpose(c.root, '4P'))
    c.landing = {
      resolves: next !== null && rootOf(next.symbol) === (root + 5) % 12,
      target,
      next: next?.symbol ?? null,
    }
  })
  return out
}
