/**
 * localStorage is where the library lives, on every device, always.
 *
 * Pasted content never leaves the browser in a form anyone but its owner can
 * read: no permalinks that encode a sheet, nothing that could carry lyrics off
 * this machine in the clear. A browser that has turned sync on (ADR-010)
 * keeps an *encrypted* copy at distonic.app, sealed with a key the server
 * never has; `lib/sync/` is the only code that talks to it, and this file is
 * still the source of truth on the device it runs on.
 */

/*
  `harmony.*`, not `distonic.*`, and deliberately.

  The product was renamed; these keys were not. They are in real people's
  browsers, and renaming them would silently empty the library of everyone who
  had one — a rename that costs users their data to make a string match a
  wordmark. The same reasoning keeps the launchd labels and the directory name.
*/
import { recordDeletion, recordDeletions } from './sync/store'
import { readList, readObject, wellFormedSong } from './schema'
import { artistIdentity, identityKey } from './gallery/normalise'

const SONGS_KEY = 'harmony.songs.v1'
const PREFS_KEY = 'harmony.prefs.v1'

export interface StoredSong {
  id: string
  title: string
  /**
   * Groups versions of the same song. Set from identification where a song was
   * recognised, otherwise from the sheet's fingerprint — so several saves of
   * one song sit together while remaining separate entries.
   */
  songKey?: string
  /** Where the title came from, so a guessed name is never shown as fact. */
  identified?: { source: string; confidence: number }
  sheet: string
  savedAt: number
  /**
   * When any field last changed. Sync merges by this — the most recent copy
   * of a song wins — so it is set on every write. Absent on entries saved
   * before sync existed; readers treat those as `savedAt`.
   */
  updatedAt?: number
  /** A manual override, if the user set one. */
  centre?: { tonic: string; mode: string }
  /** True when it was kept automatically rather than by pressing Save. */
  auto?: boolean
  /**
   * Chord symbols in playing order, cached at write time.
   *
   * Only used to recognise an edited sheet as the same song. Cached rather
   * than re-parsed because the alternative is parsing every stored song on
   * every save.
   */
  chords?: string[]
  /** Who sings it (phase 82). Absent or '' means unknown; "Unknown artist" is only ever a display fallback. */
  artist?: string
  /** The gallery entry this song was published as, from this browser. */
  galleryEntryId?: string
  /**
   * Where the published copy stands: `published` matches what is here,
   * `stale` means the song was edited since, `none` (or absent) was never
   * published from here.
   */
  publishState?: 'none' | 'published' | 'stale'
  /** The server's revision of the entry at the last publish; an update must name it. */
  publishRevision?: number
  /**
   * The edit token the server handed back once, on first publish. Whoever
   * holds it may update or unpublish the entry; nothing else proves
   * ownership (docs/publishing.md). Browser-bound.
   */
  editToken?: string
  /** The gallery entry this song was remixed from, if any — no edit rights come with it. */
  remixOf?: string
}

/**
 * A ceiling, not a policy. Songs are kept indefinitely; this exists only so a
 * runaway loop cannot fill the quota. The old limit was 100 and silently
 * discarded the 101st.
 */
export const MAX_SONGS = 5000

// ------------------------------------------------------------ persistence --

/**
 * What a write did (review R08). Storage can refuse — the quota, a browser
 * with site data blocked, a private window on some engines — and until now
 * the app said nothing and carried on as if it had saved. Every write now
 * answers; the last answer is readable; a failure is announced as an event
 * the app shows and offers to retry; and what was being written is held so
 * the retry has something to write.
 */
export type Persisted = { ok: true } | { ok: false; reason: 'quota' | 'unavailable' | 'full' }
export const PERSIST_FAILED = 'harmony:persist-failed'
let last: Persisted = { ok: true }
let pending: { key: string; value: unknown } | null = null

export function lastWrite(): Persisted {
  return last
}

/** Try the write that failed most recently, again. */
export function retryLastWrite(): Persisted {
  if (!pending) return last
  const { key, value } = pending
  return writeChecked(key, value)
}

function reasonFor(e: unknown): 'quota' | 'unavailable' {
  const name = e instanceof DOMException ? e.name : ''
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' ? 'quota' : 'unavailable'
}

/**
 * The one way the library says it changed (L04). Sync listens and pushes a
 * few seconds after the last one. Fired only for writes that happened, and
 * once per bulk operation — after the whole of it is in, tombstones included.
 */
export const LIBRARY_CHANGED = 'harmony:library-changed'
export function notifyLibraryChanged(): void {
  try {
    window.dispatchEvent(new Event(LIBRARY_CHANGED))
  } catch {
    /* no window to tell */
  }
}

function writeChecked(key: string, value: unknown, notify = true): Persisted {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    last = { ok: true }
    pending = null
    if (notify) notifyLibraryChanged()
  } catch (e) {
    last = { ok: false, reason: reasonFor(e) }
    pending = { key, value }
    try {
      window.dispatchEvent(new CustomEvent(PERSIST_FAILED, { detail: last }))
    } catch {
      /* no window to tell */
    }
  }
  return last
}

/** Announce a refusal that was decided here rather than by the browser. */
function refuse(reason: 'full'): Persisted {
  last = { ok: false, reason }
  pending = null
  try {
    window.dispatchEvent(new CustomEvent(PERSIST_FAILED, { detail: last }))
  } catch {
    /* no window to tell */
  }
  return last
}

export interface Prefs {
  tuningId: string
  /**
   * Print chord symbols in solfège (`Lam7`) rather than letters (`Am7`).
   *
   * Off by default and deliberately: sheets are written with letters
   * everywhere, so a player reading from paper needs the app to agree with it.
   * Offered because Spanish, Portuguese and French *speak* chords in solfège,
   * and a learner who thinks in Do-Re-Mi should be allowed to read them that
   * way. Only shown as a control in those languages.
   */
  solfegeChords: boolean | null
  colourMode: 'function' | 'pitch-class'
  /** 1 Plain .. 4 Advanced. See lib/explain.ts. */
  explainLevel: 1 | 2 | 3
  /**
   * Which way the song runs. Vertical suits a long song with lyrics, because
   * lines of words want to run down a page; horizontal suits a riff, because
   * the root movement becomes a contour you take in at a glance.
   */
  orientation: 'vertical' | 'horizontal'
  /**
   * The circle-of-fifths dial in the footer. Off by default: it is a second
   * way of saying what the ribbon already says, and it costs a corner of the
   * screen permanently to do it.
   */
  showKeyDial: boolean
  /**
   * The sheet instead of the map: the pasted text, formatted, chords coloured
   * and named in the chosen language, and no analysis drawn over it.
   * Persisted — someone who reads sheets reads sheets.
   */
  sheet: boolean
  /** The stack view instead of the chord map (phase 89, flag stack_view). Ignored while `sheet` is on. */
  stack: boolean
  /** Chord flight instead of the map (flag `flight`). Ignored while `sheet` is on; wins over `stack`. */
  flight: boolean
  /** The flight's frame: a 9:16 reel or a 1:1 square. */
  flightFormat: 'portrait' | 'square'
}

const DEFAULT_PREFS: Prefs = {
  tuningId: 'e-standard',
  // null = follow the language. Picking French should mean French, chord names
  // included; someone reading from a letter sheet can still say otherwise, and
  // that choice is then remembered as an explicit true or false.
  solfegeChords: null,
  colourMode: 'function',
  // Defaults to Fluent: the brief's reader already has the vocabulary, and the
  // lower levels are there for when he wants a concept unpacked, not as a
  // starting point.
  /**
   * Intermediate, not Advanced.
   *
   * Advanced was right when the only user was a player who already had the
   * vocabulary. For anyone arriving without it, the top level reads as a
   * wall — it assumes the words it would otherwise be teaching. The control
   * is one click away in the header for people who want less hand-holding.
   */
  explainLevel: 2,
  orientation: 'vertical',
  showKeyDial: false,
  sheet: false,
  stack: false,
  flight: false,
  flightFormat: 'portrait',
}

// Reading goes through the shared schema (R09): validated, never rewritten on failure, bad values set aside.

function write(key: string, value: unknown): void {
  writeChecked(key, value)
}

/** The songs, as one document, written once — what an import needs (R08). */
export function replaceSongs(songs: StoredSong[], { notify = true } = {}): Persisted {
  return writeChecked(SONGS_KEY, songs, notify)
}

export function loadSongs(): StoredSong[] {
  return readList(SONGS_KEY, wellFormedSong)
    .map((s) => (s.updatedAt === undefined ? { ...s, updatedAt: s.savedAt } : s))
    .sort((a, b) => b.savedAt - a.savedAt)
}

/** Whitespace-insensitive identity, so a reformatted paste is the same song. */
export function fingerprint(sheet: string): string {
  return sheet.replace(/\s+/g, ' ').trim().toLowerCase()
}

/**
 * How alike two chord sequences must be to count as the same song.
 *
 * Jaccard over chord bigrams. An appended verse scores about 0.7; correcting
 * one chord in a short eight-chord sheet costs two bigrams and lands at 0.56,
 * which is why the bar is 0.5 rather than the 0.6 it started at — a sheet
 * short enough to be edited in one place is exactly the sheet where a single
 * edit is expensive.
 *
 * Not free of false positives: two songs that are literally the same four
 * chords will merge. That asymmetry is deliberate. The cost of merging is a
 * note showing up on a neighbouring sheet; the cost of the opposite error is a
 * note vanishing the moment you fix a typo, and only one of those is
 * recoverable by looking at the screen.
 */
const SAME_SONG = 0.5
/** Below this, a short sheet can hit a high ratio on almost nothing. */
const MIN_SHARED = 4

function bigrams(chords: string[]): Set<string> {
  const out = new Set<string>()
  for (let i = 0; i + 1 < chords.length; i++) out.add(`${chords[i]}>${chords[i + 1]}`)
  return out
}

/**
 * The song this sheet belongs to, tolerating edits.
 *
 * Identity by exact text means editing one chord makes a new song, which
 * orphans every note attached to it and splits the library. Identity by chord
 * shape survives an edit.
 */
export function songKeyFor(chords: string[], songs: StoredSong[], fallback: string): string {
  const mine = bigrams(chords)
  if (mine.size === 0) return fallback
  let best: StoredSong | null = null
  let bestScore = 0
  for (const s of songs) {
    if (!s.chords?.length) continue
    const theirs = bigrams(s.chords)
    let shared = 0
    for (const g of mine) if (theirs.has(g)) shared += 1
    const union = mine.size + theirs.size - shared
    const score = union ? shared / union : 0
    if (score > bestScore && shared >= MIN_SHARED) {
      bestScore = score
      best = s
    }
  }
  return best && bestScore >= SAME_SONG ? (best.songKey ?? fingerprint(best.sheet)) : fallback
}

export interface LibraryEntry {
  /** The version to open: the newest. */
  song: StoredSong
  /** Every version, newest first, the open one included. */
  versions: StoredSong[]
}

/**
 * One row per song.
 *
 * Grouped by who and what (phase 82, P2): a title and an artist, compared
 * by identity v2 (`identityKey` — strict, every script), because two songs
 * called "Stay" by two different people are two songs. In a person's own
 * library a song with no artist still groups by its title — "one name, one
 * song" was the owner's rule for this list, and nothing in it comes from a
 * stranger. The public gallery is where "Unknown artist" never groups
 * (`groupKeyOf`, D423). A song with no usable title sits with the entries
 * that share its note identity. Nothing is deleted by this; every version
 * stays reachable under its song.
 */
export function libraryGroupKey(s: StoredSong): string {
  if (s.title.trim()) return `id:${identityKey(s.title, s.artist)}`
  return `\u0000${s.songKey ?? fingerprint(s.sheet)}`
}

export function libraryEntries(songs: StoredSong[]): LibraryEntry[] {
  const groups = new Map<string, StoredSong[]>()
  for (const s of songs) {
    const k = libraryGroupKey(s)
    groups.set(k, [...(groups.get(k) ?? []), s])
  }
  return [...groups.values()]
    .map((versions) => {
      const sorted = [...versions].sort((a, b) => b.savedAt - a.savedAt)
      return { song: sorted[0], versions: sorted }
    })
    .sort((a, b) => b.song.savedAt - a.song.savedAt)
}

/**
 * The publishing fields an entry carries forward (phase 82). Re-analysing
 * the same sheet keeps them; an edited sheet — a new entry of the same song
 * — inherits them from the published sibling and is marked `stale`, so the
 * next Save with "Add to the gallery" updates that entry rather than
 * publishing a second one. The token is only ever copied between entries of
 * one song in one browser's library.
 */
function carryPublishing(entry: StoredSong, existing: StoredSong | undefined, songs: StoredSong[]): StoredSong {
  const fields = (s: StoredSong) => ({
    ...(s.artist !== undefined ? { artist: s.artist } : {}),
    ...(s.galleryEntryId ? { galleryEntryId: s.galleryEntryId } : {}),
    ...(s.editToken ? { editToken: s.editToken } : {}),
    ...(s.publishRevision !== undefined ? { publishRevision: s.publishRevision } : {}),
    ...(s.publishState ? { publishState: s.publishState } : {}),
    ...(s.remixOf ? { remixOf: s.remixOf } : {}),
  })
  if (existing) return { ...fields(existing), ...entry }
  const sibling = songs
    .filter((s) => s.songKey !== undefined && s.songKey === entry.songKey && s.galleryEntryId)
    .sort((a, b) => (b.updatedAt ?? b.savedAt) - (a.updatedAt ?? a.savedAt))[0]
  if (!sibling) return entry
  return { ...fields(sibling), ...entry, publishState: sibling.publishState === 'published' || sibling.publishState === 'stale' ? 'stale' : entry.publishState }
}

/** Change some fields of one stored entry (phase 82: artist, publishing state). */
export function updateSong(id: string, patch: Partial<Omit<StoredSong, 'id'>>): StoredSong[] {
  const songs = loadSongs()
  if (!songs.some((s) => s.id === id)) return songs
  const next = songs.map((s) => (s.id === id ? { ...s, ...patch, updatedAt: Date.now() } : s))
  write(SONGS_KEY, next)
  return loadSongs()
}

export function saveSong(song: StoredSong): StoredSong[] {
  const all = loadSongs()
  const songs = all.filter((s) => s.id !== song.id)
  // At capacity a new song is refused, not silently traded for the oldest (R08).
  if (songs.length === all.length && songs.length >= MAX_SONGS) {
    refuse('full')
    return all
  }
  const next = [{ ...song, updatedAt: Date.now() }, ...songs]
  write(SONGS_KEY, next)
  return next
}

/**
 * Press Save: keep it and mark it as deliberately yours.
 *
 * Matched on content, not on id. Analysing already kept the sheet, so minting
 * a fresh id here produced a second copy of the same song — one auto, one
 * saved — every single time.
 */
export function explicitSave(
  sheet: string,
  title: string,
  centre?: { tonic: string; mode: string },
  songKey?: string,
  identified?: { source: string; confidence: number },
  chords: string[] = [],
  extra: { artist?: string; remixOf?: string } = {},
): StoredSong[] {
  const trimmed = sheet.trim()
  if (!trimmed) return loadSongs()
  /**
   * The first Save promotes the copy that analysing already kept; a second Save
   * makes a genuine new version.
   *
   * Otherwise analyse-then-Save left two entries for one sheet — one auto, one
   * saved — which is not what pressing Save once means. Saving again *is*
   * deliberate, so it gets its own id and both versions are kept, grouped
   * under the same song.
   */
  const auto = loadSongs().find(
    (s) => s.auto !== false && fingerprint(s.sheet) === fingerprint(trimmed),
  )
  const all = loadSongs()
  const named = title ? songWithTitle(title, all, auto?.id, extra.artist) : null
  const entry: StoredSong = {
    id: auto?.id ?? newId(),
    title: title || UNNAMED_TITLE,
    songKey:
      songKey ??
      auto?.songKey ??
      (named ? (named.songKey ?? fingerprint(named.sheet)) : undefined) ??
      songKeyFor(chords, all, fingerprint(trimmed)),
    identified,
    sheet: trimmed,
    savedAt: Date.now(),
    centre,
    auto: false,
    chords,
    ...(extra.artist !== undefined ? { artist: extra.artist } : {}),
    ...(extra.remixOf ? { remixOf: extra.remixOf } : {}),
  }
  return saveSong(carryPublishing(entry, auto, all))
}

/** What an unnamed save is called when nothing else names it. */
const UNNAMED_TITLE = 'Untitled sheet'

/** Titles compared the way a person compares them. */
export function sameTitle(a: string, b: string): boolean {
  const norm = (t: string) => t.trim().toLowerCase().replace(/\s+/g, ' ')
  return norm(a) !== '' && norm(a) === norm(b)
}

/**
 * The song that already carries this title, if any.
 *
 * Two entries with one name are one song as far as the person is concerned,
 * whatever the chord fingerprint thinks — a second paste of the same sheet
 * with a verse added, a corrected chord, a different transcription. The
 * library shows one row per song, so a save or a rename that lands on an
 * existing title joins that song rather than standing beside it.
 */
export function songWithTitle(title: string, songs: StoredSong[], excludeId?: string, artist?: string): StoredSong | null {
  // Phase 82: a different artist is a different song; a missing one on either side does not decide it.
  const who = artistIdentity(artist)
  return songs.find((s) => s.id !== excludeId && sameTitle(s.title, title) && (who === '' || artistIdentity(s.artist) === '' || artistIdentity(s.artist) === who)) ?? null
}

/** Versions of one song, newest first. */
export function groupBySong(songs: StoredSong[]): { key: string; versions: StoredSong[] }[] {
  const groups = new Map<string, StoredSong[]>()
  for (const s of songs) {
    const key = s.songKey ?? fingerprint(s.sheet)
    groups.set(key, [...(groups.get(key) ?? []), s])
  }
  return [...groups.entries()]
    .map(([key, versions]) => ({ key, versions: versions.sort((a, b) => b.savedAt - a.savedAt) }))
    .sort((a, b) => b.versions[0].savedAt - a.versions[0].savedAt)
}

/**
 * Keep a sheet without being asked.
 *
 * Analysing used to persist nothing — a song was only kept if you remembered to
 * press Save, and everything else was lost the moment you pasted the next one.
 * Anything analysed is now kept automatically. Re-analysing the same sheet
 * updates the existing entry rather than making a duplicate, so the list is a
 * history of songs rather than of keystrokes.
 */
export function rememberSong(
  sheet: string,
  title: string,
  centre?: { tonic: string; mode: string },
  songKey?: string,
  identified?: { source: string; confidence: number },
  chords: string[] = [],
): StoredSong[] {
  const trimmed = sheet.trim()
  if (!trimmed) return loadSongs()

  const songs = loadSongs()
  const print = fingerprint(trimmed)
  const existing = songs.find((s) => fingerprint(s.sheet) === print)

  const finalTitle = existing?.title || title
  const named = finalTitle ? songWithTitle(finalTitle, songs, existing?.id, existing?.artist) : null
  const entry: StoredSong = {
    id: existing?.id ?? newId(),
    title: finalTitle,
    songKey:
      songKey ??
      existing?.songKey ??
      (named ? (named.songKey ?? fingerprint(named.sheet)) : undefined) ??
      songKeyFor(chords, songs, print),
    identified: identified ?? existing?.identified,
    sheet: trimmed,
    savedAt: Date.now(),
    centre: centre ?? existing?.centre,
    // Keep an explicit save explicit: once you have pressed Save it stays
    // yours, and a later auto-touch does not demote it.
    auto: existing?.auto === false ? false : true,
    chords: chords.length ? chords : existing?.chords,
  }
  return saveSong(carryPublishing(entry, existing, songs))
}

/**
 * Correct a name by hand.
 *
 * Identification only knows 1,089 songs from two corpora that stop around
 * 1991, so for anything modern it finds nothing and the name is a guess from
 * the sheet. A guess you cannot correct is worse than no guess.
 */
export function renameSong(id: string, title: string): StoredSong[] {
  const trimmed = title.trim()
  if (!trimmed) return loadSongs()
  const songs = loadSongs()
  // Renaming onto a name the library already has makes this a version of
  // that song, not a second song with its name.
  const twin = songWithTitle(trimmed, songs, id)
  const next = songs.map((s) =>
    s.id === id
      ? // A hand-set name is a fact, not a guess: drop the identification
        // claim so the UI stops attributing the title to a corpus match.
        {
          ...s,
          title: trimmed,
          identified: undefined,
          updatedAt: Date.now(),
          songKey: twin ? (twin.songKey ?? fingerprint(twin.sheet)) : s.songKey,
        }
      : s,
  )
  write(SONGS_KEY, next)
  return loadSongs()
}

export function deleteSong(id: string): StoredSong[] {
  const next = loadSongs().filter((s) => s.id !== id)
  write(SONGS_KEY, next)
  // So the deletion wins against the copy on another device, if there is one.
  recordDeletion(id)
  return next
}

export function loadPrefs(): Prefs {
  const raw = readObject(PREFS_KEY)
  // Field by field: a setting of the wrong type is the default, not a crash somewhere later.
  const stored: Partial<Prefs> = {}
  if (typeof raw.tuningId === 'string') stored.tuningId = raw.tuningId
  if (raw.solfegeChords === true || raw.solfegeChords === false || raw.solfegeChords === null) stored.solfegeChords = raw.solfegeChords
  if (raw.colourMode === 'function' || raw.colourMode === 'pitch-class') stored.colourMode = raw.colourMode
  if (raw.orientation === 'vertical' || raw.orientation === 'horizontal') stored.orientation = raw.orientation
  if (typeof raw.showKeyDial === 'boolean') stored.showKeyDial = raw.showKeyDial
  if (typeof raw.sheet === 'boolean') stored.sheet = raw.sheet
  if (typeof raw.stack === 'boolean') stored.stack = raw.stack
  if (typeof raw.flight === 'boolean') stored.flight = raw.flight
  if (raw.flightFormat === 'portrait' || raw.flightFormat === 'square') stored.flightFormat = raw.flightFormat
  /*
    The theory levels went from four to three. Anyone who had chosen the old
    Expert has a 4 sitting in their browser, and passing it through would name
    the header control after a level that no longer exists.
  */
  return {
    ...DEFAULT_PREFS,
    ...stored,
    /*
      One register now. The level control asked people to classify themselves
      before they had seen anything, and most never touched it — so the text
      either talked over the reader or under them. Terms explain themselves
      where they appear instead, which serves both without a setting.
      Anyone carrying an old choice is brought to the single voice.
    */
    explainLevel: DEFAULT_PREFS.explainLevel,
  }
}

export function savePrefs(prefs: Prefs): void {
  write(PREFS_KEY, prefs)
}

export function newId(): string {
  return `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

/**
 * Delete every song and note this browser is holding.
 *
 * The library keeps whatever you analyse, which is the behaviour people want
 * and also a privacy problem nobody was told about — on a shared machine, the
 * next person sees what the last one was learning. Export existed; a way to
 * empty it did not, and "clear your browser data" is not an answer because it
 * takes everything else with it.
 *
 * Returns what it removed, so the caller can say so rather than guess.
 */
export function forgetEverything(): { songs: number; notes: number } {
  let songs = 0
  let notes = 0
  const now = Date.now()
  const ids: string[] = []
  try {
    const all = loadSongs()
    songs = all.length
    ids.push(...all.map((s) => s.id))
    localStorage.removeItem(SONGS_KEY)
  } catch {
    /* private mode */
  }
  try {
    const all = JSON.parse(localStorage.getItem('harmony.notes.v1') ?? '[]') as { id?: unknown }[]
    notes = all.length
    for (const n of all) if (typeof n?.id === 'string') ids.push(n.id)
    localStorage.removeItem('harmony.notes.v1')
  } catch {
    /* private mode, or nothing there */
  }
  // Delete means delete: with sync on, every one of these must lose to the
  // deletion on the other device too, not come back on the next pull. One
  // write for the tombstones, then one word to sync (L04).
  if (ids.length > 0) {
    recordDeletions(ids, now)
    notifyLibraryChanged()
  }
  return { songs, notes }
}

/*
  Which song was on screen last (phase 82, block 0) — remembered by id, on
  purpose, not worked out from which was saved last: opening an old song and
  closing the tab should bring that song back, not the newest one.
*/
const LAST_OPENED_KEY = 'harmony.lastOpened.v1'

export function rememberOpened(id: string | null): void {
  try {
    if (id) localStorage.setItem(LAST_OPENED_KEY, id)
    else localStorage.removeItem(LAST_OPENED_KEY)
  } catch {
    /* private mode: the worked example opens instead, which is fine */
  }
}

export function lastOpened(): string | null {
  try {
    return localStorage.getItem(LAST_OPENED_KEY)
  } catch {
    return null
  }
}
