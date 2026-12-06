/**
 * /learn — the English text, verbatim from docs/plans/learn-concept-pages-en.md
 * (the owner's; not rewritten here). One block per concept, one table of
 * shared strings. The other four languages follow this shape exactly;
 * learn.test.ts holds them to the same keys.
 */

import type { ConceptId } from '../learn/concepts.ts'

export interface ConceptText {
  /** The plain-language title. */
  title: string
  /** The technical line under the hook: name · numerals · alias. */
  tech: string
  hook: string
  listenFor: string
  why: string
  /** Going further: aliases and adjacent terms only. */
  further: string
  practise: string
  /** The one-line note beside a chord the key does not have (phase 77). */
  outsideNote?: string
  /** A note under the key box (relative-minor, key-lift). */
  keyBoxNote?: string
  /** Blurbs for the neighbour links, keyed by the neighbour's id. */
  neighbours: Partial<Record<ConceptId, string>>
  metaTitle: string
  metaDescription: string
}

export interface LearnStrings {
  play: string
  stop: string
  abPlain: string
  abWithMove: string
  abHint: string
  fretboardCaption: string
  songsTitle: string
  songsOpen: string
  songsRetry: string
  songsFew: string
  practiseTitle: string
  nextTitle: string
  nextTryOwn: string
  nextLibrary: string
  statsLine: string
  quizTitle: string
  quizSub: string
  quizWhich: string
  quizSpot: string
  quizName: string
  quizRight: string
  quizWrong: string
  quizDone3: string
  quizDoneLess: string
  quizShare: string
  quizStart: string
  quizAgain: string
  quizA: string
  quizB: string
  badgeTitle: string
  mapTitle: string
  /** The map's tab title: what it teaches, in words someone would search for (D494). */
  mapMetaTitle: string
  mapSub: string
  mapTier: Record<1 | 2 | 3 | 4, string>
  /** The header slot and the gallery index link. */
  learn: string
  whyTitle: string
  termLabel: string
  inKey: string
  advancedTitle: string
  sandboxTitle: string
  sandboxHint: string
  unitLoop: string
  unitPhrase: string
  copied: string
  /** Phase 77 */
  keyBox: string
  /** The key box for a concept shown in a minor key (flat-two). */
  keyBoxMinor: string
  keyBoxRelative: string
  keyBoxLift: string
  outsideTitle: string
  changesTitle: string
  changesChord: string
  changesNotes: string
  changesInto: string
  changesMove: string
  changesNothing: string
  changesAdded: string
  stays: string
  upFrets: string
  downFrets: string
  boardsTitle: string
  boardsBefore: string
  boardsAfter: string
  boardsLow: string
  boardsWhole: string
  boardsShift: string
  fretsAbbr: string
  cardNotes: string
  cardFromRoot: string
  quality: Record<'major' | 'minor' | 'dim' | 'min7' | 'dom7', string>
  role: Record<'home' | 'away' | 'doorstep' | 'minor' | 'borrowed' | 'pointer', string>
  interval: Record<'root' | 'minor 3rd' | 'major 3rd' | 'flat 5th' | '5th' | 'minor 7th' | 'major 7th', string>
  liftNumeral: string
  liftFirst: string
  liftSecond: string
  liftMove: string
  liftJoin: string
  concepts: Record<ConceptId, ConceptText>
}

export const en: LearnStrings = {
  play: 'Play',
  stop: 'Stop',
  abPlain: 'A · Plain',
  abWithMove: 'B · With the move',
  abHint: 'Flip between the two and listen for the difference.',
  fretboardCaption: 'The note that changes',
  songsTitle: 'Hear it in real songs',
  songsOpen: 'Open at the moment it happens',
  songsRetry: 'Could not load the songs — try again',
  songsFew: 'More songs appear here as the gallery grows.',
  practiseTitle: 'What to practise',
  nextTitle: 'Where next',
  nextTryOwn: "Try it on your own song: paste a sheet and we'll highlight every place this happens.",
  nextLibrary: '{n} of your saved songs use this.',
  statsLine: 'Appears in {pct}% of gallery songs, mostly in the {section}.',
  quizTitle: 'Can you hear it?',
  quizSub: 'Three questions, about twenty seconds.',
  quizWhich: 'Which one has it?',
  quizSpot: 'Tap the chord where it happens.',
  quizName: "What's the trick in this one?",
  quizRight: "That's the one.",
  quizWrong: 'Listen again. Here they are side by side.',
  quizDone3: '3 out of 3. Your ears have got it.',
  quizDoneLess: '{n} out of 3. Have another go, the examples change each time.',
  quizShare: 'I can hear a {concept}. Can you?',
  quizStart: 'Start',
  quizAgain: 'Again',
  quizA: 'A',
  quizB: 'B',
  badgeTitle: 'The trick in this song',
  mapTitle: 'Learn by ear',
  mapMetaTitle: 'Learn chord progressions by ear',
  mapSub: 'Every idea starts with a sound. Pick one.',
  mapTier: { 1: 'Home', 2: 'How phrases end', 3: 'Borrowed and outside chords', 4: 'Leaving the key' },
  learn: 'Learn',
  whyTitle: 'Why it feels that way',
  termLabel: 'The name',
  inKey: 'in {key}',
  advancedTitle: 'Going further',
  sandboxTitle: 'Try your own',
  sandboxHint: '{n} slots. Swap any chord and listen to what it does to the {unit}.',
  unitLoop: 'loop',
  unitPhrase: 'phrase',
  copied: 'Copied',
  keyBox: 'Key of {key} major. Its natural chords:',
  keyBoxMinor: 'Key of {key} minor. Its natural chords:',
  keyBoxRelative: '{key} major and its relative, {rel} minor, share these seven chords:',
  keyBoxLift: 'Same four numerals, new home. Two chords live in both keys: {shared}.',
  outsideTitle: 'Outside the key',
  changesTitle: 'What changes',
  changesChord: 'chord',
  changesNotes: 'notes',
  changesMove: 'from A to B',
  changesInto: 'into {chord}',
  changesNothing: 'nothing moves',
  changesAdded: '{note} added',
  stays: 'stays',
  upFrets: 'up {n} fret|up {n} frets',
  downFrets: 'down {n} fret|down {n} frets',
  boardsTitle: 'On the fretboard',
  boardsBefore: 'before',
  boardsAfter: 'after',
  boardsLow: 'frets 0–5',
  boardsWhole: 'whole neck',
  boardsShift: '+{n} frets',
  fretsAbbr: '{n} fr',
  cardNotes: 'notes',
  cardFromRoot: 'from the root',
  quality: { major: 'major', minor: 'minor', dim: 'dim', min7: 'min7', dom7: 'dom7' },
  role: { home: 'home', away: 'away', doorstep: 'doorstep', minor: 'minor', borrowed: 'borrowed', pointer: 'pointer' },
  interval: { root: 'root', 'minor 3rd': 'minor 3rd', 'major 3rd': 'major 3rd', 'flat 5th': 'flat 5th', '5th': '5th', 'minor 7th': 'minor 7th', 'major 7th': 'major 7th' },
  liftNumeral: 'numeral',
  liftFirst: 'first half ({key})',
  liftSecond: 'second half ({key})',
  liftMove: 'move',
  liftJoin: 'the join',
  concepts: {
    'three-chords': {
      title: 'Home, away, and the pull back',
      tech: 'the primary chords · I, IV, V · tonic, subdominant, dominant',
      further: 'primary chords · authentic (perfect) cadence V → I · leading note (the 7th degree) · the other four natural chords are the secondary chords.',
      hook: 'Three chords, and one of them always wants to go home.',
      listenFor: 'The third chord. In A nothing is at stake. In B it leans forward, and the last chord feels like arriving.',
      why: 'Every key has a chord that feels like home (the tonic, I), one that feels like stepping outside (the subdominant, IV), and one that feels like standing on the doorstep wanting back in (the dominant, V). Together they are the primary chords, and most songs you know are built from just these three in different orders. All three are plain major chords: root, a note four frets up (the major 3rd), a note seven frets up (the 5th). What makes the doorstep chord pull is one of its notes, the 7th note of the scale, which sits a single fret below the home note. Your ear hears that gap and wants it closed. When the doorstep chord goes home, that note steps up one fret and the tension is gone: that move is called an authentic cadence (V → I).',
      practise: 'Play I–IV–V–I in G, then in C, then in D, and say "home, away, doorstep, home" out loud until your hands know which is which. Then play only V → I and hum the note that steps up.',
      neighbours: {
        'four-chord-loop': 'Add one minor chord and you get the loop behind half the charts.',
        'amen-ending': 'Going home from IV instead of V: softer, no doorstep.',
      },
      metaTitle: 'The three chords behind most songs: I, IV and V explained by ear',
      metaDescription: 'Hear why three chords are enough: home, away, and the one that pulls you back. Listen, compare, then find them in real songs.',
    },
    'four-chord-loop': {
      title: 'The loop that never lands',
      tech: 'I–V–vi–IV · the "four-chord song" · axis progression',
      further: 'I–V–vi–IV · vi–IV–I–V (the same loop rotated) · axis progression · "four-chord song".',
      hook: 'Four chords that go round forever, because they never quite finish.',
      listenFor: 'The last chord. A ends with a full stop. B ends with a comma, so your ear wants the first chord again.',
      why: 'A phrase that ends on the home chord (the tonic) sounds finished; that ending is a cadence. This loop avoids one on purpose. It leaves home, touches the doorstep chord, drops onto the sad-sounding minor chord (vi, the relative minor) and stops on the "away" chord (IV). Nothing in IV pushes, but two of its notes ease downward into the home chord, so the loop tips gently back to its own first chord. There is no ending, so it can repeat for a whole song without feeling stuck. Its name in chord numbers is I–V–vi–IV. Start the same loop from its third chord (vi–IV–I–V) and it sounds moodier with the same four shapes, which is the next page.',
      practise: 'Play the loop in G (G–D–Em–C). Then start it on the Em (Em–C–G–D) and notice that the mood changes while your hands do nothing new.',
      neighbours: {
        'relative-minor': 'Why the same loop sounds sad when you start on the minor chord.',
        'three-chords': 'The version that does come home.',
      },
      metaTitle: 'The four-chord loop (I–V–vi–IV): why it never gets old',
      metaDescription: 'Hear why the most-used progression in pop can repeat forever: it never lands. Compare it with a progression that does, then find it in real songs.',
    },
    'relative-minor': {
      title: 'Same chords, sadder home',
      tech: 'relative minor · vi becomes i · {key} major ↔ {rel} minor',
      further: 'relative minor / relative major · natural minor scale (Aeolian) · vi–IV–I–V.',
      keyBoxNote: '= i of {rel} minor',
      hook: 'Nothing changes except which chord you call home.',
      listenFor: 'The mood of the first and last chord. The two middle chords are identical in A and B.',
      why: 'Every major key has a minor twin that uses exactly the same seven notes and the same seven chords: the relative minor, built on the 6th note of the major scale. What differs is which chord the song keeps returning to. Return to the major one and the song feels bright; return to the minor one and the same material feels darker. The two home chords even share two notes; the difference is the 3rd above the root, four frets up in the major chord, three in the minor. Many songs drift between the twins, bright chorus and shadowed verse, without a single new chord.',
      practise: 'Play C–F–G–C, then Am–F–G–Am. Then improvise over both with the same seven notes and hear your licks change meaning.',
      neighbours: {
        'four-chord-loop': 'The famous loop lives on the border between the two twins.',
        'secondary-dominant': 'The outside chord songs use to push into the minor twin.',
      },
      metaTitle: 'Relative minor explained by ear: same chords, different home',
      metaDescription: 'Every major key has a minor twin with the same chords. Hear the difference, see it on the fretboard, and find songs that move between the two.',
    },
    'two-five-one': {
      title: 'The smooth way home',
      tech: 'ii–V–I · "two-five-one" · roots falling in fifths',
      further: 'ii–V–I · circle of fifths · dominant seventh · tritone resolution · "turnaround".',
      hook: 'Three chords falling like dominoes into home.',
      listenFor: 'The bass. In A it steps up and then jumps. In B it makes the same-sized drop twice, and each chord seems to hand off to the next.',
      why: 'The strongest move between two chords is a root falling by a fifth (seven frets), which is exactly the doorstep-to-home move, V → I. Put a chord in front that falls the same distance into V and you get two of those moves in a row: ii–V–I. The ii chord is the minor chord on the 2nd note of the scale, usually played as a minor 7th (four notes: root, minor 3rd, 5th, minor 7th). The V is played as a dominant 7th (root, major 3rd, 5th, minor 7th): it contains the two notes six frets apart called a tritone, one a fret below the home note and one a fret above the home chord\'s 3rd, and they close inward by one fret each. That is why the arrival feels prepared and inevitable. It is the backbone of jazz standards and appears in pop whenever a phrase needs to close smoothly.',
      practise: 'Play Am7–D7–G, then Dm7–G7–C, then Em7–A7–D, keeping the highest note moving as little as possible. Then play the bass notes alone and hear the two equal drops.',
      neighbours: {
        'amen-ending': 'The opposite mood: coming home without any push at all.',
        'secondary-dominant': "The same falling move, aimed at a chord that isn't home.",
      },
      metaTitle: 'ii–V–I explained by ear: the smoothest way back home',
      metaDescription: 'Hear why ii–V–I sounds so polished, compare it with a plain IV–V–I, see the falling bass on the fretboard, and find it in real songs.',
    },
    'amen-ending': {
      title: 'The soft landing',
      tech: 'plagal cadence · IV → I · the "amen" cadence',
      further: 'plagal cadence IV → I · authentic cadence V → I (the one with the push) · "amen cadence" · the same move with a minor iv is the next page.',
      hook: 'Coming home without being pushed.',
      listenFor: 'The last two chords. A arrives with a push. B settles, like sitting down.',
      why: 'The usual way home is from the doorstep chord (V → I, an authentic cadence), and its tension comes from one note sitting a single fret below the home note, straining upward. Go home from the "away" chord instead (IV → I) and that note is not there, so nothing pushes. Two notes simply ease downward by a fret and by two frets, and the home note is already present in both chords, ringing through. The result is calm, warm and a little hymn-like, which is why it is nicknamed the "amen" ending: it is the sound of the sung "a-men" at the end of a hymn. Its proper name is a plagal cadence.',
      practise: 'End the same phrase two ways, D → G and C → G, and decide which ending suits the last line of a song you know. Hum the top note each time: one steps up, one steps down.',
      neighbours: {
        'three-chords': 'The ending with the push.',
        'borrowed-iv': 'Darken that IV chord by one note and the soft landing turns bittersweet.',
      },
      metaTitle: 'The "amen" ending: plagal cadence (IV–I) explained by ear',
      metaDescription: 'Hear the difference between a pushed ending and a soft one. Compare V–I with IV–I, see which notes move, and find plagal endings in real songs.',
    },
    'deceptive-cadence': {
      title: 'The fake ending',
      tech: 'deceptive cadence · V → vi · also "interrupted cadence"',
      further: 'deceptive / interrupted cadence V → vi · compare authentic V → I · vi as the relative minor of I.',
      hook: 'Everything says "home". The song says "not yet".',
      listenFor: 'The last chord. Your ear has already predicted it. In B the prediction is almost right, which is what makes it sting.',
      why: 'The doorstep chord (V) makes a promise, and your ear fills in the home chord (I) before it arrives. Here the song lands on the minor chord next door, vi, instead: a deceptive cadence. Look at the notes and the trick is plain. The leading note still steps up into the home note, exactly as predicted. Two of the three notes are the home chord\'s own notes. Only the bass goes somewhere else, two frets up from where home would be, and that one note turns the arrival minor. Close enough to feel like landing, different enough to feel like a trapdoor. Songwriters use it to keep a section going, or to make a lyric land with a catch in the throat.',
      practise: 'Play C–F–G and stop. Sing the note you expect. Then land on Am instead and listen to that note still fitting.',
      neighbours: {
        'three-chords': 'The same phrase with the promise kept.',
        'borrowed-iv': 'Another way to add a shadow to a major key.',
      },
      metaTitle: 'Deceptive cadence explained by ear: the fake ending (V–vi)',
      metaDescription: "Hear how a song promises to end and doesn't. Compare V–I with V–vi, see why it almost works, and find deceptive cadences in real songs.",
    },
    'borrowed-iv': {
      title: 'The bittersweet chord',
      tech: 'minor iv · borrowed from the parallel minor · modal mixture',
      further: 'minor iv (iv) · modal mixture / modal interchange · parallel minor vs relative minor · the same borrowed note also lives in the ♭VI chord.',
      outsideNote: '{chord} is not one of {key} major\'s chords. It belongs to {key} minor (the parallel minor, same home note, darker scale). Borrowing it is called modal mixture.',
      hook: 'One note drops a single fret, and a happy song gets a lump in its throat.',
      listenFor: 'The third chord. In B it darkens. Then hear that dark note keep falling into the home chord.',
      why: 'Take the "away" chord (IV, a major chord) and lower its 3rd by one fret so it turns minor (iv). That lowered note is not in the key: it is the 6th note of the parallel minor scale, the minor key with the same home note, so the chord sounds like a cloud crossing the sun. A chord taken from the parallel minor is a borrowed chord, and the technique is called modal mixture. Because the lowered note sits one fret above a note of the home chord, it melts straight into it: the minor iv going home is a plagal cadence with a shadow on it. The effect is nostalgic and bittersweet rather than plainly sad, which is why it shows up right before the end of a line.',
      practise: 'In G, play C → Cm → G and follow the one moving note with your ear: E, E♭, D. Then do it in C with F → Fm → C: A, A♭, G.',
      neighbours: {
        'flat-seven': 'The other famous borrowed chord. This one sounds tough instead of tender.',
        'amen-ending': 'The same landing without the shadow.',
      },
      metaTitle: 'The minor iv chord: why one borrowed chord sounds bittersweet',
      metaDescription: 'Hear what happens when the IV chord turns minor in a major key. Compare both versions, watch one note fall on the fretboard, and find it in real songs.',
    },
    'flat-seven': {
      title: 'The rock chord',
      tech: '♭VII · borrowed from the parallel minor · the Mixolydian chord',
      further: '♭VII · Mixolydian mode · I–♭VII–IV (the "rock cadence") · borrowed chords / modal mixture.',
      outsideNote: '{chord} is not one of {key} major\'s chords. Its root is the lowered 7th note; the chord comes from {key} minor (or from the Mixolydian mode).',
      hook: 'A major chord one whole step below home. Instant swagger.',
      listenFor: 'The second chord. In A it strains toward home. In B it just stands there, broad and unbothered.',
      why: 'The doorstep chord (V) is tense because it holds the 7th note of the scale, one fret below home. Lower that note by a fret and build a plain major chord on it (root, major 3rd, 5th) and you get a chord two frets below the home chord: ♭VII, "flat seven". With the leading note gone there is nothing straining upward, so the chord stands flat-footed and open, slightly bluesy, and then walks home through the "away" chord (♭VII → IV → I). It is borrowed from the parallel minor, like the bittersweet chord, but it sounds tough instead of tender because it is a big major chord. Another way to hear it: with a lowered 7th the scale has become the Mixolydian mode, the scale of rock and folk. Anything with a singalong coda leans on it.',
      practise: 'Play G–F–C–G, then D–C–G–D, then A–G–D–A. Same shape of idea, three keys, all open chords. Notice that none of the second chords contains the leading note.',
      neighbours: {
        'borrowed-iv': 'The tender borrowed chord, from the same source.',
        'key-lift': "When the song doesn't just borrow a chord but moves house.",
      },
      metaTitle: 'The ♭VII chord: the borrowed chord behind the rock sound',
      metaDescription: 'Hear why a major chord a whole step below home sounds so big. Compare it with the normal V chord, see the one changed note, and find it in real songs.',
    },
    'flat-two': {
      // Written 2026-10-04 with the concept (from Toxic's D, D♭, Cm).
      title: "The dark neighbour",
      tech: "♭II · borrowed from the Phrygian mode · the Neapolitan, in classical music",
      further: "♭II · Phrygian mode · i–♭II–i, the \"Phrygian\" turn · the Neapolitan sixth (♭II in first inversion) · a chromatic slide into the tonic.",
      outsideNote: "{chord} is not one of the key's own chords: its root sits one fret above home. It comes from the Phrygian mode, the darkest of the minor modes.",
      hook: "A major chord one fret above home. It falls onto the tonic like a shadow.",
      listenFor: "The third chord. In A the song climbs back home from below. In B it sinks onto home from one fret above, and the last step sounds heavy, inevitable.",
      why: "Most chords reach home from below: the doorstep chord (V) holds a note one fret under the home note and pushes up into it. The ♭II comes at home from the other side. Build a major chord on the note one fret above home and its root falls a half step straight onto the tonic, so the whole chord seems to slide down into home like a door swinging shut. That lowered second note belongs to the Phrygian mode, the minor scale with its second step flattened, which is why the chord sounds darker than anything the ordinary minor key offers. Flamenco lives on it, so does a lot of metal, and pop uses it for menace: Toxic's chorus slides D, D♭, Cm, one fret at a time, into home.",
      practise: "Play Am–F–G–Am, then Am–F–B♭–Am. Then Em–C–D–Em against Em–C–F–Em. In each, find the root that sits one fret above home and hear it fall.",
      neighbours: {
        "flat-seven": "The other borrowed root: a whole step below home instead of a half step above.",
        "secondary-dominant": "The opposite pull: a chord that leans up into its target.",
      },
      metaTitle: "The ♭II chord: the dark half step above home",
      metaDescription: "Hear why a major chord one fret above home sounds so dark. Compare it with the ordinary minor-key progression, see the lowered second on the fretboard, and find it in real songs.",
    },
    'secondary-dominant': {
      title: 'The chord that points',
      tech: 'secondary dominant · V of V (V/V) · also V/vi, V/ii …',
      further: 'secondary dominant · V/V, V/vi, V/ii, V/IV · tonicisation (treating a chord as home for a moment) · compare the full ii–V–I.',
      outsideNote: '{chord} is not one of {key} major\'s chords: it contains {outside}. It is the dominant of {target}, so it is written V/V, "five of five".',
      hook: "A minor chord turns major for a moment, and suddenly it's pointing at the next chord.",
      listenFor: 'The third chord. In A it passes by. In B it brightens and leans hard into the fourth chord.',
      why: 'The doorstep chord (V) pulls toward home because it holds a note one fret below the home note. You can give any chord its own doorstep: take the chord before it, make it major or a dominant 7th, and it now holds a note one fret below its target. For a moment the song treats that target as if it were home, then carries on. Such a chord is a secondary dominant; the one before V is written V/V, "five of five". The raised note is outside the key, which is where the brightness comes from, but the song leaves the key for only one chord. It adds lift and direction without changing where home is. The same trick aimed at the relative minor (a major or 7th chord on the 3rd degree, V/vi) is the most common way songs push into their sad twin.',
      practise: 'Play G–Em–Am–D, then swap the Am for A7. Then try C–E7–Am and hear E7 point at the Am: which note of E7 is one fret below A?',
      neighbours: {
        'two-five-one': 'The same falling move, aimed at home.',
        'key-lift': 'When the song follows the pointer and stays there.',
      },
      metaTitle: 'Secondary dominants explained by ear: the chord that points',
      metaDescription: 'Hear how turning one chord major makes it pull toward the next. Compare both versions, see the raised note on the fretboard, and find it in real songs.',
    },
    'key-lift': {
      title: 'The last-chorus lift',
      tech: 'modulation up a whole step · the "truck driver\'s gear change" · new key, same numerals',
      further: 'modulation · key change · truck driver\'s gear change (up a half or whole step) · pivot chord (a chord shared by both keys, here {shared}) · compare relative minor, a change of home with no change of notes.',
      hook: 'Same chorus, everything one or two frets higher, and the room lifts with it.',
      listenFor: 'The join between the two halves. In B the floor moves.',
      why: 'Everything so far changed a chord inside the key. Here the whole key moves: a modulation. The song picks up its chorus and sets it down a fret or two higher, so every chord keeps its numeral (I, V, vi, IV) but gets a new name, and the singer has to reach. The energy jumps even though the chords relate to each other exactly as before. On guitar it is the most physical idea in theory: the same shapes, slid up the neck. The join is usually done with no preparation at all, which is why this blunt upward kind is affectionately called the truck driver\'s gear change; smoother songs announce it with a pointer chord (a secondary dominant of the new key) first. Songs usually save it for the final chorus, and some do it several times in a row.',
      practise: 'Play a chorus you know with no capo, then play the last repeat with every shape moved up two frets (barre chords help). Then find the one chord that appears in both keys and hold it across the join.',
      neighbours: {
        'secondary-dominant': 'The pointer chord that often announces the jump.',
        'relative-minor': 'A change of home with no change of notes at all.',
      },
      metaTitle: 'Key change in the last chorus: the "gear change" explained',
      metaDescription: 'Hear what happens when a chorus jumps up a key. Compare both versions, see every shape slide up the fretboard, and find key lifts in real songs.',
    },
  },
}
