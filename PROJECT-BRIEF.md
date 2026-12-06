# Distonic — project brief

What exists today, how it is built, and where it is thin. Written to be handed
to someone who has never seen the code.

Current at 2026-09-15: **648 tests** plus 8 on the Worker runtime, 374
recorded decisions across 78 phases, and key detection at **88.0%**. Running
cost is **$14.20/year** for the domain and nothing else — Cloudflare's free
tier carries the Worker and D1 at current traffic; the mini is the fallback. **Public since Stage A (2026-09-15)** — open to anyone,
free, no account, unannounced. The version before the last one described a
different product and had been wrong for about a month — see *What changed*
at the end.

---

## What it is

**A web app that reads a chord sheet and explains what the music is doing.**
Paste chords, get back the key, a colour-coded map of the song, what every
chord's job is within that key, its shape on a fretboard, and a paragraph
explaining why the interesting ones work.

Live at **https://distonic.app**. Free, no ads, no account, nothing you paste
leaves your browser. Public and unannounced since 2026-09-15.

**Who it is for has changed, and this is the important part.** It began as a
reference instrument for one experienced player — full theory vocabulary on
screen, no onboarding, density over friendliness. It is now aimed at musicians
who play well and were never formally taught: people who can hear that a chord
is doing something and have no name for it.

That reversal drives most of what follows. The app explains terms where they
appear rather than assuming them, speaks five languages, and says plainly when
it is unsure.

---

## Functional capabilities

**Input.** Ultimate Guitar (chord line above lyric line, aligned by column) and
ChordPro (`[C]inline`). Handles the mess real sheets contain — capo lines,
`N.C.`, bar lines with repeat counts, `Verse 1:` and `[Bridge]` headers, CRLF,
and extended symbols (`C6/9`, `A7#9`, `F#m7b5`, `Dm/C`, `Csus4`, `E5`). English
words beginning with a note letter — "Bad", "Cage", "Fade" — are rejected by
validating the suffix against a closed alias table rather than a loose regex.

**Key detection, and its honest number.** 88.0% agreement with annotated keys
on the RS200 corpus; 84.9% on the held-out partition alone. Every candidate
carries a per-signal breakdown that sums
exactly to its score, and the UI shows the gap to second place. Where a section
disagrees with the song, it says so; where two keys genuinely both fit, it
draws the span rather than picking.

**Explanations.** Analysis ends at a discriminated union of facts; a phrasebook
per language turns facts into prose. Terms explain themselves on hover through
a 24-entry glossary. Three points show by default with the rest on request — a
secondary dominant used to produce 150 words — and the unusual fact leads,
because the chord that is not in the key is the reader's actual question.

**Five languages.** English, Spanish, Portuguese, French, Japanese — interface,
note names, key names, chord symbols and the explanations themselves, the song
brief included. What does not change is the reader's own section names, chord
symbols, Roman numerals and guitar conventions like `EADGBE`, none of which
should.

**Two layouts, a sheet, and full screen.** Vertical for a long song with
lyrics, horizontal for a riff. The **sheet** is the third way to look at a
song: the pasted text as it was, chords over their syllables, each coloured by
what it does in the key and named the way the chosen language names it, and
no analysis drawn on it — click a chord and the panel says what it is. **Full
screen** is a button in the header: the browser takes the whole screen, the
controls go, the type grows by half, the screen stays awake; the map-or-sheet
toggle is the one control that stays.

**A fretboard that answers "what do I play".** Four tunings. On the key layer
it names the pentatonic and the two notes it leaves out — not wrong notes, the
two that pull hardest — and says when the pentatonic drops the note that makes
the mode itself, which it does in every mode but Ionian and Aeolian.

**Also:** a piano axis whose keys sound when pressed, per-chord and per-section
notes anchored to content so they survive edits, a library in `localStorage`
with import/export and delete-all, cross-song search for where else a
progression appears, and a "Wrong?" button that builds a report shaped as a
test fixture, shows it in full, and sends it to distonic.app — chords and
correction only, the sheet too if you tick the box — or copies it, or opens
it in mail.

---

## Architecture

**Client-side.** Vite 8, React 19, TypeScript strict, Tailwind 4, `tonal`
for the music maths. *Understand the chords in a song — and know what to
practise next.* All analysis runs in the browser; songs, notes and
settings live in `localStorage`, exportable as one JSON file and importable
on another device (the import validates every record field by field and
survives hostile files — D359; the same validators guard every read from
storage and every sync envelope, and a record that fails them is set aside
for export, never rewritten). A write the browser refuses — storage full,
private mode — is a banner with *retry* and *export*, not a silent loss.
Nothing you paste leaves the browser unless you send it yourself.

**The server is one function** — `server/handle.mjs`, a WHATWG Request in
and a Response out — doing five things: security headers, a signed code per
browser, files, three small routes, and the gallery (`/g`: publish, page,
index, card, sitemap). Plus a control page. **It runs on
Cloudflare** (ADR-014, 2026-09-15): `server/worker.mjs` supplies D1 for the
database, Static Assets for the files, secrets for the keys, a cron for the
prune, and Cloudflare Access in front of the control page. The same function
runs on the Mac mini through `server/app.mjs`, the node adapter, as the
fallback — unrouted, mirrored from D1 every night, backed up as before.

```
  browser ──── Cloudflare edge ──── Worker (handle.mjs) ──── D1
                                        └── /_control behind Access
  mini:  :8420 / :8422 (tailnet) ── the same handle.mjs ── data/harmony.db, mirrored nightly
```

**A code per browser, minted silently (Stage A, D358).** There was an invite
gate; there is not. A browser arriving with no cookie is minted a code on its
first page load — a row with no plaintext and no label — and the signed cookie
is set on that response. Nothing is shown. Sixty mints an hour per address, then
a 429 — the count lives in the database, not in a process that restarts;
unknown paths are 404s, so a scanner is not minted anything by asking
for `/.env`; a revoked code is a blocked browser (`make revoke ID=n`); codes
unseen 30 days are pruned nightly (`com.lifeos.harmony.prune`) with
everything keyed on them. The code is what every record keys on, which is why
it stayed when the gate went.

**`connect-src 'self'`, the exact policy.** The page can open a connection to
its own origin and to no other; CSP cannot name a path, so this is the
strongest thing the header can say, and `bench/capabilities.ts` reads it off
the wire and fails if `connect-src` is ever anything but `'self'`. On that
origin the page calls two paths, both pinned as the only literals
`lib/telemetry/` may name (`guardrails.test.ts`): **`POST /telemetry`** on
every analysis with a *profile* of the sheet — chords, distinct chords,
sections, lines, format, lyrics-or-not, warning count, language, detected key
and confidence, parse / detect / analyse milliseconds, and on a crash the
error's type, message and five frames — and never its text: the server
refuses any body with a `sheet` field or sheet-shaped text under any key at
any depth, 4 KB on the wire, rate-limited per browser and per address, and
the capability gate posts a smuggled chord line to prove it. **`POST
/report`** only from the Wrong? dialog's *send* button; it carries the chord
symbols and the correction, and the sheet only when the person ticked *Send
this sheet with the report*, off by default — the one way any sheet text
ever leaves a browser. A sent sheet is sealed under a master key in `config/`
before it reaches `data/harmony.db`, kept 90 days, read only by `make paste
ID=n` or the control page on the tailnet. This is ADR-013 as amended; the
About page's Privacy section states it in these terms, in five languages,
with a contact address.

**The control page** (`/_control`, tailnet only — D357) reads a year of
request rows: per browser, first and last seen, days active, returns, page
views, reports, distinct sheets, crashes, place (Cloudflare's country and
city; no lookup service, no address stored — a salted hash only) and browser
family; day by day; and strangers — cookieless requests — by country, client
and path. `?person=` drills into one browser, `?paste=` opens one report
decrypted.

### The one split worth understanding

```
  parser → analysis → facts → phrasebook → prose
                        │
                        └── nothing below here knows any language
                            nothing above here knows any music
```

Everything else follows from it: a second language is a second phrasebook, not
a second copy of the composer; and the analysis can be asserted against without
going through English.

---

## Where it is thin

**Key detection is still the ceiling.** At 88.0%, one song in eight gets a
confident, colour-coded, fully-explained analysis of the wrong key. Everything
downstream depends on it.

**It used to lose to a one-line heuristic, and the fix was to stop arguing
with it.** "The first chord is the key" scored 81.7% held out; the whole
scorer — membership, cadences, mode fingerprints, priors — got 77.5%, and
coordinate descent over every weight topped out at 78.9%. That was never a
tuning problem. The scorer now keeps its answer only above 0.90 confidence and
takes the first chord below it, which is 74.5% -> 84.9% held out. One
exception, from the book corpus: a song opening on a minor chord whose relative
major the scorer has already chosen keeps the scorer's answer, because opening
on the relative minor is a device with a name.

**Modulation precision is about 18%, and it is not a threshold problem.** The
detector flags roughly 1.4 sections per song where the true rate is 0.15 —
10.8% of corpus songs genuinely change key.
Raising the margin only reaches that target by dropping recall on annotated
modulating songs from 94% to 68% — measured, in D314. A section leaning toward
the dominant outscores home without anything having changed, and no margin
separates leaning from arriving. The number is now gated in
`bench/capabilities.ts` so it cannot get worse unnoticed.

**Spanish, Portuguese and Japanese prose is translated, not written.** French
was rewritten against actual French harmony sources — tension/détente, centre
de gravité — and Japanese against 安定 / 緊張 / 解決. Spanish and Portuguese
still carry the English frame, `casa` 15 times each, and are waiting for a
reader who needs them.

**Monitoring is end to end** — on the mini, where the fallback lives; on
Cloudflare there is nothing to keep alive, and `make cf-tail` is the log. The
tunnel wrapper refuses to publish against an
origin that never answers, kills the tunnel if `distonic.app` does not come
back as Distonic (its own `security.txt`, the one response only this origin
gives) once it is up, and then keeps asking every minute — three consecutive
misses and it exits non-zero so launchd restarts the job and the watchdog sees
the transition. A single blip is logged and forgiven. The startup half was
proven by taking the site down; the steady-state loop was proven against a
dummy process and a fake site, seconds instead of minutes.

**The Cloudflare beacon was turned off at the zone on 2026-09-09.** It was
never in our HTML — Cloudflare injected it into `200` responses, and our own
CSP blocked it from running. Verify in a browser rather than with `curl`. See
D323.

---

## Conventions that are load-bearing

- **`data/harmony.db`** and the `com.lifeos.harmony.*` launchd labels keep the
  old name deliberately: the label convention buys monitoring for free, and the
  `localStorage` keys (`harmony.songs.v1`) are in real people's browsers. The
  product is Distonic; the identifiers are archaeology.
- **No song lyrics anywhere in this module.** Fixtures and samples are chord
  progressions and lorem ipsum, and `guardrails.test.ts` fails the build on any
  word outside a placeholder vocabulary. It is not airtight: it reads samples,
  `fixtures/`, and sheets in `src/lib/__tests__/*.test.ts` only where they are
  template literals containing a real newline. A sheet written with `'\n'` in
  single quotes is invisible to it, which is how four lines of real lyrics sat
  in `parser.test.ts` for four phases (D317). Widening it catches a lot of
  invented test filler, so it needs a decision about acceptable vocabulary
  rather than a bigger regex.
- **A pre-commit hook** runs build then tests. It exists because a green test
  run stood in for a working build three times in one session.
- **`bench/capabilities.ts`** gates twelve measures and exits non-zero. A
  benchmark nobody can fail is a benchmark nobody reads.
- **`DECISIONS.md`** carries 357 numbered decisions across 77 phases, each with
  the reasoning. It is the real documentation.

---

## What changed

**Two versions ago** this file described "a reference instrument, not a
lesson… no onboarding, no tooltips explaining basics, information density over
friendliness", built "for one user". Every clause of that was false by the time
anyone read it, and the README still called the product Harmony Visualizer and
claimed 84 tests against an actual 415. Both had been wrong for about a month —
long enough for a document to do damage rather than nothing.

**Since then**, and the reason this section stays: key detection went 76.7% to
88.0% by trusting the first chord where the scorer is unsure; the Japanese app
stopped writing the English word "home"; the song brief stopped being half
English in four languages; the parser stopped losing chords squeezed onto lyric
lines in five of six shapes; and the modulation bar could not be raised, which
is recorded as a failure rather than quietly dropped.

**Stage A (2026-09-15)** opened the door: the invite gate became a code
minted silently per browser, telemetry stopped carrying sheets a day after it
started (the sheets recorded from testers were deleted at cut-over), the About
page gained Privacy and Terms, and the product is free with no tiers — nothing
in the interface mentions a plan. Anything this brief said about paid add-ons
before that date is history; DECISIONS.md D350–D363 has it.

**The same evening** the analysis became shareable — first as text, then as
a link with the song in the fragment (D366), then as a short link to
ciphertext the server cannot read (D367) — the landing page became the
owner's own song, opened from a pinned share (D368), and the whole server
moved to Cloudflare in a day (phase 69, ADR-014, D369–D374): the handler is
one function of a Request, the database is an interface with three
backends, and the Mac mini that had served everything is a nightly-mirrored
fallback. Nothing about what is stored changed; one Privacy sentence says
where it lives.

**The next day (2026-09-16)** an external review of the whole of it came
back with sixteen findings on what runs and five on what is hidden, and
every one was closed as one commit with a test that failed first (R01–R16,
L01–L05; the table is in `docs/handoff/STATUS.md`). What changed in what
this brief claims: cookies carry a nonce and a revocation kills the cookie,
not only the code; rate limits and daily budgets are rows in D1, not
counters in memory; the schema is versioned and a Worker ahead of its
database refuses to guess; the control page verifies Access's JWT rather
than trusting a header; the held-out evaluation set is one function that
the tests and the eval both call; a key override no longer flattens a
modulation; every read of the library is validated and every refused write
is shown. On the hidden side, a cached sync key belongs to one account, a
paid order is received and applied atomically, bulk operations tell sync
once, and one malformed record refuses a whole envelope (D375). What the
review asked for beyond that is `docs/plans/phase-70-review-followups.md`,
proposed and not built. Deployed the same day (D376) — and the smoke check
found that `POST /telemetry` has been blocked at the Cloudflare edge since
the cut-over, by a zone rule only the dashboard can show: the app is whole,
the profile it posts on every analysis has been reaching nobody. Open,
owner-side.

**18 September, the live review (phase 73, D383).** The product's one
line: *Understand the chords in a song — and know what to practise next.*
The privacy wording now says what the client sends, route by route, with
a test that reads the fetch literals from the source. Two small features:
**section loop playback** — the selected section, one bar per chord, at a
tempo, repeat or not — and **transpose and capo** — symbols and shapes
follow, the analysis is relative and does not move, corrections and notes
stay put. The phone gets the key first and the palette behind a toggle;
keys say whether a person or the detector chose them; the cookie is 30
days and slides.

**The same afternoon, the gallery (phase 71, D377)** — the growth mechanism
for a product that is built once and launched once: anyone can publish the
chords of a song to a public page anyone can find, and a link pasted
anywhere unfurls as the coloured map. It cannot hold lyrics: the server
re-parses every entry with the app's own parser and refuses the whole of
it at the first line that is not a section header, a capo line or chord
grammar; the schema has no column a sentence could sit in; the client
builds what it sends from the parsed chords and a guardrail forbids the
word "lyric" in that directory. Idempotent on a fingerprint, permanent,
hidden by the owner on notice. Pages are rendered for crawlers (title,
key, numerals, canonical, Open Graph, JSON-LD), the card is drawn on the
Worker by `workers-og` (801 KiB compressed, measured), robots and a
sitemap say what may be indexed — the front door and the gallery, never a
private share. Built and tested on node and workerd; deployed on the owner's go at 14:52
the same day (D378) — the site is findable from that moment.

The failure was never that these documents went stale. It is that nothing made
anyone notice, so the numbers above are the ones a command prints, and the
claims are the ones a test would fail on.
