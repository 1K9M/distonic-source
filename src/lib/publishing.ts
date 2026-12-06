/**
 * Save, publish, update, remix, delete: one lifecycle (phase 82, blocks 1
 * and 2), and this file is its single source of truth. The dialogs call
 * these; the tests walk the plan's table row by row through them.
 *
 *   Analyse or edit             → a local draft; nothing is published (rememberSong, as before)
 *   Save, box unticked          → the local entry is updated
 *   Save, box ticked            → saved locally first, then published
 *   Publish fails / times out   → "saved on this device; not published", and a retry that is idempotent
 *   Published from this browser → the entry is updated, with the edit token and the revision last seen
 *   Published, token missing    → offer "publish as another version"; ownership is never inferred
 *   Remix someone else's entry  → a new local song, `remixOf` set, no edit rights
 *   Delete the local copy       → local only; the public page stays
 *
 * Publishing always saves first, so nothing is ever only on the server.
 */

import { api, type ApiTransport, type PublishAnswer } from './api/transport'
import { chordsOnly } from './gallery'
import { hasNoArtist } from './gallery/normalise'
import { flattenChords, parseSong } from './parser'
import { explicitSave, loadSongs, updateSong, type StoredSong } from './storage'
import { reportEvent } from './telemetry/report'
import type { TonalCentre } from './types'

export type PublishResult =
  | { kind: 'published'; id: string; url: string; version?: number }
  | { kind: 'updated'; id: string; url: string }
  | { kind: 'existing'; id: string; url: string }
  | { kind: 'group'; id: string; url: string }
  | { kind: 'token-missing'; id: string; url: string }
  | { kind: 'revision'; id: string; url: string }
  | { kind: 'unavailable' }
  | { kind: 'refused'; reason: string; line?: number }
  | { kind: 'failed' }

export interface SaveOutcome {
  songs: StoredSong[]
  saved: StoredSong
  publish: PublishResult | null
}

export interface SaveRequest {
  sheet: string
  title: string
  artist: string
  centre?: TonalCentre | null
  songKey?: string
  identified?: { source: string; confidence: number }
  /** The box: "Add to the gallery". */
  publish: boolean
  /** The person chose "publish as another version" after a 409 or a lost token. */
  asNewVersion?: boolean
  /** Saving someone else's gallery entry makes it yours as a remix of it. */
  remixOf?: string
}

export const SITE = 'https://distonic.app'
const url = (id: string) => `${SITE}/g/${id}`

/** The entry that can speak for this song in the gallery: itself, or its most recent published sibling. */
export function publishedRecord(song: StoredSong, songs: StoredSong[] = loadSongs()): StoredSong | null {
  if (song.galleryEntryId) return song
  return songs.filter((s) => s.songKey !== undefined && s.songKey === song.songKey && s.galleryEntryId).sort((a, b) => (b.updatedAt ?? b.savedAt) - (a.updatedAt ?? a.savedAt))[0] ?? null
}

/** Save locally; then, if the box is ticked, publish or update. The save never waits on the network. */
export async function saveAndPublish(req: SaveRequest, transport: ApiTransport = api()): Promise<SaveOutcome> {
  const symbols = flattenChords(parseSong(req.sheet)).map((o) => o.symbol)
  const artist = hasNoArtist(req.artist) ? '' : req.artist.trim()
  let songs = explicitSave(
    req.sheet,
    req.title.trim(),
    req.centre ? { tonic: req.centre.tonic, mode: req.centre.mode } : undefined,
    req.songKey,
    req.identified,
    symbols,
    { artist, ...(req.remixOf ? { remixOf: req.remixOf } : {}) },
  )
  const saved = songs[0]
  reportEvent('save')
  if (!req.publish) return { songs, saved, publish: null }
  const publish = await publishSaved(saved, req, transport)
  songs = loadSongs()
  return { songs, saved: songs.find((s) => s.id === saved.id) ?? saved, publish }
}

/** Publish (or update) a song that is already saved. Also the Retry after a failure: it is idempotent. */
export async function publishSaved(saved: StoredSong, req: Pick<SaveRequest, 'title' | 'artist' | 'centre' | 'asNewVersion'>, transport: ApiTransport = api()): Promise<PublishResult> {
  const song = parseSong(saved.sheet)
  const artist = hasNoArtist(req.artist) ? null : req.artist.trim()
  const body = { title: req.title.trim(), artist, chords: chordsOnly(song), key: req.centre ? { tonic: req.centre.tonic, mode: req.centre.mode } : null }
  const owner = req.asNewVersion ? null : publishedRecord(saved)

  if (owner?.galleryEntryId && owner.editToken) {
    const r = await transport.update(owner.galleryEntryId, owner.editToken, { ...body, revision: owner.publishRevision ?? 1 })
    const id = owner.galleryEntryId
    if (r.status === 200 && r.body?.revision) {
      updateSong(saved.id, { galleryEntryId: id, editToken: owner.editToken, publishRevision: r.body.revision, publishState: 'published' })
      reportEvent('publish')
      return { kind: 'updated', id, url: url(id) }
    }
    if (r.status === 0 || r.status >= 500) return { kind: 'failed' }
    if (r.status === 409 && r.body?.reason === 'revision') return { kind: 'revision', id, url: url(id) }
    if (r.status === 409 && r.body?.reason === 'duplicate' && r.body.id) return { kind: 'existing', id: r.body.id, url: url(r.body.id) }
    if (r.status === 400) return refused(r.body)
    // 403 or 410: this browser no longer speaks for that entry.
    return { kind: 'token-missing', id, url: url(id) }
  }
  if (owner?.galleryEntryId && !req.asNewVersion) return { kind: 'token-missing', id: owner.galleryEntryId, url: url(owner.galleryEntryId) }

  const r = await transport.publish({ ...body, mode: req.asNewVersion ? 'version' : 'new' })
  const b: PublishAnswer = r.body ?? {}
  if (r.status === 201 && b.id && b.token) {
    updateSong(saved.id, { galleryEntryId: b.id, editToken: b.token, publishRevision: b.revision ?? 1, publishState: 'published' })
    reportEvent('publish')
    return { kind: 'published', id: b.id, url: url(b.id), version: b.version }
  }
  if (r.status === 200 && b.id) {
    // The same chart is already there. It is not ours to edit: no token is stored, nothing is claimed.
    reportEvent('publish_duplicate')
    return { kind: 'existing', id: b.id, url: url(b.id) }
  }
  if (r.status === 409 && b.id) return { kind: 'group', id: b.id, url: url(b.id) }
  if (r.status === 410) return { kind: 'unavailable' }
  if (r.status === 400) return refused(b)
  return { kind: 'failed' }
}

const refused = (b: PublishAnswer | null): PublishResult => ({ kind: 'refused', reason: b?.reason ?? 'refused', ...(typeof b?.line === 'number' ? { line: b.line } : {}) })

/**
 * Remix a gallery entry: a new song of your own, `remixOf` naming the
 * source, no token — publishing it later is a new publication or, for a
 * known song, "another version".
 */
export function remix(entry: { id: string; sheet: string; title: string; artist: string | null; centre: TonalCentre | null }): StoredSong[] {
  const symbols = flattenChords(parseSong(entry.sheet)).map((o) => o.symbol)
  const songs = explicitSave(entry.sheet, entry.title, entry.centre ?? undefined, undefined, undefined, symbols, { artist: entry.artist ?? '', remixOf: entry.id })
  reportEvent('remix')
  return songs
}

/** Unpublish from the browser that holds the token. The local song keeps its chords and forgets the entry. */
export async function unpublish(saved: StoredSong, transport: ApiTransport = api()): Promise<boolean> {
  const owner = publishedRecord(saved)
  if (!owner?.galleryEntryId || !owner.editToken) return false
  const r = await transport.unpublish(owner.galleryEntryId, owner.editToken)
  if (r.status !== 200 && r.status !== 410) return false
  for (const s of loadSongs().filter((x) => x.galleryEntryId === owner.galleryEntryId)) updateSong(s.id, { galleryEntryId: undefined, editToken: undefined, publishRevision: undefined, publishState: 'none' })
  return true
}
