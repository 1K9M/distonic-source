/**
 * How the detector's home was chosen, read from main's `SongKeys` (D529).
 *
 * The facade was written on the eval-quality branch, whose engine adds
 * diagnostics to `detectKeys` (`homeDiagnostics`, `SectionKey.inherited`,
 * phase 93). Main's engine does not have them, and the engine is not changed
 * to serve the facade: these are reconstructed here from what main's
 * `SongKeys` already carries. Nothing in the engine decides from them, there
 * or here.
 *
 *   evidence      the scorer's reasons for the home actually chosen (its row in
 *                 `global.all`), not the raw winner's
 *   readable      false when no chord symbol could be read (`detectKey`
 *                 returns an empty ranking exactly then)
 *   selection     which rule chose the home — the whole-chart scorer, the
 *                 section vote, or the opening chord (settleHome)
 *   differsFromRawWinner  the home is not the scorer's own winner
 *
 * `selection` needs the section vote's answer, which `detectKeys` does not
 * return. It is recomputed from each long section's unprimed reading
 * (`firstPass`, `chordCount`), with the same rule as `detectKeys` in
 * src/lib/key.ts (phase 87, D477). If that rule changes, this copy must
 * change with it; integration/__tests__/home-reading.test.ts pins the cases.
 */
import { Note } from 'tonal'
import type { SectionKey, SongKeys } from '../src/lib/key.ts'
import type { TonalCentre } from '../src/lib/types.ts'

export type HomeSelection = 'global' | 'section-vote' | 'opening-fallback'

export interface HomeReading {
  final: TonalCentre
  selection: HomeSelection
  differsFromRawWinner: boolean
  evidence: string[]
  readable: boolean
}

/** One key by pitch class and mode, whatever the spelling (Eb = D#). */
export const sameKey = (a: TonalCentre, b: TonalCentre) => Note.chroma(a.tonic) === Note.chroma(b.tonic) && a.mode === b.mode

/** `GLOBAL_VOTE` in detectKeys: the whole song's reading votes like a section, weighted 1.25. */
const GLOBAL_VOTE = 1.25

/** The section vote of detectKeys, before the opening chord is consulted (settleHome). */
function votedHome(keys: SongKeys): TonalCentre {
  const winner = keys.global.winner
  const same = (a: TonalCentre, b: TonalCentre) => a.tonic === b.tonic && a.mode === b.mode
  const tally = new Map<string, { centre: TonalCentre; chords: number }>()
  for (const s of [...keys.sections].sort((a, b) => a.sectionIndex - b.sectionIndex)) {
    if (!s.firstPass) continue
    const key = `${s.firstPass.tonic}|${s.firstPass.mode}`
    const row = tally.get(key) ?? { centre: s.firstPass, chords: 0 }
    row.chords += s.chordCount
    tally.set(key, row)
  }
  const rows = [...tally.values()]
  const total = rows.reduce((a, r) => a + r.chords, 0)
  const top = rows.map((r) => ({ ...r, w: r.chords * (same(r.centre, winner) ? GLOBAL_VOTE : 1) })).sort((a, b) => b.w - a.w)[0]
  return top &&
    (top.chords === total ||
      Note.chroma(top.centre.tonic) === Note.chroma(winner.tonic) ||
      (!rows.some((r) => same(r.centre, winner)) && top.chords * 2 >= total))
    ? top.centre
    : winner
}

/** The detector's own home and how it was chosen. Pass the detector's keys, never an override's. */
export function homeReading(detected: SongKeys): HomeReading {
  const { global, home } = detected
  const voted = votedHome(detected)
  // settleHome returns the voted centre itself or a candidate on another tonic.
  const selection: HomeSelection = !sameKey(home, voted) ? 'opening-fallback' : sameKey(voted, global.winner) ? 'global' : 'section-vote'
  return {
    final: { tonic: home.tonic, mode: home.mode },
    selection,
    differsFromRawWinner: !sameKey(home, global.winner),
    evidence: global.all.find((c) => sameKey(c, home))?.evidence ?? [],
    readable: global.all.length > 0,
  }
}

/**
 * The section reads home without its own evidence saying so: too short to
 * judge, or its unprimed reading was another key and home's head start
 * carried it.
 */
export function inheritsHome(section: SectionKey, home: TonalCentre): boolean {
  return sameKey(section.centre, home) && !(section.firstPass !== null && sameKey(section.firstPass, home))
}
