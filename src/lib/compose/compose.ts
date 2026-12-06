/**
 * Facts to prose, in whichever language was asked for.
 *
 * Everything here is musical judgement: which facts are worth mentioning, in
 * what order, and at what level of detail. None of it is English — the words
 * come from a `Phrases`, one per language.
 *
 * Order is meaning. What it is, then how it differs from what was expected,
 * then what it does next. A reader who stops after two lines should have the
 * two that matter most, and that is true in every language.
 *
 * The three levels differ in vocabulary and in how much is worth mentioning,
 * never in what is true:
 *
 *   1 Beginner      no theory words; what it does, and what moved
 *   2 Intermediate  the same, with the names, each introduced where it lands
 *   3 Advanced      vocabulary assumed, and only what is not obvious
 */

import { spokenNumeral } from '../numerals'
import { chordName, keyLabel, noteName, noteNames, scaleLabel } from '../i18n/notes'
import { solfegeOn } from '../i18n/useLocale'
import { chromeFor, functionName } from '../i18n/chrome'
import { currentLocale } from '../i18n/locale'
import { scaleNotes } from '../scales'
import type { Fact } from '../facts'
import type { Level } from '../explain'
import type { TonalCentre } from '../types'
import type { Phrases } from './phrases'
import { pc } from '../theory/pitch'

/** The key's name in the reader's language. See `i18n/notes.keyLabel`. */
const localKey = (c: { tonic: string; mode: string }) =>
  keyLabel(c.tonic, c.mode, currentLocale())


/** What the facts are about — the chord itself, which no fact carries. */
export interface Subject {
  symbol: string
  numeral: string
  centre: TonalCentre
}

/**
 * Note names, in the reader's language.
 *
 * Facts carry notes as letters because that is what the analysis works in.
 * Everything the reader sees goes through here — a French sentence naming its
 * notes `C E G` is a French sentence with English in it.
 */
const say = (notes: string[]) => noteNames(notes, currentLocale())
const say1 = (note: string) => noteName(note, currentLocale())
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

/** A major-quality bIII, bVI or bVII (any extension) read in a major key. */
export function isNativeRockChord(subject: Subject): boolean {
  return subject.centre.mode === 'ionian' && /^b(VII|VI|III)(?![IViv])/.test(subject.numeral)
}

export function compose(
  facts: Fact[],
  subject: Subject,
  level: Level,
  p: Phrases,
): string[] {
  const out: string[] = []
  const of = <K extends Fact['kind']>(k: K) =>
    facts.find((f): f is Extract<Fact, { kind: K }> => f.kind === k)
  const centre = localKey(subject.centre)

  const pivot = of('pivot')
  if (pivot)
    out.push(
      pivot.pivot.direct
        ? p.pivotDirect(level, pivot.pivot.to.tonic)
        : p.pivotShared(
            level,
            pivot.pivot.fromNumeral,
            pivot.pivot.from.tonic,
            pivot.pivot.toNumeral,
            pivot.pivot.to.tonic,
          ),
    )

  /*
    A chord that is not in the key gets its unusual fact first.

    The order used to be fixed, so `Fm` in C major opened with "Built on the
    4th note of C Ionian… that is what the numeral records: the scale degree,
    capitals for major…" — a lecture on notation — and only reached "borrowed
    from C Aeolian, Ab for A" at point three, which the two-point cap then hid
    behind "more". The reader saw boilerplate and had to ask for the answer.

    So: if there is something unusual to say, say it, and let the role line
    follow. `roleLines` is filled here and pushed either before or after the
    substitution and borrowing lines depending on which of them exist.
  */
  const roleLines: string[] = []
  const role = of('role')
  /*
    The function names come from the major key's table (iii and vi are tonic,
    vii is dominant) and colour the chord everywhere, so they stay. The sentence
    has to be true of this chord, though: only the I is "the chord the key is
    measured from", and only a chord holding the leading tone has the key's
    strongest pull. D and G in B minor are stand-ins for home; A there, a ♭VII,
    leads back gently (2026-10-01).
  */
  const quality0 = of('quality')
  const leading = pc(subject.centre.tonic)
  const hasLeading = leading !== null && (quality0?.notes ?? []).some((n) => pc(n) === (leading + 11) % 12)
  const job = (fn: string, degree: number | null) =>
    fn === 'tonic' && degree !== 1 ? 'tonicStandIn' : fn === 'dominant' && !hasLeading ? 'dominantSoft' : fn
  if (role && level < 3) {
    if (level === 1) roleLines.push(p.jobPlain(job(role.fn, role.degree)))
    if (level === 2) {
      /*
        One sentence, not two. The degree a chord sits on and the job it does
        are different facts and can disagree — a borrowed chord on the fifth
        degree is not functioning as the dominant — and stating them as two
        flat labels in a row read as a contradiction rather than as the
        interesting thing it is.
      */
      /*
        The *name* of the function, not the domain value. `role.fn` is the
        string `'subdominant'` and it was going straight into a French sentence
        — "fonctionnant ici comme subdominant" — which is the same leak the
        chip row had, one layer further in.
      */
      const named = p.jobNamed(job(role.fn, role.degree))
      const fn = functionName(role.fn, chromeFor(currentLocale()))
      if (role.degree) roleLines.push(p.roleWithDegree(role.degree, centre, fn, named))
      else if (named) roleLines.push(p.roleWithoutDegree(fn, named))
    }
  }

  const quality = of('quality')
  const sus = of('suspension')
  /*
    The quality line is gone. It said "The chord itself is C major: C – E – G"
    directly under a chip row already reading "in the chord — C E G", so it was
    duplication before it was anything else. It was also the last place an
    English string from `tonal` reached the page: `chordName` is "C major" in
    every language, and there is no good way to translate it that is not just
    printing the notes again.
  */

  /*
    Said at every level, because it is the one place the tool is admitting it
    guessed. The numeral on screen claims major or minor; if no third was
    heard, that claim came from the key rather than from the chord, and the
    reader is owed that.
  */
  if (quality && !quality.certain && !sus) out.push(p.noThird(level))

  if (sus) {
    const s = sus.suspension
    out.push(
      p.suspension(level, {
        kind: s.kind,
        heldNote: s.suspended.note,
        heldRole: s.suspended.chordRole,
        thirdNote: s.displaces.note,
        thirdQuality: s.displaces.quality,
      }),
    )
    if (s.resolution === 'resolves') out.push(p.suspensionResolves(level, s.displaces.note))
    else if (s.resolution === 'moves on') out.push(p.suspensionMovesOn(level, s.displaces.note))
  }

  /*
    Ordinary chord: the role is the most interesting thing about it, so it
    leads. Unusual chord: it does not, so it waits.
  */
  const unusual = Boolean(of('substitution') ?? of('brightness') ?? of('pivot'))
  if (!unusual) out.push(...roleLines)

  const sub = of('substitution')
  if (sub) {
    const s = sub.substitution
    const args = {
      expected: s.expected,
      expectedNumeral: s.expectedNumeral,
      centre,
      removedNote: s.removed[0].note,
      removedRole: s.removed[0].chordRole,
      addedNote: s.added[0].note,
      addedRole: s.added[0].chordRole,
      added: s.added.map((a) => ({ note: a.note, degree: a.degree })),
    }
    out.push(p.substitution(level, args))
    if (s.allInKey) out.push(p.substitutionAllInKey(level, args))
  }

  const shade = of('brightness')
  /*
    bIII, bVI and bVII in a major key are rock's own chords before they are
    anyone's borrowings (Stephenson, Temperley; de Clercq & Temperley 2011:
    they co-occur as one flat-side palette). Said in that order — native
    first, the borrowing account second, as the other way it is described.
    The relationship stays modal interchange; only the wording moves
    (phase 86, rule 4).
  */
  const nativeRock = Boolean(shade) && isNativeRockChord(subject)
  if (shade && nativeRock) {
    out.push(p.nativeRock(level, subject.numeral))
  } else if (shade)
    out.push(
      p.modalInterchange(
        level,
        shade.tonic,
        shade.brightness.mode,
        shade.brightness.steps,
        shade.brightness.direction,
        centre,
      ),
    )
  /*
    And what the borrow achieves. Named, sourced and spelled is still not
    explained — the reader's question is what it does to the song, and that is
    a different fact from which note moved.
  */
  if (shade && level < 3) {
    const swapped = of('substitution')?.substitution.removed[0]?.note
    if (swapped)
      out.push(p.borrowEffect(shade.brightness.direction, say1(swapped), cap(shade.brightness.mode)))
  }

  else {
    const borrowed = of('borrowedFrom')
    if (borrowed && level === 3) out.push(p.diatonicTo(borrowed.scales))
  }

  if (unusual) out.push(...roleLines)

  const rel = of('relationship')
  /*
    "Tonicises X" is a claim that X arrives. When it does not — A7 in C going
    to F, not D — the chord is still shaped like V/ii and keeps that numeral,
    but what it does is lend a dominant's pull to a different chord. Said as
    that, not as a landing that never happens (phase 86, rule 1).
  */
  if (rel && rel.relationship === 'secondary-dominant') {
    const name = (s: string) => chordName(s, currentLocale(), solfegeOn())
    if (rel.landing && !rel.landing.resolves)
      out.push(
        p.dominantColour(level, {
          symbol: name(subject.symbol),
          target: name(rel.landing.target),
          next: rel.landing.next ? name(rel.landing.next) : null,
          targetNumeral: rel.target ?? '',
          spokenTarget: spokenNumeral(rel.target ?? ''),
        }),
      )
    else out.push(p.secondaryDominant(level, rel.target ?? '', spokenNumeral(rel.target ?? '')))
  }
  if (rel && rel.relationship === 'tritone-sub') out.push(p.tritoneSub(level))
  if (rel && rel.relationship === 'chromatic-mediant' && level === 2)
    out.push(p.chromaticMediant())

  const inside = of('insideTonic')
  if (inside) out.push(p.insideTonic(level, chordName(inside.symbol, currentLocale(), solfegeOn())))

  const vl = of('voiceLeading')
  if (vl) {
    const a = { from: vl.from, ...vl.leading }
    if (level === 3) {
      if (a.moves.length) out.push(p.voiceLeadingTerse(a))
    } else if (a.moves.length === 0) {
      out.push(p.voiceLeadingNoMoves(level, vl.from))
    } else if (level === 1) {
      if (a.common.length > 0 && a.smooth) out.push(p.voiceLeadingSmooth(a))
      else if (a.largest >= 4) out.push(p.voiceLeadingLeap(a))
    } else {
      out.push(p.voiceLeadingNamed(a))
    }
  }

  const outside = of('outside')
  if (outside && !shade) out.push(p.outside(level, say(outside.notes), centre))

  const res = of('resolution')
  if (res)
    out.push(
      p.resolution(level, say1(res.note), res.direction === 'up', say1(res.to), res.into ?? null),
    )

  const end = of('phraseEnd')
  if (end) out.push(p.phraseEnd(level, end.approach))

  const tones = of('chordTones')
  if (tones && level === 3)
    out.push(p.chordTones(tones.roles.map((r) => ({ ...r, note: say1(r.note) }))))

  const scales = of('chordScales')
  if (scales && scales.scales.length > 0)
    out.push(
      p.chordScales(
        level,
        scales.scales.map((x) => scaleLabel(x, currentLocale())),
        say(scaleNotes(scales.scales[0] ?? '')),
      ),
    )

  return out.filter(Boolean)
}
