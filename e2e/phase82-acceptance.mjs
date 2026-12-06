#!/usr/bin/env node
/**
 * Phase 82 acceptance, over HTTP, against a deployed Worker:
 *   BASE=https://distonic-staging.<sub>.workers.dev node e2e/phase82-acceptance.mjs
 *   BASE=https://distonic.app node e2e/phase82-acceptance.mjs   (the production smoke)
 *
 * A throwaway song goes through publish → duplicate → another version →
 * update → vote → request → unpublish, then every version it made is taken
 * down again, so production is left as it was found (bar the counters).
 * Suggestions, the home strip, the index, the sitemap and the flags in the
 * page are read. Exits non-zero on the first broken promise.
 */

const BASE = process.env.BASE ?? 'https://distonic.app'
const stamp = Date.now().toString(36)
const title = `Acceptance ${stamp}`
const artist = 'Distonic Smoke Test'
const chart = (x = '') => `[Verse]\nAm F C G\nAm F C G${x}`
let jar = ''
let failures = 0
const ok = (cond, what) => {
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${what}`)
  if (!cond) failures++
}
async function call(method, path, { body, token, headers = {} } = {}) {
  const r = await fetch(BASE + path, {
    method,
    redirect: 'manual',
    headers: { cookie: jar, ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const set = r.headers.getSetCookie?.() ?? []
  const c = set.find((x) => x.startsWith('distonic_access='))
  if (c) jar = c.split(';')[0]
  return r
}
const json = async (r) => {
  try {
    return await r.json()
  } catch {
    return null
  }
}

console.log(`phase 82 acceptance against ${BASE}`)
const page = await call('GET', '/', { headers: { accept: 'text/html', 'user-agent': 'Mozilla/5.0 (Macintosh) Safari/605.1.15' } })
const html = await page.text()
ok(page.status === 200 && jar !== '', 'the front door mints a browser code')
const flags = /<meta name="distonic-flags" content="([^"]*)"/.exec(html)?.[1] ?? ''
console.log(`  flags: ${flags || '(none)'}`)
const on = (f) => flags.split(',').includes(f)

const made = []
const first = await call('POST', '/api/gallery', { body: { title, artist, chords: chart() } })
const pub = await json(first)
ok(first.status === 201 && /^[A-Za-z0-9_-]{43}$/.test(pub?.token ?? ''), `publish → 201 with an edit token (${pub?.id})`)
if (pub?.id) made.push(pub)
const dup = await call('POST', '/api/gallery', { body: { title, artist, chords: chart() } })
ok(dup.status === 200 && (await json(dup))?.id === pub?.id, 'the same chart again → 200, the same id, no token')
const clash = await call('POST', '/api/gallery', { body: { title, artist, chords: chart('\n[Chorus]\nF G C C') } })
ok(clash.status === 409 && (await json(clash))?.id === pub?.id, 'the same song as another chart → 409 naming it')
const v2r = await call('POST', '/api/gallery', { body: { title, artist, chords: chart('\n[Chorus]\nF G C C'), mode: 'version' } })
const v2 = await json(v2r)
ok(v2r.status === 201 && v2?.version === 2, 'publish mine as another version → version 2')
if (v2?.id) made.push(v2)
const upd = await call('PUT', `/api/gallery/${pub?.id}`, { token: pub?.token, body: { title, artist, chords: chart('\n[Outro]\nDm E Am Am'), revision: 1 } })
ok(upd.status === 200 && (await json(upd))?.revision === 2, 'update with the token and revision 1 → revision 2')
const stale = await call('PUT', `/api/gallery/${pub?.id}`, { token: pub?.token, body: { title, artist, chords: chart('\n[Outro]\nDm G C C'), revision: 1 } })
ok(stale.status === 409, 'a stale revision → 409')
const wrong = await call('PUT', `/api/gallery/${pub?.id}`, { token: 'x'.repeat(43), body: { title, artist, chords: chart(), revision: 2 } })
ok(wrong.status === 403, 'a wrong token → 403')
const entry = await call('GET', '/g', { headers: { 'x-gallery': pub?.id ?? '' } })
const data = await json(entry)
ok(entry.status === 200 && !String(data?.chords ?? '').match(/lorem|ipsum/), 'the entry reads back as chords only')
if (on('votes')) {
  const v = await json(await call('POST', '/api/votes', { body: { id: pub?.id, value: 1 } }))
  ok(v?.up >= 1 && v?.mine === 1, 'a thumbs up counts')
  const back = await json(await call('POST', '/api/votes', { body: { id: pub?.id, value: 0 } }))
  ok(back?.mine === 0, 'and can be taken back')
}
if (on('growth')) {
  const rq = await call('POST', '/api/requests', { body: { title: `${title} request`, artist } })
  ok(rq.status === 201 || rq.status === 200, 'a request is taken')
  ok((await call('GET', '/g/requests', { headers: { accept: 'text/html' } })).status === 200, '/g/requests is a page')
}
if (on('inventory')) {
  const a = await json(await call('GET', '/api/artists?q=radioh'))
  ok(a?.results?.some((x) => x.name === 'Radiohead'), 'artists: "radioh" suggests Radiohead')
  const s = await json(await call('GET', '/api/songs?q=hotel%20cal'))
  ok(s?.results?.some((x) => x.title === 'Hotel California'), 'songs: "hotel cal" suggests Hotel California')
  const j = await json(await call('GET', `/api/songs?q=${encodeURIComponent('夜に駆')}`))
  ok(j?.results?.some((x) => x.title === '夜に駆ける'), 'songs: 夜に駆 suggests 夜に駆ける')
  const g = await json(await call('GET', `/api/songs?q=${encodeURIComponent(title.toLowerCase())}`))
  ok(g?.results?.some((x) => x.title === title), 'a new publication is suggested at once')
}
if (on('home')) {
  const h = await call('GET', '/api/home')
  const strip = await json(h)
  ok(h.status === 200 && typeof strip?.songs === 'number' && Array.isArray(strip?.cards) && strip.cards.length <= 8, `home strip: ${strip?.songs} songs, ${strip?.cards?.length} cards`)
}
ok((await call('GET', '/g?sort=liked')).status === 200, 'the index sorts')
ok((await call('GET', '/sitemap.xml')).status === 200, 'the sitemap answers')
ok((await call('POST', '/telemetry', { body: { kind: 'event', name: 'save', detail: null } })).status === 204, 'a product event is recorded')

// Leave nothing behind.
for (const m of made) {
  const d = await call('DELETE', `/api/gallery/${m.id}`, { token: m.token })
  ok(d.status === 200, `unpublish ${m.id}`)
}
ok((await call('GET', `/g/${pub?.id}`, { headers: { accept: 'text/html' } })).status === 404, 'an unpublished page is gone')
const again = await call('POST', '/api/gallery', { body: { title, artist, chords: chart('\n[Outro]\nDm E Am Am') } })
const back = await json(again)
ok(again.status === 201 && back?.id === pub?.id, 'publishing it again brings the same page back (owner-unpublished, D436)')
if (back?.token) ok((await call('DELETE', `/api/gallery/${back.id}`, { token: back.token })).status === 200, 'and it is taken down again')

console.log(failures ? `\n${failures} failed` : '\nall passed')
process.exit(failures ? 1 : 0)
