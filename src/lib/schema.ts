/**
 * One schema for everything persisted (review R09), shared by the library
 * store, the notes store, the import path — and, when it is enabled, sync.
 *
 * A stored value is whatever is in localStorage: another app's leftovers on
 * a shared origin, a half-written value, a hand edit, an older version of
 * this app. Every record is checked field by field on the way in and
 * dropped — not repaired — when it is not the shape the app reads; only the
 * fields the app reads are kept. A value that could not be read at all is
 * set aside under `<key>.bad`, never rewritten as empty, and offered for
 * export, so nothing is lost by being unreadable today.
 */

import type { Anchor, Note } from './notes'
import type { StoredSong } from './storage'

export const asArray = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
export const isStr = (v: unknown): v is string => typeof v === 'string'
export const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const MAX_SHEET = 200_000
const MAX_TEXT = 20_000

/** A record that throws while being looked at is not a record. */
export const guarded = <T>(fn: () => T | null): T | null => {
  try {
    return fn()
  } catch {
    return null
  }
}

export function wellFormedSong(v: unknown): StoredSong | null {
  if (!v || typeof v !== 'object') return null
  const s = v as Record<string, unknown>
  if (!isStr(s.id) || s.id.length === 0 || s.id.length > 128) return null
  if (!isStr(s.sheet) || s.sheet.length === 0 || s.sheet.length > MAX_SHEET) return null
  if (!isNum(s.savedAt)) return null
  const song: StoredSong = { id: s.id, title: isStr(s.title) ? s.title.slice(0, 500) : '', sheet: s.sheet, savedAt: s.savedAt }
  if (isNum(s.updatedAt)) song.updatedAt = s.updatedAt
  if (isStr(s.songKey) && s.songKey.length <= 256) song.songKey = s.songKey
  if (typeof s.auto === 'boolean') song.auto = s.auto // false means saved by hand and matters
  const c = s.centre as Record<string, unknown> | undefined
  if (c && typeof c === 'object' && isStr(c.tonic) && isStr(c.mode) && c.tonic.length < 4 && c.mode.length < 32)
    song.centre = { tonic: c.tonic, mode: c.mode }
  const i = s.identified as Record<string, unknown> | undefined
  if (i && typeof i === 'object' && isStr(i.source) && isNum(i.confidence))
    song.identified = { source: i.source.slice(0, 64), confidence: i.confidence }
  /*
    The chord cache (phase 82, P2). It is what lets an edited sheet stay the
    same song after a reload — `songKeyFor` matches on it — and this function
    used to drop it, so every reload forgot it. Kept when it is a list of
    short strings; anything else is dropped, and the next save rebuilds it.
  */
  if (Array.isArray(s.chords) && s.chords.length <= MAX_CHORDS && s.chords.every((c) => isStr(c) && c.length > 0 && c.length <= 32))
    song.chords = s.chords as string[]
  // Who sings it, and where it is published (phase 82). Each field on its own: one bad field is that field lost, not the song.
  if (isStr(s.artist) && s.artist.length <= 200) song.artist = s.artist
  if (isStr(s.galleryEntryId) && GALLERY_ID.test(s.galleryEntryId)) song.galleryEntryId = s.galleryEntryId
  if (s.publishState === 'none' || s.publishState === 'published' || s.publishState === 'stale') song.publishState = s.publishState
  if (Number.isInteger(s.publishRevision) && (s.publishRevision as number) >= 0) song.publishRevision = s.publishRevision as number
  if (isStr(s.editToken) && EDIT_TOKEN.test(s.editToken)) song.editToken = s.editToken
  if (isStr(s.remixOf) && GALLERY_ID.test(s.remixOf)) song.remixOf = s.remixOf
  return song
}

const MAX_CHORDS = 5000
const GALLERY_ID = /^[a-km-zA-HJ-NP-Z2-9]{8}$/
/** 32 random bytes, base64url: what the server hands back once, on first publish. */
const EDIT_TOKEN = /^[A-Za-z0-9_-]{43}$/

export function wellFormedNote(v: unknown): Note | null {
  if (!v || typeof v !== 'object') return null
  const n = v as Record<string, unknown>
  if (!isStr(n.id) || n.id.length === 0 || n.id.length > 128) return null
  if (!isStr(n.songKey) || !isStr(n.text) || n.text.length > MAX_TEXT) return null
  if (!isNum(n.createdAt) || !isNum(n.updatedAt)) return null
  const a = n.anchor as Record<string, unknown> | undefined
  if (!a || typeof a !== 'object' || (a.kind !== 'chord' && a.kind !== 'section')) return null
  const strs = (x: unknown): string[] => asArray(x).filter(isStr).map((y) => y.slice(0, 64)).slice(0, 8)
  const anchor: Anchor = {
    kind: a.kind,
    symbol: isStr(a.symbol) ? a.symbol.slice(0, 64) : '',
    section: isStr(a.section) ? a.section.slice(0, 200) : '',
    before: strs(a.before),
    after: strs(a.after),
    ordinal: isNum(a.ordinal) ? a.ordinal : 0,
  }
  return {
    id: n.id,
    songKey: n.songKey,
    songTitle: isStr(n.songTitle) ? n.songTitle.slice(0, 500) : '',
    anchor,
    text: n.text,
    createdAt: n.createdAt,
    updatedAt: n.updatedAt,
  }
}

// ------------------------------------------------------ the boundary ------

const BAD_SUFFIX = '.bad'
export const RECOVERY_CHANGED = 'harmony:recovery-changed'

/** Set a value aside for export — once; a later good write leaves it there until exported or dismissed. */
function setAside(key: string, raw: string): void {
  try {
    if (localStorage.getItem(key + BAD_SUFFIX) === null) {
      localStorage.setItem(key + BAD_SUFFIX, raw)
      window.dispatchEvent(new Event(RECOVERY_CHANGED))
    }
  } catch {
    /* if even that fails, the raw value is still under its own key: nothing rewrote it */
  }
}

/**
 * Read a list of records from a key. Parse failures and non-lists yield an
 * empty list; malformed entries are dropped; either case sets the raw value
 * aside. The key itself is never written here.
 */
export function readList<T>(key: string, wellFormed: (v: unknown) => T | null): T[] {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(key)
  } catch {
    return []
  }
  if (raw === null || raw === '') return []
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    setAside(key, raw)
    return []
  }
  if (!Array.isArray(parsed)) {
    setAside(key, raw)
    return []
  }
  const out: T[] = []
  let dropped = 0
  for (const v of parsed) {
    const r = guarded(() => wellFormed(v))
    if (r) out.push(r)
    else dropped++
  }
  if (dropped > 0) setAside(key, raw)
  return out
}

/** Read an object of settings; anything that is not an object is nothing, and set aside. */
export function readObject(key: string): Record<string, unknown> {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(key)
  } catch {
    return {}
  }
  if (raw === null || raw === '') return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>
  } catch {
    /* fall through */
  }
  setAside(key, raw)
  return {}
}

/** What was set aside: each key with the raw value that could not be read. */
export function recoverable(): { key: string; raw: string }[] {
  const out: { key: string; raw: string }[] = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && k.endsWith(BAD_SUFFIX)) out.push({ key: k.slice(0, -BAD_SUFFIX.length), raw: localStorage.getItem(k) ?? '' })
    }
  } catch {
    /* nothing readable */
  }
  return out.sort((a, b) => a.key.localeCompare(b.key))
}

/** Forget the set-aside copies — after they were exported, or on request. */
export function clearRecoverable(): void {
  try {
    for (const { key } of recoverable()) localStorage.removeItem(key + BAD_SUFFIX)
    window.dispatchEvent(new Event(RECOVERY_CHANGED))
  } catch {
    /* nothing to clear */
  }
}
