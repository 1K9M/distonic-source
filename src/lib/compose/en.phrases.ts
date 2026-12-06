/**
 * English. The reference phrasebook — every string here was the literal that
 * used to live inside the composer, moved rather than rewritten, so the
 * existing output is unchanged and the tests that pinned it still pin it.
 */


import { spokenNumeral } from '../numerals'
import type { Phrases, SubstitutionArgs, SuspensionArgs, VoiceLeadingArgs } from './phrases'

const ORDINALS: Record<number, string> = {
  1: '1st', 2: '2nd', 3: '3rd', 4: '4th', 5: '5th', 6: '6th', 7: '7th',
}

const JOBS: Record<string, [string, string]> = {
  tonic: [
    'This is home. Everything else in the key is heard as a distance from it.',
    'the chord the key is measured from',
  ],
  subdominant: [
    'It moves away from home without much tension — the feeling of setting off rather than arriving.',
    'motion away from home, with weaker tension than the dominant',
  ],
  dominant: [
    'It leans hard on home and wants to fall back to it. That pull is the strongest one the key has.',
    'the strongest pull back to the tonic that the key has',
  ],
  tonicStandIn: [
    'It rests rather than pulls: it shares two notes with the home chord, so it can stand in for home without being home.',
    'a stand-in for home: it shares two notes with the tonic chord',
  ],
  dominantSoft: [
    'It leads back towards home, but gently: it lacks the leading tone, the note a semitone below home that gives a major V its pull.',
    'a pull back towards home, gentler than a V with the leading tone',
  ],
  modal: [
    'It is what gives this key its particular colour rather than any other.',
    'what gives this mode its colour rather than its neighbour’s',
  ],
  chromatic: [
    'It uses notes the key does not contain, which is why it stands out sharply from everything around it.',
    'outside the key, doing a specific job rather than belonging',
  ],
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const steps = (n: number) => (n === 1 ? 'one step' : `${n} steps`)
const list = (xs: string[]) =>
  xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`

export const en: Phrases = {
  borrowEffect: (direction, moved, mode) =>
    direction === 'darker'
      ? `Dropping ${moved} is what you are hearing: the chord keeps its root and its fifth, so it still sounds like the same place, but the ${mode} version of it — the same harmony with the light off. It is the standard move for a moment of doubt inside an otherwise bright song, which is why it turns up in so many of them.`
      : `Raising ${moved} lifts the chord out of the key's own colour: same root, same fifth, brighter third — it sounds like the same place seen in better weather. It opens a song out rather than shading it.`,

  headlineDegree: (name, numeral) => `The ${name} — ${numeral}`,
  headlineRelationship: (numeral, rel) => `${numeral} — ${rel}`,

  ambiguousParallel: (level, a, b) =>
    level === 1
      ? 'This stretch sits between two versions of the same home — the bright one and the dark one. Neither wins, which is the effect.'
      : level === 2
        ? `**Modal interchange**, not a key change: ${a} and ${b} share a tonic, so the music is borrowing the parallel mode's colour rather than moving anywhere.`
        : `Parallel: ${a} / ${b}. Interchange, not modulation.`,
  ambiguousRelative: (level, a, b, ta, tb) =>
    level === 1
      ? `This stretch could be heard as ${ta} or as ${tb} — they use exactly the same notes, and only which chord feels like home tells them apart.`
      : level === 2
        ? `${a} and ${b} are **relative** keys: identical notes, different tonic. Nothing in the pitch material separates them, only emphasis.`
        : `Relative: ${a} / ${b}. Same collection, different centre.`,
  ambiguousOther: (level, a, b, ta, tb, shared) =>
    level === 1
      ? `This stretch belongs to two keys at once — ${ta} and ${tb}. That is not the tool hedging; it is what the music is doing.`
      : level === 2
        ? `Genuinely in both ${a} and ${b} here: neither reading is the better one, and ${shared.length} of the chords belong to both.`
        : `${a} / ${b} — shared ${shared.join(' ')}`,

  distance: (n) => (n === 1 ? 'a semitone' : n === 2 ? 'a whole tone' : `${n} semitones`),

  briefHomeOnly: (centre, sure, alt) =>
    sure || !alt ? `It is in ${centre} throughout.` : `It is in ${centre}. Possible alternative reading: ${alt}.`,
  briefModulates: (centre, dests) =>
    `It sits in ${centre} and does not stay there — it moves to ${dests.map((d) => `${d.key} for the ${d.section}`).join(', and ')}.`,
  briefStructure: (order, distinct, alternating, kinds) => {
    const shape = alternating
      ? `${distinct[0]} and ${distinct[1]} taking turns`
      : order.length === 1
        ? `A single ${order[0]}`
        : list(distinct)
    return `${cap(shape)}, built from ${kinds} chord${kinds === 1 ? '' : 's'}.`
  },
  improviseHint: (key, tonic, kind, careful, colour) =>
    kind === null
      ? `To play over ${key}, every note lit here fits — they are the seven the song is built from.`
      : `To play over ${key}, every note lit here fits: they are the seven the song is built from. ${tonic} ${kind === 'minor' ? 'minor' : 'major'} pentatonic is that scale without ${careful.join(' and ')} — not wrong notes, the two that pull hardest, so they are worth landing on by choice rather than by accident.${
          colour
            ? ` Worth knowing that ${colour} is the note that makes this ${key} rather than plain ${kind === 'minor' ? 'minor' : 'major'}, so the pentatonic is the safe option and the colourless one.`
            : ''
        }`,
  momentReason: (r) => {
    switch (r.kind) {
      case 'direct-key-change': return `direct key change to ${r.to}`
      case 'pivot': return `pivot — ${spokenNumeral(r.from)} becomes ${spokenNumeral(r.to)}`
      case 'secondary-dominant': return `secondary dominant of ${spokenNumeral(r.target)}`
      case 'tritone-sub': return `tritone sub for the dominant of ${spokenNumeral(r.target)}`
      case 'modal-interchange':
        return `${spokenNumeral(r.numeral)} borrowed from ${
          r.mode ? `${r.tonic} ${r.mode[0].toUpperCase()}${r.mode.slice(1)}` : 'a parallel mode'
        }`
      case 'chromatic-mediant': return `chromatic mediant on ${spokenNumeral(r.numeral)}`
      case 'ambiguous': return 'sits in two keys at once'
      case 'outside-key': return `${spokenNumeral(r.numeral)} — outside the key`
      case 'uncommon': return `${spokenNumeral(r.numeral)} — uncommon here`
    }
  },
  briefMoments: (top) =>
    `What is worth a second look: ${top.map((m) => `the ${m.symbol} (${m.reason})`).join(', and ')}.`,
  briefPlain: (device, key) =>
    device
      ? `${device.symbol} is what gives ${key} its sound — the ${device.mode === 'ionian' ? 'dominant that pulls home' : `${device.numeral} the ${device.mode[0].toUpperCase()}${device.mode.slice(1)} mode is known by`}. Click ${device.symbol} to hear it${device.mode === 'ionian' ? ' lean back to home' : ' against the home chord'}.`
      : `Every chord sits inside ${key}. Click the home chord and then its neighbours to hear how far each one leans.`,
  briefOutside: (notes) => `${list(notes)} come from outside the key.`,
  briefNoThirds: (count, total) =>
    `${count >= total ? 'None of its chords have' : `${count} of its chords have`} a third, so whether it sounds major or minor is being decided by the melody rather than by the harmony.`,

  headlinePlain: (fn, isRoot) => {
    if (fn === 'tonic' && isRoot) return 'Home'
    switch (fn) {
      case 'tonic': return 'Restful, close to home'
      case 'dominant': return 'Tense — it wants to go home'
      case 'subdominant': return 'A step away from home'
      case 'modal': return 'Borrowed from outside the key'
      default: return 'A chord from outside the key'
    }
  },
  relationshipTitle: (rel) => {
    switch (rel) {
      case 'secondary-dominant': return 'a secondary dominant'
      case 'modal-interchange': return 'a borrowed chord'
      case 'tritone-sub': return 'a tritone substitution'
      case 'chromatic-mediant': return 'a chromatic mediant'
      default: return 'an outside chord'
    }
  },
  degreeName: (d) =>
    ['', 'tonic', 'supertonic', 'mediant', 'subdominant', 'dominant', 'submediant', 'leading tone'][d] ?? '',

  sectionModulates: (level, name, from, to, iv) =>
    level === 1
      ? `This section moves to a different home — it lifts from ${from} to ${to} and everything is measured from there instead.`
      : level === 2
        ? `${name} **modulates** to ${to}: the key itself changes, a ${iv} from ${from}. Numerals here are counted from the new tonic.`
        : `Modulates to ${to} (${iv} from ${from}).`,

  brightnessScale:
    'The modes run bright to dark — Lydian, Ionian, Mixolydian, Dorian, Aeolian, Phrygian, Locrian — each one note flatter than the last.',

  pivotDirect: (level, to) =>
    level === 1
      ? 'The key changes here, with nothing shared to prepare it — it simply lands somewhere new.'
      : `Direct modulation into ${to} — no chord is shared with the old key.`,

  pivotShared: (level, fromNumeral, from, toNumeral, to) =>
    level === 1
      ? 'This is the hinge. It belongs to both the old key and the new one, which is what makes the change feel prepared rather than abrupt.'
      : `**Pivot**: ${fromNumeral} in ${from}, ${toNumeral} in ${to}.`,

  jobPlain: (fn) => JOBS[fn]?.[0] ?? '',
  jobNamed: (fn) => JOBS[fn]?.[1] ?? '',

  roleWithDegree: (degree, centre, fn, named) =>
    `The ${ORDINALS[degree]} note of ${centre}, working as **${fn}** — ${named}.`,

  roleWithoutDegree: (fn, named) => `It is working as **${fn}** here — ${named}.`,

  quality: (name, notes) => `The chord itself is ${name}: ${notes.join(' – ')}.`,

  noThird: (level) =>
    level === 1
      ? 'It has no third, so it is neither happy nor sad on its own — the rest of the music decides.'
      : level === 2
        ? 'It has no third, so nothing in the chord itself says major or minor. The numeral above comes from the key, not from what you can hear.'
        : 'No third — the numeral is the key’s, not the chord’s.',

  suspension: (level, a: SuspensionArgs) => {
    const held = `${a.heldNote} (the ${a.heldRole})`
    const third = `${a.thirdNote}, the ${a.thirdQuality} third`
    return level === 1
      ? 'The note that would make it happy or sad has been swapped for the one next to it. Nothing in the chord says major or minor, so it simply hangs — which is the whole point of it.'
      : level === 2
        ? `A **suspension**: ${held} stands where the third would be. With no third the chord is neither major nor minor — it declines to say.`
        : `${a.kind}: ${held} for ${third}. No third, no major or minor claim.`
  },

  suspensionResolves: (level, note) =>
    level === 1
      ? 'It does settle: the very next chord puts the missing note back, so the wobble was only a delay.'
      : `Resolves — the next chord supplies ${note}, so it is a delayed third rather than a colour.`,

  suspensionMovesOn: (level, note) =>
    level === 1
      ? 'It never settles. The music moves on still holding it, which is why it hangs rather than resolving — a colour, not a question waiting for an answer.'
      : level === 2
        ? `It never lands: the music moves on rather than falling to ${note}. The fourth is a colour here, not a tension waiting to be discharged.`
        : `Unresolved — moves on rather than falling to ${note}. Colour, not tension.`,

  substitution: (level, a: SubstitutionArgs) =>
    level === 1
      ? `The key would normally give you ${a.expected} here. This is that chord with one note changed — ${a.removedNote} swapped for ${a.addedNote} — and that single note is the entire difference you are hearing.`
      : level === 2
        ? `${a.centre} predicts ${a.expected} on this root — the ${a.expectedNumeral}. This keeps the root and the fifth and swaps ${a.removedNote}, the ${a.removedRole}, for ${a.addedNote}.`
        : `Against the diatonic ${a.expected}: ${a.removedRole} → ${a.addedRole}.`,

  substitutionAllInKey: (level, a: SubstitutionArgs) =>
    level === 1
      ? 'And the note it swapped in is still one of the key’s own. A different chord, not a foreign one — which is why it sits here without sounding like an intruder.'
      : level === 2
        ? `And ${a.added.map((x) => `${x.note} is the ${x.degree}`).join(', ')} of ${a.centre}: every note still **diatonic**, so it substitutes without borrowing.`
        : `${a.added.map((x) => `${x.note}=${x.degree}`).join(', ')} — all diatonic, substitutes without borrowing.`,

  modalInterchange: (level, tonic, mode, n, direction, centre) =>
    level === 1
      ? `It is not from this key — it is the chord you would get in a ${direction} version of it. Same home note, a ${direction} colour over it.`
      : level === 2
        ? `**Modal interchange**: borrowed from ${tonic} ${cap(mode)}, ${steps(n)} ${direction} than ${centre}.`
        : `${tonic} ${cap(mode)} — ${steps(n)} ${direction}.`,

  diatonicTo: (scales) => `Diatonic to ${scales.join(', ')}.`,

  dominantColour: (level, a) =>
    `${level > 1 ? '**Dominant colour**. ' : ''}${a.symbol} is shaped like a lead-in to ${a.target}, but ${a.next ? `it goes to ${a.next} instead` : 'the song stops on it'} — the pull of a dominant without the landing.`,

  nativeRock: (_level, numeral) => `${numeral} is a **native rock chord** in a major key. It is also described as **borrowed** from the parallel minor.`,

  secondaryDominant: (level, target, spoken) =>
    level === 1
      ? 'For one moment it treats another chord as if that were home, and pulls towards it instead.'
      : level === 2
        ? `A **secondary dominant**. It is the five chord of ${spoken}, not of the key — borrowing the dominant's pull and aiming it somewhere else for a bar.`
        : `Tonicises ${target}. Substitute: subV/${target} a tritone away; altered is available for the b9/#9.`,

  tritoneSub: (level) =>
    level === 1
      ? 'It does the same job as the chord that normally goes here, sharing the two notes that create the pull, but from a different bass note.'
      : '**Tritone substitution** — the tritone is shared with the dominant it replaces; only the root moves.',

  chromaticMediant: () =>
    'A **chromatic mediant**: its root is a third from home, it shares about one note with the home chord, and it belongs to no scale the key implies. That is why it sounds lit from elsewhere rather than borrowed.',

  insideTonic: (level, symbol) =>
    level === 1
      ? 'Every note in it also belongs to the home chord. The bass has walked away from home but the harmony has not, which is most of why this feels restful rather than like a departure.'
      : level === 2
        ? `Every note of it sits inside ${symbol} — the tonic extended. The bass has moved and the harmony has not.`
        : `⊂ ${symbol} — tonic function under a moved bass. The numeral is the bass's opinion.`,

  voiceLeadingNoMoves: (level, from) =>
    level === 1
      ? `Every note of it is already in the ${from} before it — the chord barely changes at all.`
      : `Every note held over from ${from}; only the label changes.`,

  voiceLeadingSmooth: (a: VoiceLeadingArgs) =>
    `${a.common.length === 1 ? 'One note stays exactly where it was' : `${a.common.length} notes stay exactly where they were`}, and ${
      a.moves.length === 1 ? 'the other moves' : `the other ${a.moves.length} move`
    } by ${en.distance(a.largest)} at most. That is why it slides rather than jumps.`,

  voiceLeadingLeap: (a: VoiceLeadingArgs) =>
    `Little is held over from the ${a.from}, and the furthest note moves ${en.distance(a.largest)} — which is why this one lands as a step change.`,

  voiceLeadingNamed: (a: VoiceLeadingArgs) =>
    `**Voice leading** from ${a.from}: ${
      a.common.length ? `${list(a.common)} held over` : 'no common tone'
    }${a.moves.length ? `, ${a.moves.map((m) => `${m.from}→${m.to}`).join(', ')} moving ${en.distance(a.largest)} at most` : ''}.`,

  voiceLeadingTerse: (a: VoiceLeadingArgs) =>
    `From ${a.from}: ${a.common.length} common, ${a.moves.map((m) => `${m.from}→${m.to} ${m.semitones}`).join(', ')}.`,

  outside: (level, notes, centre) =>
    level === 1
      ? `The note${notes.length > 1 ? 's' : ''} ${list(notes)} ${notes.length > 1 ? 'are' : 'is'} not in the key. That is the sound you are hearing — the thing that makes this chord stand out.`
      : level === 2
        ? `${list(notes)} ${notes.length > 1 ? 'do' : 'does'} not belong to ${centre}. A note from outside the key is a **chromatic** note, and it is what gives the chord its colour.`
        : `Outside the key: ${notes.join(', ')}.`,

  resolution: (level, note, up, to, into) =>
    level === 1
      ? `${note} slides ${up ? 'up' : 'down'} by a semitone into the next chord. That is the pull you can hear.`
      : `${note} ${up ? 'rises' : 'falls'} a semitone into ${to}${into ? ` (into ${into})` : ''} — that is the pull.`,

  phraseEnd: (level, approach) =>
    level === 1
      ? 'This is where the phrase comes to rest.'
      : approach === 'perfect'
        ? '**Perfect cadence** — the dominant falling home, the strongest ending the key has.'
        : approach === 'plagal'
          ? '**Plagal cadence** — arriving home from the subdominant. Softer; it settles rather than resolves.'
          : approach === 'deceptive'
            ? '**Deceptive cadence** — the dominant promised home and landed on vi instead, the minor chord next door.'
            : 'The phrase comes to rest here.',

  chordTones: (roles) => roles.map((r) => `${r.note} (${r.interval})`).join(', '),

  chordScales: (level, scales, notes) =>
    level === 1
      ? notes.length
        ? `The notes that fit over it are ${notes.join(' ')} — those are the ones lit on the neck.`
        : ''
      : level === 2
        ? `A **chord-scale** is the scale that fits a chord in context. Here: ${scales[0]}.`
        : `Chord-scales: ${scales.slice(0, 3).join(' · ')}.`,
}
