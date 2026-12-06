/**
 * What the wording rules change (phase 86, Block 3).
 *
 * Rule 1 — how often the app says "tonicises X" when X does not follow. Billboard + RS200 (analyst DT only, so each RS200 song
 * counts once), every song read in its engine home key, as phase 80 §4
 * counted it. A secondary dominant is counted once per chord change (a held
 * chord repeated bar by bar is one chord); it resolves when the next chord with
 * a different root lands on the root a fourth above it. A false claim is an unresolved one whose
 * advanced (level 3) explanation still says "Tonicises".
 *
 * Rule 4 — flat-side chords (bIII, bVI, bVII) in a major-key reading: in how
 * many songs, and how many are explained as native rock chords first.
 *
 *   npx tsx bench/wording-count.ts
 */
import { Chord, Note } from 'tonal'
import { analyseSong } from '../src/lib/analysis'
import { explain } from '../src/lib/explain'
import { detectKeys } from '../src/lib/key'
import { benchOccurrences } from './keybench'
import { loadForReporting } from './split'

const { tuning, heldOut } = loadForReporting()
const songs = [...tuning, ...heldOut].filter((s) => s.analyst !== 'tdc')
let changes = 0
let resolved = 0
let unresolved = 0
let claims = 0
let falseClaims = 0
let songsWithFalse = 0
let flatSide = 0
let nativeFirst = 0
const flatSongs = new Set<string>()
const nativeSongs = new Set<string>()
for (const s of songs) {
  const occ = benchOccurrences(s)
  if (occ.length < 4) continue
  const chords = analyseSong(occ, detectKeys(occ).home)
  const idx = chords.map((_, i) => i).filter((i) => i === 0 || chords[i].symbol !== chords[i - 1].symbol)
  let any = false
  idx.forEach((i, k) => {
    const c = chords[i]
    if (c.relationship === 'modal-interchange' && c.centre.mode === 'ionian' && /^b(VII|VI|III)(?![IViv])/.test(c.romanNumeral)) {
      flatSide++
      flatSongs.add(s.id)
      const first = explain(c, { next: chords[i + 1], prev: chords[i - 1] }, 2).points[0] ?? ''
      if (/native rock chord/.test(first)) {
        nativeFirst++
        nativeSongs.add(s.id)
      }
    }
    if (c.relationship !== 'secondary-dominant') return
    changes++
    const root = Note.chroma(Chord.get(c.symbol).tonic ?? '')
    let nextRoot: number | undefined
    for (const j of idx.slice(k + 1)) {
      const r = Note.chroma(Chord.get(chords[j].symbol).tonic ?? '')
      if (r !== root) {
        nextRoot = r
        break
      }
    }
    const ok = root !== undefined && nextRoot !== undefined && nextRoot === (root + 5) % 12
    if (ok) resolved++
    else unresolved++
    const text = explain(c, { next: chords[i + 1], prev: chords[i - 1] }, 3).points.join(' ')
    if (/Tonicises/.test(text)) {
      claims++
      if (!ok) {
        falseClaims++
        any = true
      }
    }
  })
  if (any) songsWithFalse++
}
console.log(
  `secondary-dominant changes ${changes}: resolved ${resolved}, unresolved ${unresolved}; ` +
    `"Tonicises" said ${claims} times, falsely ${falseClaims} (in ${songsWithFalse} songs)`,
)
console.log(
  `flat-side chords in a major reading ${flatSide} (${flatSongs.size} songs); ` +
    `explained native-first ${nativeFirst} (${nativeSongs.size} songs)`,
)
