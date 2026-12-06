import { Note, Scale } from 'tonal'

/**
 * Chord-scale display names.
 *
 * We show the names a guitarist actually says ("Mixolydian b13", "Altered")
 * rather than tonal's internal keys ("mixolydian b6", "altered"). This module
 * is the single place that translates between the two, so the UI can hand a
 * display string straight back and get notes out.
 */

/** display fragment (lowercased) -> tonal scale name */
const ALIASES: Record<string, string> = {
  'mixolydian b13': 'mixolydian b6',
  'mixolydian b9 b13': 'phrygian dominant',
  'phrygian dominant': 'phrygian dominant',
  'lydian dominant': 'lydian dominant',
  'lydian b7': 'lydian dominant',
  altered: 'altered',
  'super locrian': 'altered',
  'half-whole diminished': 'half-whole diminished',
  'whole-half diminished': 'diminished',
  'harmonic minor': 'harmonic minor',
  'melodic minor': 'melodic minor',
  'harmonic major': 'harmonic major',
  'whole tone': 'whole tone',
  'natural minor': 'aeolian',
  major: 'major',
  minor: 'aeolian',
  'minor pentatonic': 'minor pentatonic',
  'major pentatonic': 'major pentatonic',
  'blues (minor)': 'blues',
  'blues (major)': 'major blues',
  blues: 'blues',
  ionian: 'ionian',
  dorian: 'dorian',
  phrygian: 'phrygian',
  lydian: 'lydian',
  mixolydian: 'mixolydian',
  aeolian: 'aeolian',
  locrian: 'locrian',
  'locrian #2': 'locrian #2',
  'dorian b2': 'dorian b2',
  'lydian augmented': 'lydian augmented',
}

/** Split "A Mixolydian b13" into ["A", "mixolydian b13"]. */
function split(display: string): [string, string] {
  const m = display.trim().match(/^([A-Ga-g](?:#{1,2}|b{1,2})?)\s+(.*)$/)
  if (!m) return ['', display.trim().toLowerCase()]
  return [Note.get(m[1]).name || m[1], m[2].toLowerCase()]
}

/** Notes of a chord-scale given its display name. Empty array if unknown. */
export function scaleNotes(display: string): string[] {
  const [tonic, quality] = split(display)
  if (!tonic) return []
  const tonalName = ALIASES[quality] ?? quality
  const s = Scale.get(`${tonic} ${tonalName}`)
  return s.empty ? [] : s.notes
}

/** Build a display name, keeping our preferred spelling of the quality. */
export function scaleName(tonic: string, quality: string): string {
  return `${tonic} ${titleCase(quality)}`
}

const KEEP_LOWER = new Set(['b13', 'b9', 'b7', 'b6', 'b5', '#11', '#9', '#4', '#2', '#5'])

function titleCase(s: string): string {
  return s
    .split(' ')
    .map((w) => (KEEP_LOWER.has(w) || w.startsWith('(') ? w : w[0].toUpperCase() + w.slice(1)))
    .join(' ')
}
