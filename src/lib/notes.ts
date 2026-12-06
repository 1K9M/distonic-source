/**
 * Free-text notes attached to a position in a song.
 *
 * The hard part is not storage, it is *keying*. A note that points at "chord
 * number 47" is worthless the moment a verse is inserted at the top, and a
 * note that silently detaches is worse than no note at all — it is the one
 * thing in this app the user authored, and everything else can be re-pasted.
 *
 * So a note does not remember a position. It remembers what was *around* it —
 * the chord's own symbol, the section it sat in, and the few chords either
 * side — and that anchor is re-resolved against the sheet every time the song
 * is parsed. This is the same trick a code-review comment uses to survive a
 * diff, and it fails in the same graceful way: when the anchor genuinely no
 * longer exists the note is marked orphaned and kept, never deleted.
 *
 * localStorage, like everything else here. Notes leave the browser only inside
 * the encrypted library a synced device keeps at distonic.app (ADR-010).
 */

import type { ChordOccurrence } from './parser'
import { readList, wellFormedNote } from './schema'
import { newId, notifyLibraryChanged } from './storage'

import { recordDeletion } from './sync/store'

const NOTES_KEY = 'harmony.notes.v1'

/** How many chords either side are remembered as context. */
export const CONTEXT = 3

export interface Anchor {
  /**
   * `chord` points at one chord; `section` at a whole section. There is
   * deliberately no `bar`: chord sheets carry no bar structure the parser can
   * trust, and inventing bars from column spacing would anchor notes to a
   * guess.
   */
  kind: 'chord' | 'section'
  /** The chord symbol as written, or '' for a section anchor. */
  symbol: string
  section: string
  /** Chords immediately before, nearest first. */
  before: string[]
  /** Chords immediately after, nearest first. */
  after: string[]
  /** Where it was when written — a tie-breaker, never the identity. */
  ordinal: number
}

export interface Note {
  id: string
  /** Groups with the song, so notes follow across saved versions. */
  songKey: string
  songTitle: string
  anchor: Anchor
  text: string
  createdAt: number
  updatedAt: number
}

export type MatchKind = 'exact' | 'moved' | 'orphan'

export interface ResolvedNote extends Note {
  /** Chord index, or section index for a section note. Null when orphaned. */
  index: number | null
  match: MatchKind
  /** What the anchor resolved to now, for the index listing. */
  where: string
}

// ------------------------------------------------------------- anchoring ---

export function anchorForChord(occurrences: ChordOccurrence[], index: number): Anchor {
  const o = occurrences[index]
  return {
    kind: 'chord',
    symbol: o.symbol,
    section: o.sectionName,
    before: occurrences
      .slice(Math.max(0, index - CONTEXT), index)
      .map((c) => c.symbol)
      .reverse(),
    after: occurrences.slice(index + 1, index + 1 + CONTEXT).map((c) => c.symbol),
    ordinal: index,
  }
}

export function anchorForSection(occurrences: ChordOccurrence[], sectionIndex: number): Anchor {
  const inSection = occurrences.filter((o) => o.sectionIndex === sectionIndex)
  return {
    kind: 'section',
    symbol: '',
    section: inSection[0]?.sectionName ?? 'Section',
    before: [],
    // A section is identified by its name and its opening chords: two sections
    // both called "Chorus" are told apart by what they actually play.
    after: inSection.slice(0, CONTEXT).map((o) => o.symbol),
    ordinal: sectionIndex,
  }
}

/**
 * Best-effort re-attachment.
 *
 * A chord anchor only ever matches a chord with the same symbol — a note about
 * a borrowed bVI must never land on an unrelated chord just because nothing
 * better was available. Among those, context wins and the old position only
 * breaks ties.
 */
const SECTION_WEIGHT = 2

export function resolveAnchor(anchor: Anchor, occurrences: ChordOccurrence[]): number | null {
  if (anchor.kind === 'section') return resolveSection(anchor, occurrences)

  let best: number | null = null
  let bestScore = -1
  occurrences.forEach((o, i) => {
    if (o.symbol !== anchor.symbol) return
    let score = o.sectionName === anchor.section ? SECTION_WEIGHT : 0
    anchor.before.forEach((sym, k) => {
      if (occurrences[i - 1 - k]?.symbol === sym) score += 1
    })
    anchor.after.forEach((sym, k) => {
      if (occurrences[i + 1 + k]?.symbol === sym) score += 1
    })
    const better =
      score > bestScore ||
      (score === bestScore &&
        best !== null &&
        Math.abs(i - anchor.ordinal) < Math.abs(best - anchor.ordinal))
    if (better) {
      best = i
      bestScore = score
    }
  })
  return best
}

function resolveSection(anchor: Anchor, occurrences: ChordOccurrence[]): number | null {
  const indices = [...new Set(occurrences.map((o) => o.sectionIndex))]
  let best: number | null = null
  let bestScore = -1
  for (const si of indices) {
    const inSection = occurrences.filter((o) => o.sectionIndex === si)
    if (inSection[0]?.sectionName !== anchor.section) continue
    let score = 0
    anchor.after.forEach((sym, k) => {
      if (inSection[k]?.symbol === sym) score += 1
    })
    const better =
      score > bestScore ||
      (score === bestScore &&
        best !== null &&
        Math.abs(si - anchor.ordinal) < Math.abs(best - anchor.ordinal))
    if (better) {
      best = si
      bestScore = score
    }
  }
  return best
}

export function resolveNotes(notes: Note[], occurrences: ChordOccurrence[]): ResolvedNote[] {
  return notes.map((n) => {
    const index = resolveAnchor(n.anchor, occurrences)
    const match: MatchKind =
      index === null ? 'orphan' : index === n.anchor.ordinal ? 'exact' : 'moved'
    return { ...n, index, match, where: describeAnchor(n.anchor, index, occurrences) }
  })
}

function describeAnchor(
  anchor: Anchor,
  index: number | null,
  occurrences: ChordOccurrence[],
): string {
  if (index === null) return `${anchor.symbol || anchor.section} — no longer in this sheet`
  if (anchor.kind === 'section') {
    return occurrences.find((o) => o.sectionIndex === index)?.sectionName ?? anchor.section
  }
  const o = occurrences[index]
  return `${o.symbol} · ${o.sectionName}`
}

// --------------------------------------------------------------- storage ---

function read(): Note[] {
  return readList(NOTES_KEY, wellFormedNote)
}

function write(notes: Note[]): void {
  try {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes))
    notifyLibraryChanged()
  } catch {
    /* quota, private mode — the app keeps working, it just forgets */
  }
}

/**
 * Every note, newest edit first.
 *
 * Two notes written in the same millisecond carry the same timestamp, so the
 * clock cannot order them. Insertion order breaks the tie: the stored array is
 * oldest-first, reversing it makes ties newest-first, and `sort` is stable.
 */
export function loadNotes(): Note[] {
  return read()
    .reverse()
    .sort((a, b) => b.updatedAt - a.updatedAt)
}

export function notesForSong(songKey: string): Note[] {
  return loadNotes().filter((n) => n.songKey === songKey)
}

/**
 * Write a note at an anchor. Empty text deletes — a note you have cleared is a
 * note you meant to remove, and making that a second gesture would be fussy.
 *
 * Pass `id` when editing a note that already exists. Without it, an edit made
 * after the sheet moved would be matched against the *old* anchor, miss, and
 * leave two notes on one chord. With it, the anchor is refreshed to where the
 * chord sits now, so a note re-anchors itself every time it is touched.
 */
export function putNote(
  songKey: string,
  songTitle: string,
  anchor: Anchor,
  text: string,
  id?: string,
): Note[] {
  const all = read()
  const same = (n: Note) =>
    id
      ? n.id === id
      : n.songKey === songKey &&
        n.anchor.kind === anchor.kind &&
        n.anchor.symbol === anchor.symbol &&
        n.anchor.section === anchor.section &&
        n.anchor.ordinal === anchor.ordinal
  const existing = all.find(same)
  const rest = all.filter((n) => !same(n))
  const trimmed = text.trim()
  if (!trimmed) {
    write(rest)
    return loadNotes()
  }
  const now = Date.now()
  write([
    ...rest,
    {
      id: existing?.id ?? newId(),
      songKey,
      songTitle,
      // An edit re-anchors to the current sheet; a fresh note anchors where it
      // was written. Either way the ordinal recorded is the one just seen.
      anchor,
      text: trimmed,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    },
  ])
  return loadNotes()
}

export function deleteNote(id: string): Note[] {
  write(read().filter((n) => n.id !== id))
  // So the deletion wins against the copy on another device, if there is one.
  recordDeletion(id)
  return loadNotes()
}

/**
 * The backup story, stated honestly: this app has no server, so the only thing
 * standing between a cleared browser and every note the user has written is a
 * file he can take away. Plain Markdown — greppable, diffable, and readable
 * without this tool ever running again.
 */
export function exportNotesMarkdown(notes: Note[]): string {
  const bySong = new Map<string, Note[]>()
  for (const n of notes) bySong.set(n.songKey, [...(bySong.get(n.songKey) ?? []), n])
  const lines = ['# Harmony notes', '', `Exported ${new Date().toISOString().slice(0, 10)}.`, '']
  for (const [, group] of bySong) {
    lines.push(`## ${group[0].songTitle}`, '')
    for (const n of [...group].sort((a, b) => a.anchor.ordinal - b.anchor.ordinal)) {
      const at =
        n.anchor.kind === 'section'
          ? n.anchor.section
          : `${n.anchor.symbol} in ${n.anchor.section}`
      lines.push(`- **${at}** — ${n.text}`)
    }
    lines.push('')
  }
  return lines.join('\n')
}
