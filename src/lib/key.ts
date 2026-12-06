import { Chord, Mode, Note } from 'tonal'
import type { ChordOccurrence } from './parser.ts'
import { MODES } from './types.ts'
import type {
  GateState,
  KeyCandidate,
  KeyDetection,
  ModeName,
  SignalBreakdown,
  TonalCentre,
} from './types'

/**
 * Modal key detection.
 *
 * Riff rock is modal far more often than it is major/minor, so we score all
 * 12 roots x 7 modes rather than the usual 24 keys. Three ideas do the work:
 *
 *  1. Scale membership — how much of the song's pitch material fits.
 *  2. Tonic evidence — chords rooted on the candidate tonic, weighted heavily
 *     at section boundaries where tonal centres are asserted.
 *  3. Characteristic degrees — the move that makes a mode *that* mode, and
 *     crucially only counted when the evidence for it actually exists. A power
 *     chord cannot tell you a I is major, so it cannot vote for Mixolydian.
 *
 * That last gate is what stops `E5 F5 G5` being mislabelled E major: the only
 * mode whose fingerprint survives root-only evidence is Phrygian's bII.
 */

// --- structural weights ----------------------------------------------------
const W_BASE = 1
const W_SECTION_EDGE = 2
const W_SONG_EDGE = 3

// --- scoring constants -----------------------------------------------------
/**
 * The numbers the scorer is made of, in one place and mutable.
 *
 * They were seven `const`s scattered through the file, which meant the only
 * way to ask "is tonicEvidence too low?" was to edit the source, rebuild and
 * re-run — so nobody ever asked. A detector that scores 76% needs its weights
 * to be a thing you can sweep, and a table you can sweep is a table you can
 * defend with a number instead of an argument.
 *
 * `bench/sweep.ts` writes to this. Nothing in the app does.
 */
export const TUNING = {
  membership: 2.0, // scaled by (2*fit - 1), so a foreign note costs
  qualityMatch: 0.9, // chord quality equals the mode's triad at that degree
  tonicEvidence: 1.0,
  fifthInScale: 0.5,
  /**
   * Above this confidence the scorer keeps its answer; below it, the first
   * chord wins.
   *
   * This replaces a weight with a threshold, and the difference is the point.
   * As a weight (`opensOnTonic: 2.4`) the opening chord argued with the
   * cadence bonuses on their own scale and lost most of the arguments it
   * should have won — the whole scorer reaches 77.5% held out and "the first
   * chord is the key" alone reaches 81.7%, so the scorer was being trusted in
   * exactly the cases where it is worse than one line of nothing.
   *
   * As a threshold it stops arguing. Where the scorer is sure it is left
   * alone; where it is not, the first chord decides. 0.90 is high on purpose:
   * the modal readings the tests pin are all at confidence 1.00, so they never
   * reach this code at all.
   */
  trustDetector: 0.9,
  /** IV -> I, bVII -> I, and V -> IV -> I (phase 86 Block 4; see the cadence notes below). */
  cadencePlagal: 1.4,
  cadenceBVII: 0.4,
  cadenceVIVI: 2.2,
  /**
   * A section that ends on V and hands over to I, IV or vi, its body mostly
   * in the key, is an open ending — evidence FOR that home, not against it
   * (phase 86 Block 5; de Clercq 2017 Table 15: a quarter of verses and
   * choruses and most bridges close on V). Weight, and the diatonic share the
   * body needs.
   */
  halfCadence: 4,
  halfDiatonic: 0.75,
  /**
   * The first chord decides below `trustDetector`; when its root also opens
   * another section, below `trustDetector + openerRepeat` (phase 86 Block 6).
   * Skipping intros or reading the first verse or chorus instead was tried
   * and tied on tuning while losing on the app-like measure.
   */
  openerRepeat: 0.05,
  /**
   * The raised fourth counts against a tonic, in every mode, Lydian included
   * — Temperley's point that ♯4 lies outside rock's "supermode" (phase 86
   * Block 6b). Per unit of chord weight carrying that note. It is what makes
   * reading the first verse or chorus safe (below): without it that choice
   * turns first-chord errors into Lydian-a-fourth-up ones one for one.
   */
  sharpFour: 0.25,
}


/** How strongly a mode's fingerprint counts once we've seen it. */
const CHARACTERISTIC: Record<ModeName, number> = {
  phrygian: 4.0, // bII — unmistakable, and readable from roots alone
  lydian: 3.0, // II major / #IV
  mixolydian: 2.0, // major I with bVII and no major V
  dorian: 2.2, // minor i with major IV
  aeolian: 1.6, // minor i with bVI/bVII
  ionian: 2.6, // major I with major V — a functioning dominant is decisive
  locrian: 0.5,
}

/**
 * Confidence is the margin over the runner-up, normalised by song length so a
 * two-chord sketch and a twenty-chord song are on the same scale. Calibrated
 * against the sample set: a clean functional key or an unmistakable modal riff
 * saturates at 1.0, a major key raided for bVII lands near 0.3.
 */
const CONFIDENCE_SCALE = 2.5

/** Modes with a minor v, where a major V says "you are not in this mode". */
const CONTRADICTED_BY_MAJOR_V = new Set<ModeName>(['dorian', 'phrygian', 'mixolydian'])
const MAJOR_V_CONTRADICTION = 2.0

/** Prior on how often each mode actually turns up as a tonal centre. */
const PRIOR: Record<ModeName, number> = {
  ionian: 1.2,
  aeolian: 1.0,
  mixolydian: 0.5,
  dorian: 0.45,
  phrygian: 0.2,
  lydian: 0.15,
  locrian: -3.0, // no stable tonic; needs overwhelming evidence
}

const DEFAULT_SPELLINGS = [
  'C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B',
]

export function occurrenceWeight(o: ChordOccurrence): number {
  let w = W_BASE
  if (o.isSectionStart || o.isSectionEnd) w += W_SECTION_EDGE
  if (o.isSongStart || o.isSongEnd) w += W_SONG_EDGE
  return w * o.durationHint
}

// --- cadences --------------------------------------------------------------
//
// Chord-set membership says which notes a song uses. Cadences say where it
// comes to rest, which is a stronger and different claim: `Am Dm G C` is a
// textbook ii-V-I and the set-based scorer rated it 0.17 confident because it
// never looked at the motion.
//
// Three gates, each closing a false positive found in testing:
//
//   1. It has to land on a phrase end. Elsewhere it is just chord motion.
//   2. It cannot be a vamp. `Am D Am D` alternates symmetrically; reading the
//      last Am->D as V->I makes a Dorian vamp come back as D Mixolydian.
//   3. The weak cadences need the approach chord's quality confirmed. `F5->G5`
//      looks like bVII->I, but F5 has no third and we do not assume one — the
//      same rule that governs everything else here.

const CADENCE_AUTHENTIC = 3.2 // V -> I, root motion alone
const CADENCE_QUALITY_BONUS = 1.8 // ...and the V is a known major or dominant
const CADENCE_II_V_I = 2.6 // extra for the full approach
const CADENCE_PHRYGIAN = 1.8 // bII -> i
const CADENCE_SONG_END = 1.6 // multiplier for the very last resolution

interface Cadence {
  fromChroma: number
  toChroma: number
  beforeChroma: number | null
  approachIsMajor: boolean
  approachIsDominant7: boolean
  beforeIsMinor: boolean
  weight: number
}

interface CadenceEvidence {
  landings: Cadence[]
  /** How often each root-to-root motion occurs anywhere, for the vamp gate. */
  motionCounts: Map<string, number>
}

function gatherCadences(
  occurrences: ChordOccurrence[],
  f: (ChordFacts | null)[],
): CadenceEvidence {
  const landings: Cadence[] = []
  const motionCounts = new Map<string, number>()

  for (let i = 1; i < occurrences.length; i++) {
    const to = f[i]
    const from = f[i - 1]
    if (!to || !from) continue
    // A cadence cannot straddle a section boundary — the resolution has to
    // land inside the phrase that set it up.
    if (occurrences[i].isSectionStart) continue

    const key = `${from.rootChroma}>${to.rootChroma}`
    motionCounts.set(key, (motionCounts.get(key) ?? 0) + 1)

    if (!occurrences[i].isSectionEnd && !occurrences[i].isSongEnd) continue

    const before = i >= 2 && !occurrences[i - 1].isSectionStart ? f[i - 2] : null
    landings.push({
      fromChroma: from.rootChroma,
      toChroma: to.rootChroma,
      beforeChroma: before ? before.rootChroma : null,
      approachIsMajor: from.triadQuality === 'major',
      approachIsDominant7: from.isDominantSeventh,
      beforeIsMinor: before?.triadQuality === 'minor',
      weight: occurrences[i].isSongEnd ? CADENCE_SONG_END : 1,
    })
  }

  return { landings, motionCounts }
}

/** How much the cadences in this song argue for `tonicChroma` being home. */
function cadenceScore(ev: CadenceEvidence, tonicChroma: number): number {
  let score = 0

  for (const c of ev.landings) {
    if (c.toChroma !== tonicChroma) continue

    // Vamp gate: a resolution is substantially one-directional. `Am D Am D`
    // runs 3 one way and 2 back, which is alternation — reading the final
    // Am->D as V->I turns a Dorian vamp into D Mixolydian. Requiring the
    // forward motion to more than double the reverse keeps genuine cadences
    // (which barely go backwards at all) and drops oscillations.
    const approach = (((c.fromChroma - tonicChroma) % 12) + 12) % 12
    const before = c.beforeChroma === null ? null : (((c.beforeChroma - tonicChroma) % 12) + 12) % 12
    // bVII -> IV -> I is a chain of plagal moves, not an oscillation: a loop
    // that also runs I -> IV does not make its landing a vamp (Doll, Nobile;
    // de Clercq & Temperley 2011, Table 7: 146 bVII-IV-I approaches to I).
    const chained = approach === 5 && before === 10
    const forward = ev.motionCounts.get(`${c.fromChroma}>${c.toChroma}`) ?? 1
    const backward = ev.motionCounts.get(`${c.toChroma}>${c.fromChroma}`) ?? 0
    if (!chained && backward * 2 >= forward) continue

    const qualityKnown = c.approachIsMajor || c.approachIsDominant7
    let base = 0

    if (approach === 7) {
      // The one cadence strong enough to count on root motion alone.
      base = CADENCE_AUTHENTIC
      if (qualityKnown) base += CADENCE_QUALITY_BONUS
      if (before === 2) {
        base += CADENCE_II_V_I * (c.beforeIsMinor ? 1 : 0.6)
      }
    } else if (qualityKnown) {
      // The weaker cadences are not worth a false positive, so they only count
      // when we actually heard what the approach chord was.
      // V -> IV -> I is a softened authentic close (Nobile, Doll), not plain
      // plagal: 292 of the approaches to I in de Clercq & Temperley's corpus.
      if (approach === 5) base = before === 7 ? TUNING.cadenceVIVI : TUNING.cadencePlagal
      else if (approach === 10) base = TUNING.cadenceBVII
      else if (approach === 1) base = CADENCE_PHRYGIAN
    }

    score += base * c.weight
  }

  return score
}

/** The section a chord belongs to: the corpus form where known, else the sheet's (phase 86). */
const part = (o: ChordOccurrence) => o.formSection ?? o.sectionIndex
/** True when occurrence i opens a section. */
const opensAt = (occ: ChordOccurrence[], i: number) => !i || part(occ[i]) !== part(occ[i - 1])

/**
 * Every section boundary as [closing chord, next section's opening chord, the
 * closing section's chords] — by the form where one is known (`formSection`),
 * else by scoring section (phase 86).
 */
function sectionEndings(occ: ChordOccurrence[], f: (ChordFacts | null)[]) {
  const out: [ChordFacts, ChordFacts, ChordFacts[]][] = []
  let body: ChordFacts[] = []
  occ.forEach((o, i) => {
    const c = f[i]
    const n = occ[i + 1]
    if (c) body.push(c)
    if (n && part(n) !== part(o)) {
      if (c && f[i + 1]) out.push([c, f[i + 1]!, body])
      body = []
    }
  })
  return out
}

interface ChordFacts {
  weight: number
  rootChroma: number
  fifthChroma: number | null
  chromas: number[]
  /** null when the chord has no third — a power chord tells us nothing. */
  triadQuality: 'major' | 'minor' | 'diminished' | 'augmented' | null
  /** A functioning dominant, which makes any cadence it approaches stronger. */
  isDominantSeventh: boolean
}

function facts(o: ChordOccurrence): ChordFacts | null {
  const c = Chord.get(o.symbol)
  if (c.empty || !c.tonic) return null
  const rootChroma = Note.chroma(c.tonic)
  if (rootChroma === undefined) return null

  const chromas = c.notes
    .map((n) => Note.chroma(n))
    .filter((n): n is number => n !== undefined)

  const hasThird = c.intervals.some((i) => i === '3M' || i === '3m')
  let triadQuality: ChordFacts['triadQuality'] = null
  if (hasThird) {
    const third = c.intervals.includes('3M') ? 'M' : 'm'
    const fifth = c.intervals.includes('5d') ? 'd' : c.intervals.includes('5A') ? 'A' : 'P'
    triadQuality =
      third === 'M' && fifth === 'A'
        ? 'augmented'
        : third === 'm' && fifth === 'd'
          ? 'diminished'
          : third === 'M'
            ? 'major'
            : 'minor'
  }

  // Sus and quartal chords have no third either — root-only, same as a 5.
  const fifthNote = c.notes[c.intervals.indexOf('5P')]
  const fifthChroma = fifthNote ? (Note.chroma(fifthNote) ?? null) : null

  const isDominantSeventh =
    c.intervals.includes('3M') && c.intervals.includes('7m')

  return {
    weight: occurrenceWeight(o),
    rootChroma,
    fifthChroma,
    chromas,
    triadQuality,
    isDominantSeventh,
  }
}

function modeTriadQualities(mode: ModeName, tonic: string) {
  return Mode.triads(mode, tonic).map((t) => {
    const c = Chord.get(t)
    if (c.intervals.includes('5d')) return 'diminished'
    if (c.intervals.includes('5A')) return 'augmented'
    return c.intervals.includes('3M') ? 'major' : 'minor'
  })
}

/** Pick the spelling the song itself uses for each pitch class. */
function candidateTonics(occurrences: ChordOccurrence[]): string[] {
  const byChroma = new Map<number, string>()
  for (const o of occurrences) {
    const t = Chord.get(o.symbol).tonic
    if (!t) continue
    const ch = Note.chroma(t)
    if (ch === undefined || byChroma.has(ch)) continue
    byChroma.set(ch, Note.pitchClass(t))
  }
  return DEFAULT_SPELLINGS.map((d) => byChroma.get(Note.chroma(d)!) ?? d)
}

export interface DetectOptions {
  /** Restrict the search to one root — used by the manual override picker. */
  onlyTonic?: string
  /**
   * Pull the result toward a centre we already believe in. Used when scoring a
   * section: a four-chord bridge does not carry enough evidence to declare its
   * own key on a whim, so the song's overall centre gets a head start and the
   * section has to actually beat it.
   */
  prior?: { centre: TonalCentre; weight: number }
}

export function detectKey(
  occurrences: ChordOccurrence[],
  options: DetectOptions = {},
): KeyDetection {
  const f = occurrences.map(facts).filter((x): x is ChordFacts => x !== null)

  if (f.length === 0) {
    return {
      winner: { tonic: 'C', mode: 'ionian' },
      confidence: 0,
      runnersUp: [],
      all: [],
    }
  }

  const tonics = candidateTonics(occurrences).filter(
    (t) =>
      !options.onlyTonic ||
      Note.chroma(t) === Note.chroma(options.onlyTonic),
  )

  const every = occurrences.map(facts)
  const cadences = gatherCadences(occurrences, every)
  // A whole-song reading: not for the ambiguity scan's windows, whose job is
  // to see the two keys either side of a boundary.
  const endings = occurrences[0].isSongStart && occurrences.at(-1)!.isSongEnd ? sectionEndings(occurrences, every) : []

  const all: KeyCandidate[] = []

  for (const tonic of tonics) {
    const tonicChroma = Note.chroma(tonic)!
    for (const mode of MODES) {
      const scale = Mode.notes(mode, tonic)
      const scaleChromas = new Set(
        scale.map((n) => Note.chroma(n)).filter((n): n is number => n !== undefined),
      )
      const degreeChromas = scale.map((n) => Note.chroma(n)!)
      const qualities = modeTriadQualities(mode, tonic)

      let score = PRIOR[mode]
      const signals: SignalBreakdown = {
        prior: PRIOR[mode],
        membership: 0,
        quality: 0,
        tonic: 0,
        cadence: 0,
        fingerprint: 0,
        contradiction: 0,
        sectionPrior: 0,
      }
      let gate: GateState = 'not-applicable'
      let contradicted = false
      const evidence: string[] = []

      let tonicEvidence = 0
      let membership = 0
      let qualityScore = 0
      const rootsSeen = new Set<number>()
      // Which degrees appear with which quality — feeds the fingerprint test.
      const degreeQuality = new Map<number, Set<string>>()

      for (const c of f) {
        rootsSeen.add(c.rootChroma)

        if (c.triadQuality) {
          const fit =
            c.chromas.filter((ch) => scaleChromas.has(ch)).length / c.chromas.length
          membership += c.weight * TUNING.membership * (2 * fit - 1)
          const degIdx = degreeChromas.indexOf(c.rootChroma)
          if (degIdx >= 0) {
            if (qualities[degIdx] === c.triadQuality) qualityScore += c.weight * TUNING.qualityMatch
            const set = degreeQuality.get(degIdx) ?? new Set<string>()
            set.add(c.triadQuality)
            degreeQuality.set(degIdx, set)
          }
        } else {
          // Root-only evidence. Never infer a third we cannot hear.
          membership += c.weight * TUNING.membership * (scaleChromas.has(c.rootChroma) ? 1 : -1)
          if (c.fifthChroma !== null) {
            membership +=
              c.weight * TUNING.fifthInScale * (scaleChromas.has(c.fifthChroma) ? 1 : -1)
          }
        }

        if (c.rootChroma === tonicChroma) tonicEvidence += c.weight * TUNING.tonicEvidence
        if (c.chromas.includes((tonicChroma + 6) % 12)) membership -= c.weight * TUNING.sharpFour
      }

      score += membership + qualityScore + tonicEvidence
      signals.membership = membership
      signals.quality = qualityScore
      signals.tonic = tonicEvidence
      if (tonicEvidence > 0) evidence.push(`tonic chord asserted (${tonicEvidence.toFixed(1)})`)

      let half = 0
      for (const [last, next, body] of endings)
        if (
          last.rootChroma === (tonicChroma + 7) % 12 &&
          [0, 5, 9].includes((next.rootChroma - tonicChroma + 12) % 12) &&
          body.filter((c) => c.chromas.every((ch) => scaleChromas.has(ch))).length >= TUNING.halfDiatonic * body.length
        )
          half += TUNING.halfCadence

      const cadence = cadenceScore(cadences, tonicChroma) + half
      signals.cadence = cadence
      if (cadence > 0) {
        score += cadence
        evidence.push(`cadences resolve here (${cadence.toFixed(1)})`)
      }

      if (
        options.prior &&
        Note.chroma(options.prior.centre.tonic) === tonicChroma &&
        options.prior.centre.mode === mode
      ) {
        score += options.prior.weight
        signals.sectionPrior = options.prior.weight
        evidence.push('the song as a whole reads this way')
      }

      // --- mode fingerprint, gated on a tonal centre actually being there ---
      if (tonicEvidence > 0) {
        const has = (semis: number) => rootsSeen.has((tonicChroma + semis) % 12)
        const isQ = (deg: number, q: string) => degreeQuality.get(deg)?.has(q) ?? false
        let fingerprint = 0
        let label = ''
        switch (mode) {
          case 'phrygian':
            if (has(1)) { fingerprint = 1; label = 'bII present' }
            break
          case 'lydian':
            // Only the #IV counts. "II major" was also accepted, and that is
            // precisely what a major key looks like when you misread its IV as
            // the tonic: in a D major song, G Lydian sees D's V (A major) as
            // its own II and crowns itself. Same shape as the Mixolydian
            // problem in D30 — a marker that is also the signature of a
            // misreading is not a marker.
            if (has(6)) { fingerprint = 1; label = '#IV present' }
            break
          case 'mixolydian':
            // A major V carries the leading tone, which is precisely what
            // Mixolydian does not have. bVII plus a major V is a major key
            // borrowing bVII, not Mixolydian.
            if (isQ(0, 'major') && has(10) && !isQ(4, 'major')) {
              fingerprint = 1
              label = 'major I with bVII, no major V'
            }
            break
          case 'dorian':
            if (isQ(0, 'minor') && isQ(3, 'major')) { fingerprint = 1; label = 'minor i with major IV' }
            break
          case 'aeolian':
            if (isQ(0, 'minor') && (has(8) || has(10))) { fingerprint = 1; label = 'minor i with bVI/bVII' }
            break
          case 'ionian':
            if (isQ(0, 'major') && isQ(4, 'major')) { fingerprint = 1; label = 'major I with major V' }
            break
          case 'locrian':
            if (isQ(0, 'diminished')) { fingerprint = 1; label = 'diminished i' }
            break
        }
        gate = fingerprint ? 'passed' : 'failed'
        if (fingerprint) {
          score += CHARACTERISTIC[mode]
          signals.fingerprint = CHARACTERISTIC[mode]
          evidence.push(label)
        }

        // A major triad on the 5th degree carries the leading tone. In modes
        // whose diatonic 5th is minor that is a direct contradiction, and the
        // song is a major/minor key borrowing the modal colour rather than
        // living in the mode. Aeolian is the standing exception — a major V in
        // a minor key is harmonic minor, which is ordinary.
        if (CONTRADICTED_BY_MAJOR_V.has(mode) && isQ(4, 'major')) {
          score -= MAJOR_V_CONTRADICTION
          signals.contradiction = -MAJOR_V_CONTRADICTION
          contradicted = true
          evidence.push('a major V contradicts this mode — it has a minor v')
        }
      }

      const foreign = f.filter((c) =>
        c.chromas.some((ch) => !scaleChromas.has(ch)),
      ).length
      if (foreign === 0) evidence.push('every chord tone diatonic')
      else evidence.push(`${foreign} chord(s) with notes outside the scale`)

      all.push({ tonic, mode, score, evidence, signals, gate, contradicted })
    }
  }

  all.sort((a, b) => b.score - a.score)
  const [winner, second] = all
  const margin = second ? winner.score - second.score : winner.score
  const confidence = Math.max(
    0,
    Math.min(1, margin / (CONFIDENCE_SCALE * Math.sqrt(Math.max(f.length, 1)))),
  )

  return {
    winner: { tonic: winner.tonic, mode: winner.mode },
    confidence,
    runnersUp: all.slice(1, 6),
    all,
  }
}

/**
 * The key's name in English, for tests, the benchmark and anything comparing
 * strings. Anything a reader sees goes through `i18n/notes.keyLabel` instead —
 * see the note there about sentences in two languages.
 */
export function centreLabel(c: TonalCentre): string {
  return `${c.tonic} ${c.mode.charAt(0).toUpperCase()}${c.mode.slice(1)}`
}

export function centreNotes(c: TonalCentre): string[] {
  return Mode.notes(c.mode, c.tonic)
}

// --- per-section detection -------------------------------------------------

/**
 * Songs modulate, and a single key for the whole song is a compromise that can
 * be wrong everywhere. A verse-in-C / bridge-in-Eb / chorus-in-C sheet came
 * back as C Mixolydian at 0.16 confidence, because the bridge's Eb and Bb drag
 * the global scale flat-ward until Mixolydian outscores Ionian. Scored per
 * section it is C Ionian, Eb Ionian, C Ionian — three answers, each certain.
 *
 * The guard against over-eagerness is a prior: the song's overall centre gets
 * a head start inside every section, so a short bridge has to genuinely earn a
 * key change rather than wander off on four chords of evidence.
 */

/** Below this a section has no business declaring its own key. */
const MIN_SECTION_CHORDS = 4

/** How big a head start the global centre gets inside each section. */
const SECTION_PRIOR = 7

/**
 * How far a section must beat the home key, inside its own scoring, before the
 * difference is called a modulation.
 *
 * Without this, any section whose winner merely edged out home was reported as
 * a key change: 585 of 890 songs flagged against 82 annotated, for 14%
 * precision at 100% recall. A modulation is a strong claim and a narrow win is
 * not evidence of one.
 *
 * Swept against the tuning split. Higher values buy more precision — 0.40
 * reaches 37% — but every value above 0.10 loses a textbook up-a-fifth
 * modulation, so 0.10 is what ships: it is the only setting that keeps both
 * 100% recall and the canonical case.
 *
 * Precision at 19% is honestly poor and is NOT a threshold problem. A score
 * margin cannot separate a real modulation to a closely-related key from a
 * section that merely leans that way, because C and G share six of seven
 * notes. The fix is a different signal — requiring the new tonic to be
 * *asserted*, at a section edge, rather than merely to fit — not a different
 * number. Recorded rather than papered over.
 */
const MODULATION_MARGIN = 0.10

export interface SectionKey {
  sectionIndex: number
  name: string
  centre: TonalCentre
  confidence: number
  /** True when this section reads differently from the song as a whole. */
  isModulation: boolean
  /** False when the section was too short to judge and inherited the global. */
  ownEvidence: boolean
  runnersUp: KeyCandidate[]
  chordCount: number

  /**
   * What the section said on its own, before the home key was known. Detection
   * runs twice — once unprimed to establish home, once primed against it — and
   * a section where the two passes disagree is exactly the case worth seeing,
   * so both are kept rather than only the answer.
   */
  firstPass: TonalCentre | null
  /** The primed pass's ranking, for the expanded view. */
  candidates: KeyCandidate[]
  /** True when the two passes reached different centres. */
  passesDisagree: boolean
}

export interface SongKeys {
  /** Raw whole-song scoring. Kept because the override picker wants its runners-up. */
  global: KeyDetection
  /** The key most of the song is actually in — this is what the UI should show. */
  home: TonalCentre
  homeConfidence: number
  sections: SectionKey[]
}

/** Section occurrences scored alone: its own edges stand in for the song's. */
function localise(occ: ChordOccurrence[]): ChordOccurrence[] {
  return occ.map((o, i) => ({
    ...o,
    isSongStart: i === 0,
    isSongEnd: i === occ.length - 1,
  }))
}

export function detectKeys(
  occurrences: ChordOccurrence[],
  options: DetectOptions = {},
): SongKeys {
  const global = detectKey(occurrences, options)

  const bySection = new Map<number, ChordOccurrence[]>()
  for (const o of occurrences) {
    const arr = bySection.get(o.sectionIndex) ?? []
    arr.push(o)
    bySection.set(o.sectionIndex, arr)
  }
  const ordered = [...bySection.entries()].sort((a, b) => a[0] - b[0])

  // --- pass 1: every long-enough section on its own evidence, no prior ------
  //
  // The prior cannot come from the whole-song score: that score is the
  // compromise the modulation created, so priming with it makes every section
  // fight the artifact. C Ionian verses came back at 0.01 confidence against a
  // C Mixolydian prior that only existed because of the bridge.
  const firstPass = new Map<number, KeyDetection>()
  for (const [idx, occ] of ordered) {
    if (occ.length < MIN_SECTION_CHORDS) continue
    firstPass.set(idx, detectKey(localise(occ), options))
  }

  // --- home: the centre covering the most of the song ----------------------
  const tally = new Map<string, { centre: TonalCentre; chords: number }>()
  for (const [idx, occ] of ordered) {
    const d = firstPass.get(idx)
    if (!d) continue
    const key = `${d.winner.tonic}|${d.winner.mode}`
    const row = tally.get(key) ?? { centre: d.winner, chords: 0 }
    row.chords += occ.length
    tally.set(key, row)
  }
  // Plurality alone loses winnable songs: in one Billboard track the global
  // scorer identified E correctly while most individual sections read as A,
  // because most sections end on A. The global read is evidence too — it sees
  // the whole song's pitch material at once — so it gets a vote weighted like
  // a section, and breaks near-ties in its own favour.
  const GLOBAL_VOTE = 1.25
  const same = (a: TonalCentre, b: TonalCentre) => a.tonic === b.tonic && a.mode === b.mode
  const rows = [...tally.values()]
  const total = rows.reduce((a, r) => a + r.chords, 0)
  const top = rows
    .map((r) => ({ ...r, w: r.chords * (same(r.centre, global.winner) ? GLOBAL_VOTE : 1) }))
    .sort((a, b) => b.w - a.w)[0]
  // The whole song's reading is home, except in three shapes where the
  // sections know better (phase 87, D477): every voting section agrees; the
  // vote keeps the whole song's tonic and corrects only its mode (a modulating
  // bridge drags the lump from C Ionian to C Mixolydian); or the lump matches
  // no section at all while one section reading covers half the song (a key
  // lift: C then D reads as G as a whole). A plain plurality of sections, each
  // read without the rest of the song, overruled a right whole-song reading in
  // 133 of 883 tuning songs.
  const voted =
    top &&
    (top.chords === total ||
      Note.chroma(top.centre.tonic) === Note.chroma(global.winner.tonic) ||
      (!rows.some((r) => same(r.centre, global.winner)) && top.chords * 2 >= total))
      ? top.centre
      : global.winner

  // The whole song's margin, not a section's: a section read against home is
  // primed with SECTION_PRIOR in home's favour, so its confidence mostly
  // measured that head start — ≥ 0.9 in 848 of 883 tuning songs — and the
  // first-chord rule almost never ran on a sheet with sections (D476, D479).
  const homeConfidence = global.confidence
  // Settle home before the sections are read against it. Settled afterwards,
  // a first-chord home (B Aeolian for Hotel California) sat on top of
  // sections still read in the unsettled one (F# Phrygian) and not marked as
  // modulations: the key said one thing and every numeral another (D485).
  const home = settleHome(occurrences, voted, homeConfidence, global.all)

  // --- pass 2: re-score against the real home key --------------------------
  // Now the prior means what it claims to: a short section has to beat the key
  // the rest of the song is genuinely in before it declares its own.
  const sections: SectionKey[] = []
  for (const [sectionIndex, occ] of ordered) {
    const name = occ[0]?.sectionName ?? 'Song'

    if (occ.length < MIN_SECTION_CHORDS) {
      sections.push({
        sectionIndex,
        name,
        centre: home,
        confidence: 0,
        isModulation: false,
        ownEvidence: false,
        runnersUp: [],
        chordCount: occ.length,
        firstPass: null,
        candidates: [],
        passesDisagree: false,
      })
      continue
    }

    const detection = detectKey(localise(occ), {
      ...options,
      prior: { centre: home, weight: SECTION_PRIOR },
    })

    // How far did it actually beat home, rather than merely differ from it?
    //
    // `detection.winner` is a TonalCentre and carries no score — reading
    // `.score` off it yielded undefined, so the comparison was `NaN >= margin`
    // and silently suppressed every modulation. The score lives on the ranked
    // candidate, which is `all[0]`.
    const winnerScore = detection.all[0]?.score ?? 0
    const homeScore =
      detection.all.find((c) => c.tonic === home.tonic && c.mode === home.mode)?.score ??
      -Infinity
    const differs =
      detection.winner.tonic !== home.tonic || detection.winner.mode !== home.mode
    // Relative, not absolute. An absolute threshold is scale-dependent — long
    // sections score larger numbers than short ones — and it also punishes
    // closely-related keys unfairly: an up-a-fifth modulation is genuine and
    // extremely common, but C and G share six of seven notes so the margin is
    // naturally small. A fraction of the winning score is scale-free.
    const decisive =
      winnerScore > 0 && (winnerScore - homeScore) / winnerScore >= MODULATION_MARGIN

    const first = firstPass.get(sectionIndex)?.winner ?? null
    const settled = differs && decisive ? detection.winner : home

    sections.push({
      sectionIndex,
      name,
      centre: settled,
      confidence: detection.confidence,
      isModulation: differs && decisive,
      ownEvidence: true,
      runnersUp: detection.runnersUp,
      chordCount: occ.length,
      firstPass: first,
      candidates: detection.all.slice(0, 6),
      passesDisagree:
        first !== null && (first.tonic !== settled.tonic || first.mode !== settled.mode),
    })
  }

  return { global, home, homeConfidence, sections }
}

/**
 * The first chord, where the scorer is not sure.
 *
 * Rotations of one scale have identical membership by construction, so no
 * amount of note-counting will ever separate a key from its relative minor.
 * The opening chord can. Tried first as a weight (`opensOnTonic`) it argued
 * with the cadence terms on their scale and lost the arguments that mattered.
 * As a threshold it does not argue: above `trustDetector` the scorer is left
 * alone, below it the first chord decides — 74.5% -> 84.9% held out, which is
 * most of the distance to the trivial baseline the whole scorer was losing to.
 *
 * It does not rescue everything, and should not be read as doing so. `G Bm Em
 * C` scores C Ionian 4.4 clear of G Ionian and answers with full confidence,
 * so it never reaches this function — the old bonus was 2.4 and did not tip it
 * either.
 *
 * The guard is the exception that came out of the book corpus: eight of forty
 * Beatles songs turn on relative-minor ambiguity, and Pollack describes
 * *The Long and Winding Road* as "opening on the relative minor" — Cm, in Eb.
 * A song that opens on a minor chord whose relative major the scorer has
 * already chosen is the one shape where the first chord is a trap, so there
 * the scorer keeps its answer. Worth a further +0.4pp held out, breaking
 * nothing.
 */
function settleHome(
  occurrences: ChordOccurrence[],
  home: TonalCentre,
  homeConfidence: number,
  candidates: KeyCandidate[],
): TonalCentre {
  const rootOf = (o: ChordOccurrence) => Note.chroma(Chord.get(o.symbol).tonic ?? '')
  const opens = occurrences.filter(
    (o, i) => i && opensAt(occurrences, i) && rootOf(o) === rootOf(occurrences[0]),
  ).length
  if (homeConfidence >= TUNING.trustDetector + (opens ? TUNING.openerRepeat : 0)) return home

  // The first verse or chorus's opening chord, where the form names one
  // (phase 86 Block 6b): intros, riffs and pickups do not assert the key.
  // …unless another root opens more sections: a tonic asserted at several
  // section starts outweighs one verse's opening chord (D479 — in Dream On
  // the verse opens on Bb7, eight sections on Fm).
  const starts = occurrences.filter((_, i) => opensAt(occurrences, i))
  const count = (o: ChordOccurrence) => starts.filter((x) => rootOf(x) === rootOf(o)).length
  const opening = Chord.get(
    starts.reduce(
      (a, o) => (count(o) > count(a) ? o : a),
      occurrences.find((o, i) => opensAt(occurrences, i) && /verse|chorus|refrain/i.test(o.sectionName)) ?? occurrences[0],
    )?.symbol ?? '',
  )
  const root = opening.tonic ? Note.pitchClass(opening.tonic) : null
  if (!root) return home

  const rootChroma = Note.chroma(root)
  const homeChroma = Note.chroma(home.tonic)
  if (rootChroma === undefined || rootChroma === homeChroma) return home

  const opensOnRelativeMinor =
    /minor/i.test(opening.quality ?? '') &&
    homeChroma === Note.chroma(Note.transpose(`${root}4`, '3m'))
  if (opensOnRelativeMinor) return home

  return candidates.find((c) => Note.chroma(c.tonic) === rootChroma) ?? home
}

/** The centre a given section should be read against. */
export function centreForSection(keys: SongKeys, sectionIndex: number): TonalCentre {
  return keys.sections.find((s) => s.sectionIndex === sectionIndex)?.centre ?? keys.home
}
