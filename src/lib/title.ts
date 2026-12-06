/**
 * A *suggestion* for what to call a sheet. Never the answer.
 *
 * Two things can name a song for certain: a ChordPro `{title:}` directive,
 * which is the sheet saying its own name, and a corpus match, which is a real
 * identification. Everything else is a guess off the text, and guessing was
 * the wrong shape for this: a sheet analysed without either of those is now
 * kept as **Unnamed**, and pressing Save asks.
 *
 * This function survives as the pre-fill for that question. Getting it wrong
 * costs nothing now — the field is sitting there with a cursor in it.
 */

import { isChordLine } from './parser'

/** Lines above the music that say something other than the title. */
const METADATA =
  /^(capo|tuning|key|tempo|bpm|time|difficulty|author|submitted|transcribed|chords?|tabbed)\b\s*:?/i
/** Decoration sites and pastes add. Removed from the ends, never the middle. */
const DECORATION =
  /\s*[-–—|(\[]?\s*(guitar\s+)?(chords?|tabs?|lyrics?|ukulele|piano|ver\.?\s*\d+|version\s*\d+|official|acoustic)\s*[)\]]?\s*$/i

const MAX = 60

/** What a sheet is called before anyone has said. */
/**
 * The stored name of a song nobody has named.
 *
 * Deliberately not translated: it is written into the library and compared
 * against on load, so translating it would mean a song saved in French stops
 * being recognised as unnamed in English. It is translated where it is
 * *displayed* instead — see `t.unnamed`.
 */
export const UNNAMED = 'Unnamed'

/**
 * A line is a heading if it sits above the music and reads like prose.
 *
 * Section markers, chord lines and metadata are all excluded, so what survives
 * is the human-written line at the top of a paste — the song's name, usually
 * with the artist attached.
 */
function isHeading(line: string): boolean {
  const t = line.trim()
  if (!t) return false
  if (/^[[({]/.test(t)) return false
  if (/^[A-Za-z0-9 '-]+:$/.test(t)) return false
  if (METADATA.test(t)) return false
  if (isChordLine(t)) return false
  return /[A-Za-z]/.test(t)
}

function tidy(raw: string): string {
  let t = raw.trim().replace(/^["'“]|["'”]$/g, '')
  // Only strip decoration when something is left; "Chords" alone is a heading
  // for a sheet that has no better one.
  const stripped = t.replace(DECORATION, '').trim()
  if (stripped) t = stripped
  return t.slice(0, MAX)
}

/**
 * The sheet's own name for itself, or null if it does not offer one.
 *
 * Order matters and is the whole point: an explicit ChordPro title beats a
 * heading, a heading beats a lyric, and a lyric beats the chords. Only a sheet
 * that is nothing but chords gets named after its chords.
 */
export function titleFor(sheet: string): string | null {
  const lines = sheet.split('\n')

  const declared = lines.find((l) => /^\s*\{\s*(title|t)\s*:/i.test(l))
  if (declared)
    return tidy(declared.replace(/^\s*\{\s*(title|t)\s*:\s*/i, '').replace(/\}\s*$/, ''))

  // Everything above the first chord line or section marker is the header.
  let musicAt = lines.length
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim()
    if (!t) continue
    if (/^[[({]/.test(t) || /^[A-Za-z0-9 '-]+:$/.test(t) || isChordLine(t)) {
      musicAt = i
      break
    }
  }
  const heading = lines.slice(0, musicAt).find(isHeading)
  if (heading) return tidy(heading)

  // No header. A lyric is still a better name than the chords above it — it is
  // what the song is called by anyone singing it.
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim()
    if (!t || isChordLine(t) || /^[[({]/.test(t) || /^[A-Za-z0-9 '-]+:$/.test(t)) continue
    if (METADATA.test(t)) continue
    if (/[A-Za-z]/.test(t)) return tidy(t)
  }

  // Chords and nothing else: name it after the chords, which is all there is.
  const chords = lines.map((l) => l.trim()).find((l) => l && isChordLine(l) && !/^[[({]/.test(l))
  if (chords) return chords.replace(/\|/g, ' ').split(/\s+/).filter(Boolean).slice(0, 5).join(' ')

  return null
}
