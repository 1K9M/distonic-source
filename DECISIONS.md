# Decisions

Every judgement call made while building Distonic, and why.

Recorded under the name Harmony Visualizer up to Phase 47; the product was
renamed in Phase 48 and the early entries keep the old name where they used it,
because rewriting a record of what was decided is not the same as correcting it.
Ordered by the phase that forced the call.

---

## Phase 0 — project shape

### D1. The app lives at `life-os/harmony/`, not at the repo root
The brief said "scaffold the project yourself in the current directory", and
the current directory is the Life OS monorepo root. Dropping a Vite project
there would collide with the existing Python tooling (`pyproject.toml`,
`Makefile`, `README.md`). `harmony/` follows the same self-contained
side-project convention as `cel-scanner/` and `voice-cloning/`: no imports
in or out, its own toolchain, registered in the root `CLAUDE.md`.

### D2. Tailwind v4, configured through the Vite plugin
Tailwind 4 is the current major and needs no `tailwind.config.js` — the theme
lives in CSS via `@theme`. One less file, and the design tokens sit next to the
styles that use them.

### D3. Vitest config lives inside `vite.config.ts`
A separate `vitest.config.ts` would duplicate the plugin list. One file.

---

## Phase 1 — analysis engine

### D4. Power chords vote on roots only — and that is what makes modal detection work
The brief required that 5 chords never be assumed major. Taken seriously, this
turns out to *be* the modal-detection algorithm rather than a caveat on it.

Each mode is scored partly on its **fingerprint** — the move that makes it that
mode — and a fingerprint only scores when the evidence for it actually exists:

| Mode | Fingerprint | Survives root-only evidence? |
|---|---|---|
| Phrygian | a chord rooted a semitone above the tonic (bII) | **yes** |
| Lydian | II major, or a root a tritone up (#IV) | partly |
| Mixolydian | **major** I with bVII | no |
| Dorian | **minor** i with **major** IV | no |
| Ionian | **major** I with major IV/V | no |
| Aeolian | **minor** i with bVI/bVII | no |

So for `E5 F5 G5` — six pitch classes shared by all seven rotations of the C
major collection — Phrygian is the only mode that can earn its fingerprint, and
E is the only root that can claim it. E Phrygian wins on theory, not on a
tiebreak hack. Section-start and section-end weighting does the rest.

### D5. Fingerprints are gated on there being a tonic chord at all
Without the gate, a C-major song containing a C chord would hand B Phrygian a
free bonus for that C. The bonus only applies when the candidate tonic is
actually asserted as a chord somewhere.

### D6. Locrian carries a −3.0 prior
It is a real mode with no stable tonic. It stays in the search space (the brief
asked for 7 modes) but has to overwhelm the evidence to win.

### D7. Candidate tonics use the song's own spelling
The search is over 12 pitch classes, but the *name* returned for each comes
from whichever chord root in the song has that chroma. A sheet full of `C#m`
gets "C# Aeolian", never "Db Aeolian".

### D8. Relationship precedence: secondary dominant → tritone sub → modal interchange (modes) → chromatic mediant → modal interchange (exotic)
Two deliberate splits here.

**Dominants first.** `D7` in C is diatonic to C Lydian, so a naive interchange
check files it as borrowed — true, and useless. Testing the dominant
relationships first keeps `V/V` labelled `V/V`.

**Interchange split in two.** Anything reachable from a parallel *mode*
(bIII, bVI, bVII, iv, bII, II major) is everyday rock borrowing and gets called
interchange. Only after chromatic mediance has had its turn do we fall back to
harmonic minor / melodic minor / harmonic major. Without that split, `E` in C
comes back as "borrowed from C harmonic major" — technically true, and it
tells a player nothing. With it, `E` in C is a chromatic mediant and `Eb` in C
is still bIII interchange, which is how both are actually heard.

### D9. A plain major triad is only a secondary dominant if it resolves
`E` → `Am` in C is `V/vi`. `E` sitting alone is a chromatic mediant. A real
dominant 7th is self-identifying and needs no context; a bare major triad does.
`analyseChord` takes the next chord as optional context and uses it.

### D10. A tritone sub must be seen to resolve
Same principle, harder. `Eb7` in F major sits a semitone above `D` (vi), so a
context-free rule labels it `subV/vi` — when it is obviously the rock `bVII7`.
Tritone subs are *defined* by resolving down a semitone, so we insist on seeing
it, with one exception: a standalone bII7 (target = the tonic) is unambiguous.

### D11. A borrowed dominant on the tonic is interchange, not `V/i`
`E` in A Aeolian is described as coming from A harmonic minor, not as "V of i".
Secondary-dominant detection skips targets equal to the tonic and lets the
interchange rule pick it up, which also gives the player the right scale.

### D12. `nonKeyNotes` means chord tones outside the key — nothing else
The brief's two worked examples disagree with each other on this. `A7` in F is
specified as yielding only `C#`, which is exactly *chord tones outside the key*
(A ✓, C# ✗, E ✓, G ✓). `Eb` in F is specified as yielding `Eb` **and** `Db` —
but a plain Eb triad is Eb-G-Bb and contains no Db. Two foreign notes only
appear once the b7 is added, i.e. on `Eb7`, the form the rock bVII is nearly
always voiced in.

The chord-tones reading is the one that satisfies both the `A7` example and the
field's name, so that is what ships. The test suite asserts **both** cases:
`Eb` → `['Eb']` and `Eb7` → `['Eb', 'Db']`.

### D13. Roman numerals are Ionian-relative, cased by the mode
Numerals measure from the major scale, so E Phrygian reads `i bII bIII` — not
`i ii iii`. That is the rock convention and it is what the brief asked for.

Casing comes from the chord's real quality when we know it. When we don't (a
power chord), it comes from the triad the *mode* puts on that degree — which is
why `E5` in E Phrygian prints `i` and `F5` prints `bII`, without ever claiming
to have heard a third. `qualityCertain: false` rides along so the UI can mark it.

### D14. Slash chords print the bass as a note name: `vi/C`
`vi/5` and `vi/3` are both in circulation and neither is unambiguous at a glance.
The note name always is.

### D15. Sus and quartal chords are `qualityCertain: false` too
The brief only names power chords, but the rule is "no third, no claim". `Csus4`
gets the same treatment and the same marker.

### D16. Chord-scale names are the ones players say
`tonal` calls it `mixolydian b6`; guitarists call it Mixolydian b13. The display
name is the guitarist's, and `src/lib/scales.ts` is the single place that
translates back to notes. `chordScales` stays `string[]` per the brief;
`scaleNotes(name)` gets you the pitches.

### D17. Chord-line detection whitelists tonal's own suffix table
"Bad", "Cage", "Fade" and "Dance" all start with a note letter and would parse
as chords under a loose regex. Requiring the suffix to be a real chord alias
kills them all. Two aliases are dropped from the whitelist by hand: bare `o`
(diminished) and bare `h` (half-diminished), which would otherwise swallow the
words "Do" and "Ah". Nobody writes those bare in a chord sheet.

### D18. `/` is only a bass separator when a note follows it
Otherwise `C6/9` parses as a C6 over a 9. Checked against the suffix table first.

### D19. Test fixtures contain nonsense, never lyrics
The legal constraint bans lyrics from the repo, but the parser's column
alignment can only be tested against a lyric line. Fixtures use pangrams and
lorem ipsum: real word shapes, no song text.

---

## Phase 2 — UI

### D20. Dark instrument panel, not a document
Colour is a data channel in this app, so the chrome gives it room: near-black
background, one grey ramp, monospace for anything numeric or symbolic. Density
over friendliness, per the brief — no tooltips explaining what a secondary
dominant is, no onboarding, no progressive disclosure.

### D21. Three visual channels, all readable before any text
- **Colour** = harmonic function, key-relative, so the tonic is green in every
  song and progressions are comparable across songs. A toggle switches to
  absolute pitch-class hue, mapped around the circle of fifths so adjacent
  hues are adjacent keys.
- **Height** = distance from the tonal centre. Tension rises: the tonic sits on
  the floor, remote chords climb.
- **Fill** = solid for diatonic, transparent with a dashed border and a
  diagonal hatch for chromatic. Different in *kind*, not just in hue, so it
  survives being glanced at.

Cyan is reserved exclusively for "this note is outside the key" and is never a
function colour. It is the only thing on screen that colour.

### D22. The tension axis is absolute, never stretched to fit the song
A progression that never leaves home genuinely sits on the floor, and you can
see that at a glance instead of it being normalised away. Two labelled horizon
rules — "home" and "edge of the key" — keep the empty upper air reading as an
axis rather than as a rendering fault.

### D23. The contour polyline is the actual deliverable
The line through the block centres is what you read first: where the song
leaves home and how far. The blocks are the detail underneath it.

### D24. The fretboard scales to the panel instead of scrolling
A neck you have to pan is a neck you can't read. All 15 frets are always
visible; the SVG scales with the panel width.

### D25. Four visual weights on the neck, ranked by "look here"
Non-key note (cyan, ringed, glowing) → chord tone (filled, function colour) →
chord root (same fill, squared off, so you can find your anchor) → other scale
tone (dim grey). The interesting note is locatable without reading a label.

### D26. Note spelling on the neck follows the chord and scale that asked for it
A player reading "D#" in a flat key has to translate, and translation is
friction. Chord tones set the spelling first, then the scale fills the rest.

### D27. The key map is a circle of fifths because of one fact
The seven notes of any mode occupy seven *contiguous* positions on it. So the
key draws as a single lit arc and every chromatic chord in the song is visibly
outside it — no reading required. Diatonic chords sit inside the ring in their
function colour; chromatic ones sit outside it, hollow and dashed.

### D28. The detail panel is a drawer, not a permanent column
Closed, the ribbon gets the whole window; open, it takes 46vw because the
fretboard needs the room. Escape closes it.

### D29. The empty screen teaches the notation
There are no tooltips by design, so the one place the app explains itself is
before there is anything to read: a miniature annotated ribbon showing every
encoding, using the same colour tokens as the real thing.

### D30. A functioning major V beats one extra chord fitting the scale
Found while looking at the modal-interchange sample, which the first version
called C Mixolydian. Counting notes, Mixolydian genuinely fits better — every
chord but two lands in it. But the song has a major V, and a major V carries
the leading tone, which is precisely what Mixolydian does not have.

So a major triad on the 5th degree now *penalises* any mode whose diatonic
fifth is minor (Dorian, Phrygian, Mixolydian). Aeolian is the standing
exception: a major V in a minor key is harmonic minor, which is ordinary. And
Mixolydian's own fingerprint now requires bVII **without** a major V — bVII plus
a functioning dominant is a major key borrowing bVII, not Mixolydian at all.

A genuine Mixolydian vamp has no major V anywhere, so nothing contradicts it.
Regression-tested both ways.

### D31. Confidence is a calibrated margin, not a ratio
`(top − second) / top` produced 10% for an unmistakable F Ionian, because the
absolute scores are large and the gaps are small. Confidence is now the margin
over the runner-up normalised by `2.5 × sqrt(chord count)`, calibrated against
the sample set: clean functional keys and unmistakable modal riffs saturate at
1.0, and a major key raided for bVII lands near 0.2 — which is exactly when the
override should be nagging.

---

## Phase 3 — finish

### D32. `localStorage` is the whole persistence story, and there are no permalinks
The brief bans shipping lyrics and bans sending pasted content anywhere. A
shareable URL that encodes a sheet is a way for pasted text to leave the
machine — into browser history, into whatever the link is pasted into, into a
server log if it is ever shortened. So there are none, deliberately, even
though they would be the obvious feature to add. Saved sheets live under
`harmony.songs.v1`, preferences under `harmony.prefs.v1`, and nothing else
reads either.

### D33. Storage failures are silent, not fatal
Private browsing and a full quota both throw on `setItem`. The app keeps
working and simply forgets; a corrupt blob loads as an empty list rather than
crashing the page.

### D34. A manual override is saved with the sheet
If you had to correct the detector once, you should not have to correct it
again next time you open the song. Reopening restores the override and the
header says `MANUAL` so you know you are not looking at a fresh detection.

### D35. The ribbon has a left gutter for its axis
The horizon labels ("home", "edge of the key") originally sat under the chord
blocks, which is where the tonic block always is. A 104px gutter costs some
horizontal room and gives the vertical channel a real axis.

### D36. Node 25's `localStorage` global has to be shimmed in tests
Node 25 exposes an experimental `localStorage` that shadows jsdom's and is
inert without `--localstorage-file`. `src/test-setup.ts` installs a real
in-memory `Storage` over the top. This is a test-environment quirk only —
browsers are unaffected, and the app code is unchanged by it.

### D37. Served on the Mac mini by launchd, loopback only
`harmony/sync/run_serve.sh` + `config/launchd/com.lifeos.harmony.plist` follow
the same shape as `com.lifeos.celscan.api`, on port 8420. It binds 127.0.0.1
and must stay that way: pasted sheets are private by design, and there is no
auth layer because there is nothing here to authenticate against. Explicitly
not for Tailscale Funnel.

The plist is written but **not loaded** — installing a launchd agent is a
persistent change to the machine, so it is left as a one-line opt-in.

### D38. What v0 does not do
No audio, per the brief — the visuals carry it alone. No tab or notation input,
no transposition, no print stylesheet. Chord-scale recommendations are
rule-based rather than corpus-derived, which is the right call at this size but
is the first thing that would look thin under sustained use.

### D39. A chordless preamble is not a section
"Capo 2nd fret" or "Tuning: Eb" above the first header was becoming a phantom
unnamed section, shifting every index after it. An *unnamed* lead-in with no
chords in it is now dropped. Named sections are kept even when chordless —
they may be carrying lyric lines.

### D40. `N.C.` survives parsing but not analysis
It is by definition the absence of a chord. Keeping it in the parse means
nothing the user typed is silently lost; dropping it from `flattenChords` keeps
a phantom block off the ribbon and a phantom vote out of key detection.

---

## Phase 4 — after first use

### D41. The ribbon runs vertically
It was horizontal first, on the reasoning that a song is a timeline. In use
that was wrong twice over: a chord sheet already reads top to bottom, so
turning it sideways makes you translate; and a wide window fits maybe nine
chords across but fourteen-plus down.

So the song reads down, one row per chord, and **tension became the horizontal
channel** — home at the left wall, remote chords further right. The contour
polyline now runs down the page as a profile of the song, which is easier to
scan in one pass than a skyline: where it leaves home, how far, and how long it
stays away.

The column is capped and centred rather than stretched. Reading down a
2000px-wide row is worse than reading down an 860px one.

Two knock-on changes. The lyric sits in a fixed column to the right of the lane
so lyrics stay a left-aligned readable block however far the chord itself has
wandered — and where a row has no lyric, a non-diatonic chord shows its
relationship there instead, which is the thing you would have wanted anyway.
And the reading key on the empty screen was rotated to match; a legend that
teaches the wrong axis is worse than none.

### D42. Bind scope: the tailnet, not loopback
Shipped loopback-only on the reasoning that pasted sheets are private. That was
wrong in practice: the mini is a headless box driven over SSH, so `127.0.0.1`
meant unreachable from the machine actually being used. That is not "private",
it is "broken".

`HARMONY_HOST` now mirrors cel-scanner's `CELSCAN_API_HOST` — same shape, safe
value baked into the entry point, one env var to change it. It defaults to the
tailnet address. The tailnet is WireGuard end to end and carries only the
owner's signed-in devices, so plain HTTP across it is not a downgrade in
transit.

Two hard limits, both enforced rather than trusted: the script **refuses**
`0.0.0.0`, and this never goes behind Funnel. Harmony has no auth layer and
should not grow one — cel-scanner needs invite codes and rate limits because it
is public; Harmony is a single-user reference tool with no accounts by design.

Tailscale `serve` on a second HTTPS port was tried first and abandoned: the TLS
handshake on `:8443` never completed on this host, most likely because 443 is
already held by the Funnel serving cel-scanner. The serve config was reverted
and verified byte-identical to the snapshot taken before the attempt, with
cel-scanner's public `/health` still answering 200.

### D43. The phone layout is a real layout, not a shrunk desktop one
Asked whether it opened on a phone, checked at a 393px viewport rather than
guessing, and found 622px of content crammed into 393 with the panels
overlapping. Three fixes, each a different kind:

**Structural.** The detail panel is a side drawer above 768px and a full-screen
sheet below it. 46vw of a 393px screen is 180px, and a fretboard does not fit
in 180px at any density.

**Reflow.** The header was the thing forcing the 622px minimum, so it wraps.
The lyric column yields to the lane rather than the other way round, and takes
nothing at all on a phone. The samples list moves under the textarea.

**A reversal.** D24 said the fretboard scales to the panel rather than
scrolling, because a neck you have to pan is a neck you can't read. That still
holds down to a floor: fitting 15 frets across 393px means 26px each, which is
not readable at all. Below a 560px minimum it stops scaling and starts
scrolling. Panning beats illegible.

Also: the close control is labelled ESC on a desktop and ✕ on a phone, with a
bigger tap target, because there is no Escape key on a phone.

### D44. Reading-key geometry is asserted, not eyeballed
Its six demo blocks ran 22px past the bottom of the viewBox and sat on the axis
label — invisible at desktop width, obvious once the SVG scaled down on a
phone. The height now has the arithmetic behind it written down, and the fix
was checked by computing the last block's bottom edge against the axis line
rather than by looking at it.

---

## Phase 5 — detection rework

### D45. Duration comes from column spacing
Chord sheets encode duration in whitespace: a chord with eight blank columns
after it holds twice as long as one with four. The parser already computed
those offsets and then threw them away, so key detection was weighing a
passing chord and a four-bar tonic equally. `durationHint` normalises each span
against the song's **median** (not mean — one absurdly wide trailing gap should
not shrink everything else) and clamps to 0.4–2.5, because this is an
approximation and a bad guess should nudge the scoring, not dominate it.

### D46. Cadences, with three gates
Set membership says which notes a song uses; cadences say where it comes to
rest, which is a stronger claim. `Am Dm G C` is a textbook ii–V–I and the
set-based scorer rated it **0.17** confident, with A Aeolian a hair behind,
because it never looked at the motion.

Naive cadence scoring immediately broke three passing tests, and each break
taught a gate worth keeping:

1. **It has to land on a phrase end.** Elsewhere it is just chord motion.
2. **It cannot be a vamp.** `Am D Am D` runs 3 one way and 2 back; reading that
   final `Am→D` as V→I turned a Dorian vamp into D Mixolydian. A resolution is
   substantially one-directional, so the forward motion has to more than double
   the reverse.
3. **The weak cadences need the approach chord's quality confirmed.** `F5→G5`
   looks like bVII→I and flipped `E5 F5 G5` to G Mixolydian — but F5 has no
   third and we do not assume one. Only V→I is strong enough to count on root
   motion alone; plagal, bVII and Phrygian cadences need to have been heard.

That third gate is the same discipline as D4, arriving somewhere new.

### D47. Per-section keys, detected in two passes
One key for a whole song is a compromise that can be wrong everywhere. A
verse-in-C / bridge-in-Eb / chorus-in-C sheet scored **C Mixolydian at 0.16** —
the bridge's Eb and Bb drag the global scale flat-ward until Mixolydian
outscores Ionian, and the answer is then wrong for all three sections.

The first attempt primed each section with the whole-song winner, which failed
for an instructive reason: **that winner is the artifact the modulation
created**, so priming with it made every section fight it. C Ionian verses came
back at 0.01 confidence against a C Mixolydian prior that only existed because
of the bridge.

So it runs twice. Pass one scores every section on its own evidence with no
prior. The **home key** is then whichever centre covers the most chords — the
key the song is actually mostly in. Pass two re-scores each section with home
as the prior, so a short bridge has to beat the song's real key before
declaring its own. Sections under four chords do not get a vote and inherit
home outright.

Modulation is measured against home, never against the whole-song score. And
home is what the header displays, with its own confidence: on a modulating song
the lump score is a low-confidence compromise while the home key is certain,
and showing the lump's number made a correct answer look shaky.

### D48. A manual override sets the home key, it does not pin every section
Overriding restricts the search to the chosen root and lets the sections
re-derive against it, rather than forcing every chord into one centre.
Correcting the detector should not also throw away its reading of a modulation.

---

## Phase 6 — the teacher layer

### D49. The complexity gradient changes what earns a mention, not the word count
The obvious reading of "a slider for complexity" is that moving right adds
words. That is wrong for this reader. A fluent player does not want a longer
paragraph about a plain tonic chord — they want *nothing* about it, and the
space spent on the one chord that is actually doing something.

So the gradient inverts for ordinary material:

| | Plain `I` chord | `V/vi` |
|---|---|---|
| **Plain** | "Home. The song keeps coming back here." | what it feels like, which note is odd |
| **Naming** | tonic defined, numeral explained | secondary dominant defined |
| **Fluent** | `I · tonic`, chord-scales | the move, the resolution |
| **Advanced** | `I` and nothing else | voice leading, subV, altered options |

Tested as an assertion, not a hope: a diatonic chord's Advanced explanation is
shorter than its Plain one, and a secondary dominant's is longer.

### D50. Plain level names notes, never scales
It was ending with "try A Mixolydian b13", which is precisely the jargon that
level exists to avoid — caught by a test asserting no theory vocabulary appears
at level 1. It now lists the notes instead, which is more directly usable
anyway: the fretboard immediately above is already lighting them up.

### D51. Degree names describe chords, not roots
At Naming, `A7` in F major came back as "the **mediant**", with "that is what
the numeral V/vi means: the scale degree it sits on". A's root really is F's
third degree, so the first half was true — but V/vi does not mean "third scale
degree", so the sentence taught something false. Degree naming is now gated on
the chord actually being diatonic; a non-diatonic chord gets its relationship
in the headline and an explicit note that its numeral is not a scale degree.

The general lesson: an explanation layer can be confidently wrong in ways the
analysis underneath is not, because it joins two true facts into a false
sentence. Worth testing the prose, not just the data.

### D52. Defaults to Fluent
The brief's reader already has the vocabulary. The lower levels are there for
unpacking a concept on demand, not as a starting point.

---

## Phase 7 — why it was unreachable

### D53. The macOS firewall does not let `node` accept inbound, so the app stays on loopback
D42 bound the server to the tailnet address, reasoning that loopback-only meant
unreachable. It served nothing. The diagnosis took a control test rather than a
guess:

| | result |
|---|---|
| `nc` to the tailnet IP on 8420 | connects |
| `curl` to the tailnet IP on 8420 | request sent, no reply, timeout |
| `curl` to `127.0.0.1:8420` | 200 |
| `curl` to the **LAN** IP on 8420 | also hangs |

The LAN row is what settles it: this is not a Tailscale problem. The macOS
application firewall is enabled with stealth mode, and `node` is not in its
allow list, so an inbound connection to a node process completes its handshake
in the kernel and is then dropped in silence.

**cel-scanner never hit this**, and now the reason is clear: `cloudflared`
dials *out*. It never asks to accept an inbound connection, so the firewall
never has an opinion about it. What looked like a stylistic preference for
tunnels turns out to be the only thing that works on this machine.

So Harmony binds loopback and `tailscale serve` handles ingress: the connection
terminates in `tailscaled`, which is permitted inbound — SSH over the tailnet
and the cel-scanner Funnel both prove it — and which then reaches the app over
loopback, where node is unrestricted. Same architecture, different daemon.

Adding `node` to the firewall allow list would also work, but that is a change
to the machine's security settings and belongs to its owner, not to me.

### D54. The earlier `tailscale serve` attempt was abandoned on a test that could not pass
D42 recorded that serve on `:8443` was tried and dropped because the TLS
handshake never completed. That conclusion was unsound: **this host cannot
connect to any of its own non-loopback addresses**, tailnet or LAN, so the test
was measuring the firewall, not the proxy. The approach was fine; the
verification was not.

The lesson is narrow and worth keeping: a negative result from a test the
environment cannot pass is not evidence. `serve_link.sh` now says so in its own
header, verifies only what it actually can (origin alive, Host header accepted,
Funnel still off) and hands the last step to a device that can really test it.

### D55. Loopback also removes a boot race
`--host <tailnet-ip>` fails outright if launchd starts the job before
Tailscale has brought up `utun0`, which after a reboot is a coin toss. Binding
loopback has no such dependency.

### D56. The proxy's Host header is checked before the link is printed
Vite answers 403 to an unrecognised `Host`, which through a proxy looks like a
blank page and reads as a build failure. `make link` sends the exact header
`tailscaled` will send and refuses to print a URL unless it comes back 200.

---

## Phase 8 — learning from cel-scanner's tunnel

### D57. Adopt the Cloudflare quick tunnel, for the reason D53 uncovered
cel-scanner's tunnel is not a stylistic choice, it is the shape that works on
this machine, and D53 explains why: `cloudflared` **dials out**, so the
application firewall never has an opinion about it.

It also has a property no inbound setup here can have — **it is verifiable**.
This host cannot reach any of its own non-loopback addresses, so `tailscale
serve` could only ever be confirmed by asking someone else to try it. A tunnel
is checked by going out to the internet and back through Cloudflare, which is
exactly the path a phone takes. That is how this one was confirmed before being
handed over: HTML 200, JS bundle 200, and the app booted at a 393px viewport
over the public internet with no console errors.

Five techniques copied wholesale, each of which is a scar in the original:

1. **Defer to launchd when the job is managed.** Two cloudflared instances mean
   two hostnames and a coin-flip as to which one the link you sent points at.
2. **Source of truth is the process plus its log, never an HTTP probe.** A
   fresh hostname does not resolve locally for a while, so probing it here
   reports a healthy tunnel as dead — and then you restart, mint another
   hostname, and do it again forever.
3. **Verify through a public resolver.** "Does the phone load it" is the
   question, not "does it resolve here yet".
4. **Retry the origin check.** One tight probe was enough to report a healthy
   server as down.
5. **Wait for the origin before starting the tunnel.** A tunnel to a dead
   origin serves 502s, which read as "the app is broken".

### D58. One inherited bug, fixed here
cel-scanner's script resolves the hostname **once, outside** the retry loop, and
only enters the loop if that first `dig` succeeds. A fresh quick tunnel commonly
takes 10–20 seconds to appear even at 1.1.1.1, so a tunnel that is merely young
gets reported "unverified" permanently — which is exactly what happened on the
first run here. Harmony's version does the `dig` **inside** the loop. The same
fix would apply to `cel-scanner/sync/tunnel_link.sh`, which is not mine to
change unasked.

### D59. Public is acceptable here, and would not be for cel-scanner
This reverses D37 and D42, which said tailnet-only, never public. The reasoning
that made that right for cel-scanner does not transfer: that one fronts an
expensive API and a proprietary dataset, so it earns its public URL with invite
codes and daily caps. Harmony serves **static files** — no API, no database, no
writes, and pasted chord sheets never reach the server, because all analysis
runs in the visitor's browser and `localStorage` is the entire persistence
story. A stranger who found the URL can look at a chord diagram.

So `make share` is public and `make link` remains tailnet-only, both documented,
neither loaded into launchd without being asked.

### D60. `.trycloudflare.com` has to be in `allowedHosts`
Quick-tunnel hostnames rotate on every restart, so they cannot be listed
individually — vite's leading-dot subdomain wildcard covers them. Without it
vite answers 403 to the proxy and the tunnel serves a blank page that reads as
a build failure. `tunnel_link.sh` sends the exact `Host` header the tunnel will
send and refuses to print a link unless it comes back 200.

---

## Phase 9 — supervision

### D61. Both halves have to be supervised, not just the tunnel
The tunnel job was loaded before the origin job was, which is the worst of the
two possible orders: after a reboot the tunnel comes up, finds nothing on 8420,
and serves 502s. A live URL that returns errors reads as "the app is broken"
far more than a dead URL does.

Both are now loaded, and `run_tunnel.sh` already waits up to two minutes for the
origin before starting, so the boot race resolves itself in either order.

Verified by killing the origin rather than by reading the plist: launchd
restarted it in about three seconds and the end-to-end fetch through Cloudflare
returned 200 again.

### D62. Let launchd own the processes
Running a server or a tunnel by hand while a launchd job manages one gives two
processes — and for tunnels, two hostnames and a coin-flip as to which one the
link you sent points at. That happened here with cloudflared and was exactly
the failure cel-scanner's script header warns about. `make serve` / `make share`
are for foreground debugging; the loaded jobs are the real thing.

### D63. Harmony stops writing `tailscale serve` itself
While this was being built, another session landed `core.net.expose` and
`config/tailscale/services.toml`, for exactly the reason this project kept
running into: `tailscale serve` is **global machine state**, three services now
share it (celscan :443, harmony :8443, superdata :10000), and any project that
shells out to it can silently overwrite another's mapping — the victim finding
out when their URL starts serving someone else's app.

`sync/serve_link.sh` had been doing precisely that. It now declares nothing
itself: harmony's mapping lives in `services.toml`, and the script's job is
reduced to checking the origin is up, checking the Host header will be accepted,
and asking `core.net.expose apply` to reconcile the machine with the file.

This is a deliberate exception to the module's "no imports from other life-os
modules" rule, and a narrow one: it shells out to a CLI rather than importing
Python, and the alternative is racing another project for global state. The
`core/` adoption bar in the root CLAUDE.md — 2+ bots need it, interface stable —
is met.

`--off` now refuses rather than tearing the mapping down, because removing it
here would put the machine out of sync with the declaration. The file is the
place to change it.

---

## Phase 10 — pivots

### D64. The pivot is the latest chord before the seam that belongs to both keys
A modulation is easier to see when you can point at the bar it turns on. The
hinge is searched for **backwards from the section boundary**, not forwards,
because that is how it is heard: the chord arrives in the old key and is only
reinterpreted once the new one establishes itself. Four chords back, two
forward as a fallback.

### D65. "No pivot" is a finding, not a failure
The first test asserted that C major → Eb major pivots on a shared chord. It
does not, and the code was right to say so: the two keys share only C, D, F and
G, and no triad can be built from those alone. A minor-third lift genuinely has
no common chord — which is precisely why it lands as abruptly as it does.

So a modulation with nothing shared is labelled `direct` rather than left
unmarked. An absent pivot looks like a bug; a stated one is information. The
demo sample now carries both: a bridge up a fifth that turns on a pivot, and a
last chorus up a minor third that simply arrives.

### D66. The badge sits outside the block's clipping container
It was first rendered inside the chord block's `overflow-hidden` wrapper and
was sheared in half — visible only as a sliver in a screenshot. Anything that
overhangs a block has to be a sibling of that wrapper, not a child.

---

## Phase 12 — clearer control, and a keyboard

### D72. "Assume I know: ___" instead of "Explain like"
The old control read `EXPLAIN LIKE` over `Plain / Naming / Fluent / Advanced`.
Three problems: the phrase was an incomplete sentence, "Naming" is opaque as a
label, and — worst — "Advanced" implies *more* text, which is the opposite of
what the level does.

Framing it as what the reader already knows fixes all three at once:

> **Assume I know:** Nothing · The basics · The vocabulary · All of it

Now the inversion explains itself. If you assume I know all of it, obviously you
stop telling me the obvious things. The behaviour did not change; only the
label, which was doing the opposite of its job.

### D73. A keyboard next to the neck
The fretboard answers "where do I put my fingers". It is a poor instrument for
"what is in this chord", because every pitch appears in four places and the
intervals are invisible. A keyboard collapses that: two octaves, the same four
visual weights as the neck so the two read as one system, and the key itself
shown when nothing is selected.

One octave on a phone, two where there is room — 177px against 352px, which is
the difference between fitting on a 393px screen and not.

### D74. `USER` is not a safe Makefile variable name
`make set-password PASS=... USER=<name>` silently used the login name instead of
the default, because make inherits the environment and `$(USER)` was already
set. Renamed to `AUTHUSER`. The symptom was a password change that appeared to
work and then rejected the credentials it had just printed.

### D75. `$EDITOR` does not exist over non-interactive ssh
The documented way to change the password was
`ssh host 'cd ... && $EDITOR .env'`, which fails with `command not found: .env`
because a non-interactive shell has no `$EDITOR`. Anything meant to be run over
plain ssh has to be a real target: `make set-password PASS='...'` writes the
file, fixes the permissions and restarts the server in one non-interactive step.

---

## Phase 13 — the keyboard as the axis

### D76. The horizontal axis is pitch, not tension
Replaces D22. The axis at the top of the ribbon is a real keyboard, and every
chord sits over its root's key.

The point is comparison between chords rather than between a chord and the key:
root movement becomes a **shape**. A fourth, a step and a tritone look different
without your having to decode two chord names and subtract them. Tension is not
lost — it was always also carried by colour and by the hatched outline on
anything chromatic, which is the channel that survives being glanced at.

Positions come from the key geometry, not from arithmetic: semitones are not
evenly spaced on a keyboard, C# sits on the boundary between C and D rather
than a twelfth of the way along, and interpolating would put every accidental
slightly off its own key.

### D77. The lane snaps to a whole number of white keys
It is a keyboard now, so a lane three pixels wider than seven keys puts every
chord three pixels off its note. The measured width is floored to a multiple of
the white-key width before anything is positioned against it.

### D78. The footer keyboard was removed as redundant
It was added one step earlier as a reference beside the key map. The axis
keyboard does that job better — it is bigger, it is the thing the chords are
aligned to, and it lights up on selection — so keeping both would have been two
controls answering the same question differently.

### D79. The level control is a plain competence ladder
`Assume I know: Nothing / The basics / The vocabulary / All of it` explained the
inversion for free — if you assume I know all of it, obviously you stop telling
me the obvious things. It was replaced with `Music theory level: Beginner /
Intermediate / Advanced / Expert` because that is the ladder people expect from
a control shaped like this, and recognising it instantly beats deducing it.

The cost is that the label no longer carries the inversion, so the blurbs do,
and the Expert one says it outright: *"Ordinary chords say almost nothing; the
interesting ones say a lot."* Behaviour is unchanged — only the naming, twice
now.

---

## Phase 14 — R2: exposing the margin

### D80. The score is recorded as parts that sum to the whole
Every candidate now carries a `SignalBreakdown` — prior, membership, quality,
tonic evidence, cadence, fingerprint, contradiction, section prior — and a test
asserts the parts sum to the score exactly, for every candidate of every song
in the test corpus. Arithmetic that cannot be audited gets trusted or distrusted
as a whole; arithmetic that can be audited gets argued with.

It immediately paid: on the interchange sample, C Mixolydian scores *higher*
than C Ionian on both notes-that-fit (+43.6 vs +40.9) and chord-qualities
matching (+19.6 vs +18.7), and loses by 1.7 points purely on the fingerprint and
the major-V contradiction. That is D30 made visible rather than asserted.

### D81. A gate that never opened is not a gate that failed
`GateState` distinguishes `passed`, `failed` and `not-applicable`. The last
means no chord was rooted on that tonic, so the fingerprint was never reachable
— a different statement from "tested and missed", and the difference matters
when you are trying to work out why a candidate scored what it did.

### D82. Both detection passes are kept, not just the answer
Detection runs twice — unprimed to establish the home key, then primed against
it — and `firstPass` records what each section said before home was known.
**538 of the 890 corpus songs** contain at least one section where the two
disagree, and the commonest shape by far is a section built on vi reading as the
relative minor alone and settling on the home major once primed. That is worth
seeing and was previously discarded.

### D83. Proven behaviour-neutral against 890 songs, not 12
R2's requirement was a byte-identical ranking. The twelve hand-written sheets
would have been weak evidence; the corpus harness gives 65.3% / 18.7% / 97.6%
before and after, unchanged to the decimal. That is what the corpus from R4 is
for beyond tuning — it is a regression suite for any change claiming to be
presentational.

---

## Phase 15 — R3: rendering genuine ambiguity

### D84. Ambiguity is a sliding window, not a section
Scored per section first, and it could not work: in a clean modulation every
section is confident on its own — the bridge in G is plainly G — and the
ambiguity lives at the **boundary**. A pivot region is in two keys precisely
because it straddles the seam, so the window has to be able to straddle one
too. Eight chords, stepping two, with overlapping flagged windows merged when
they agree on which two keys are in play.

### D85. The threshold was chosen on a criterion fixed before looking
The corpus does not label ambiguity, so there is no accuracy to optimise. The
criterion, declared in advance, was **discrimination**: how much more often does
a threshold flag sections in songs that genuinely modulate than in songs that
never do?

```
 gap     modulating / plain    lift
0.010     10.3%  /   5.0%     2.07x
0.020     22.2%  /  10.5%     2.12x   <- peak, ships
0.050     36.6%  /  20.5%     1.78x
0.120     70.1%  /  52.6%     1.33x
0.200     95.4%  /  94.0%     1.02x   <- pure noise
```

0.010 has a lower false-flag rate and near-identical lift, and picking it after
seeing that would have been exactly the post-hoc taste the work order warned
against. The peak ships.

### D86. Most of the window must belong to both keys
A gap alone cannot tell "the music is in two keys" from "the scorer is
confused", and they are opposite situations. A 12-bar blues qualified on gap:
dominant sevenths on I, IV and V fit no single diatonic mode, so every candidate
scores badly and two end up near-tied. Requiring 60% of the window's distinct
chords to be diatonic to **both** candidates encodes the musical claim directly
and removed the blues false positive.

### D87. Relative-key ambiguity is not caught, and that is measured
C Ionian against A Aeolian over a C-verse / Am-interlude seam sits at ~8.7% —
four times the threshold. Not a tuning oversight: relative keys share *every*
note, so the gap between them can only come from emphasis, which is weak
evidence. The empirical anchor was discrimination against annotated modulation,
and relative ambiguity is a different phenomenon — most songs containing it
never change key, so the proxy is blind to it.

Catching it needs its own condition: both tonics actually asserted, and a looser
gap. The corpus cannot justify that threshold, so it is not built. A test
asserts the limitation so it is visible and breaks loudly if it changes.

### D88. One of the three hand-labelled pivot cases was mislabelled by me
The third was "C to Am, relative", written with an E major in the interlude —
a leading tone into A, which makes the passage *decisively* A minor and not
ambiguous at all. Replaced with a genuine third modulation (G to D). The
mislabelled case became the limitation test above.

---

## Phase 16 — R1: audio

### D89. A voicing had to exist before it could be sounded
The requirement was that what sounds is the shape the panel is showing, not a
generic root-position stack. But the fretboard showed *every* position of every
chord tone — which answers "where could I put my fingers", not "what does this
chord sound like". So `voicing.ts` came first: enumerate playable shapes within
a four-fret span, rank by root-in-bass, strings used, span and position, and
show the chosen one ringed on the neck with × over muted strings.

Sounding a chord was the easy half. Deciding what a chord *is* on a guitar was
the requirement.

### D90. Karplus-Strong, rendered in plain JS
A noise burst through a delay line one period long, lowpassed each pass. Three
lines of arithmetic, sounds plucked, and needs no sampled assets — which the
requirement ruled out and which would have meant binary files in the repo.

Rendered into a `Float32Array` and handed to Web Audio as a finished
`AudioBuffer`: no AudioWorklet, no deprecated ScriptProcessor, and the
synthesis is testable without a browser. The noise burst is deterministic, so
the same chord sounds identical twice and the test can assert it.

### D91. No AudioContext exists until you ask for one
Audio is opt-in per session and deliberately **not** persisted — a tool that
makes noise the moment you open it is a tool you stop opening. `AudioEngine`
constructs nothing until `enable()`.

Asserted twice: a unit test that a muted engine creates no context, and a
browser test that counts `AudioContext` constructions through a patched
constructor — **0 before opt-in, 1 after pressing play**.

### D92. "Open" is not "the lowest fretted note is zero"
An open E is `0,2,2,1,0,0` and its lowest *fretted* note is 1, so the first
labelling called it "1st position". It means: uses open strings, and sits in
first position. Caught by the test asserting an open E shape exists — which is
also the shape that supplies the doubled third the requirement asked for.

---

## Phase 17 — R5: ranking what is worth looking at

### D93. Rarity is measured, and conditioned on the mode
R5 allowed a rule-based proxy "before R4 exists". R4 exists, so `rarity.ts` is
generated from the corpus: every chord of all 890 songs, analysed against that
song's own detected key, tallied by degree, scored `-log2(frequency)`.

The first version tallied globally and rated **every plain minor song as full of
interesting moments**, because `iv` and `v` are rare across a mostly-major
corpus. They are the diatonic norm in a minor key. Conditioning on the mode
fixes it, and the numbers make the point:

```
ionian    I 49.8%   V 20.6%   IV 13.6%   bVII  0.9%
aeolian   i 50.3%   bVII 12.3%   bVI 10.1%   iv 7.6%
```

`bVII` is exotic in major and ordinary in minor. A single global frequency
cannot express that. R5's own wording — "rarity of the chord's function *given
the detected key*" — said so, and the first implementation ignored the clause.

### D94. An empty rail is the correct answer for a plain song
A fixed count would pad a I–IV–V–I loop with its three least-boring chords,
which is worse than saying nothing. There is a score floor, the count scales
with song length, and the empty state says outright that the song stays inside
its key. Tested on two plain loops, one of them twelve lines long.

### D95. Numerals are spoken, not spelled, inside sentences
`bVII` is the right notation and the wrong thing to read. On the ribbon and in
the detail header the numeral stays — it is what this tool exists to teach — but
anywhere a sentence is being written it becomes "flat seven", `V/vi` becomes
"five of six minor", and `subV/I` becomes "sub-five of one". That is how a
guitarist says them out loud.

---

## Phase 18 — songs are kept, not saved

### D96. Analysing keeps the sheet; you never have to remember
A song was only persisted if you pressed Save, and the list was capped at 100.
Anything pasted and not explicitly saved was gone the moment the next sheet
went in — which is a bad default for a tool you use with a guitar in your lap,
and it had already cost real songs by the time it was noticed.

Every analysed sheet is now kept automatically. The cap is 5,000 and exists
only so a runaway loop cannot fill the quota, not as a retention policy.

### D97. Identity is the sheet's content, not an id
Re-analysing the same song updates its entry rather than adding a second copy,
matched on a whitespace- and case-insensitive fingerprint so a reformatted
paste is the same song.

This also fixed a bug that only appeared once auto-keeping existed: pressing
Save minted a **fresh id**, so every explicit save produced a duplicate of a
song the analyse step had already kept — one marked auto, one marked saved.
`explicitSave` now matches on content too.

### D98. An explicit save is never demoted
Pressing Save marks a song deliberately yours and a later auto-touch leaves
that alone, along with any name you gave it. The library shows a ★ for those,
and the empty screen lists your songs newest first, labelled as kept from past
pastes rather than presented as if the app shipped with them.

### D99. Untitled sheets are named by their chords
The first line of a chord sheet is usually a section header, so naming from it
made every auto-kept song "Verse". A ChordPro `{title:}` wins; failing that,
the opening chords — "Am F C G" is at least distinguishing.

### D100. The library became searchable because it now grows
Bookmarks do not need search; an archive does. A search box appears once there
are eight or more songs and matches titles and chords alike.

---

## Phase 19 — naming songs, and correcting keys

### D101. A song is named from its chord shape, transposition-invariantly
~1,100 songs from RS200 (CC-BY-4.0, attribution shown) and Billboard (CC0),
compiled into the bundle at build time because the app cannot fetch. Each
progression is stored as intervals between roots rather than chords, so the same
song in a different key still matches — nothing absolute is kept.

**It will usually find nothing, and that is the expected outcome.** 1,100 songs
is a rounding error against everything anyone might paste. A miss means the
sheet is saved untitled, which is the honest answer.

### D102. Count distinct shapes, not repeats of one
The first version confidently named a song for a plain `I-V-vi-IV`. A four-chord
loop played twelve times produces the *same* n-gram twelve times, and counting
those as twelve pieces of evidence let one coincidence outvote everything. It is
one piece of evidence repeated. Distinct shapes only, and at least four of them.

Naming a song wrongly is worse than saying nothing, so the threshold is set to
fail closed.

### D103. Analysing keeps one copy; saving again makes a version
Explicit Save used to mint a fresh id, which — once analysing already kept the
sheet — produced two entries for one song every time. Now the first Save
*promotes* the copy analysing kept, and a second Save is read as deliberate and
makes a genuine new version. Versions group under one `songKey`, taken from the
identified title where there is one and the sheet's fingerprint otherwise.

### D104. The key is a chip you can click, per section
It was grey 11px text beside the section name — the single most important fact
on the page, rendered as an afterthought. It is now a bordered chip in the
section header, amber when the section modulates, green and marked "set by you"
when overridden.

Clicking it sets **that section's** key without touching the rest of the song.
That matters because of what the benchmark found: detection picks the wrong
rotation of the right scale for about 22% of songs, and the player almost always
knows which chord is home. Correcting one section should not require overriding
the whole piece, and the picker says so in as many words.

---

## Phase 20 — two orientations, and three things that were plainly wrong

### D106. The panel animated its own width, which is why it crawled
The detail drawer transitioned `width` from 0, so every frame re-laid-out the
entire ribbon — hundreds of absolutely positioned blocks re-measured sixty times
a second. Removing the transition took it from visibly slow to **60ms**. A panel
that answers a click should feel immediate, and no animation is faster than a
cheap one.

### D107. Auto-saved songs were kept and then never shown
Analysing kept the sheet — that part worked — but the list of your songs lived
only on the empty screen, which you never see again once a song is up. Pasting,
analysing and going back showed the samples and no sign of the song you had just
loaded. It is now in the paste panel, above the samples, which is where you look
for it.

### D108. Lyrics were truncated by a column that never got the room
The lane took 300px before the lyric column saw anything, and each fragment was
a single clipped line. The lane now takes its minimum and the lyric column gets
the rest up to 420px, and fragments wrap to two lines on word boundaries.
Clipping a lyric mid-word is the one thing that column must not do.

### D109. Two orientations, because it depends on the song
Vertical: song runs down, pitch across, keyboard along the top. Horizontal: song
runs across, pitch up the side, keyboard standing on its end with low notes at
the bottom.

Neither is better in general. A long song with lyrics wants the vertical view,
because lines of words want to run down a page. A riff wants the horizontal one,
because the root movement becomes a contour you take in at a glance. The choice
persists.

### D110. Components are rendered, not called
The first version selected the orientation with
`(condition ? RibbonHorizontal : Ribbon)({...props})`. Calling a component
directly detaches it from React's hook bookkeeping, so the ribbon's
`ResizeObserver` state silently stopped working and three tests failed. JSX.

### D111. A voicing is named by its fret pattern
`open`, `2nd pos · A` and the like collapsed: six voicings of Am all sit in
second position with A in the bass, so every button read the same thing. The
label is now the pattern itself — `x02210` — which is how a guitarist writes a
shape, is unambiguous by construction, and is asserted unique in the tests.

---

## Phase 21 — R7: the annotation layer

### D112. A note remembers its neighbours, not its position
"Chord number 47" is worthless the moment a verse is inserted at the top. A
note instead stores the chord's own symbol, the section it sat in, and the
three chords either side, and that anchor is **re-resolved against the sheet on
every parse** — the same trick a code-review comment uses to survive a diff.

Resolution is scored: the symbol must match exactly (2 points if the section
name also matches, 1 per matching neighbour), and the old position only breaks
ties. A note written on a borrowed `Fm` will never silently land on an
unrelated `F` — if no `Fm` remains, the note is marked **orphaned and kept**,
because the notes are the only thing in this app the user authored and
everything else can be re-pasted.

### D113. There are no bar notes, because there are no bars
The requirement says "any chord, bar, or section". Chords and sections exist in
the parse; bars do not. Chord sheets carry no bar structure the parser can
trust, and deriving bars from column spacing would anchor notes to a guess.
Notes attach to chords and to sections, and nothing pretends otherwise.

### D114. Editing a sheet was making a new song, which orphaned every note
The anchor logic worked and the notes still vanished, because notes are keyed
by song and **song identity was the sheet's exact text**. Fixing one typo made
a different song, so there was nothing for the anchors to resolve against.

Identity is now the chord *shape*: Jaccard over chord bigrams, with a stored
per-song signature so nothing is re-parsed on save. Two sheets that share half
their chord movement are the same song. This fixed the library too — editing a
sheet now makes a version rather than a duplicate.

The threshold is **0.5**, moved down from 0.6 after a test: correcting a single
chord in a short eight-chord sheet destroys two of seven bigrams and lands at
0.56. Short sheets are exactly where a single edit is expensive.

It merges two songs that are literally the same four chords. That is the
deliberate direction to err — merging shows a note on a neighbouring sheet,
which you can see; the opposite error deletes a note when you fix a typo, which
you cannot.

### D115. An edit re-anchors; that needs an id
`putNote` originally matched by anchor. After the sheet moved, an edit would
match against the *old* anchor, miss, and leave two notes on one chord. Passing
the note's id lets an edit refresh the anchor to where the chord sits now, so
a note re-anchors itself every time it is touched.

### D116. The backup story is a file, stated plainly
There is no server behind any of this, by design — nothing pasted ever leaves
the browser. So the only thing between a cleared browser and every note is a
file the user can take away. `export` writes plain Markdown: greppable,
diffable, and readable if this tool never runs again.

### D117. The lyrics guardrail could not tell code from text
`${SHEET}` inside a test fixture scanned as the word "sheet" and failed the
no-lyrics check. Template interpolations are JavaScript and are now stripped
before scanning — stripped to nothing rather than a space, so fusing two real
words into one unknown token errs towards flagging.

---

## Phase 22 — going back and looking, because "none of it works"

Three fixes were reported as landed and none of them held up under a browser.
The lesson is in D118: a green test suite said nothing about any of them,
because none of the three failures were visible to jsdom.

### D118. The lyrics were never truncated by CSS — the parser cut them
The previous fix widened the lyric column and wrapped it to two lines, which
addressed a problem that did not exist. `Lorem ipsum dol` / `or sit amet con`
is not a clipped line, it is `slice(chord.charIndex, next.charIndex)`: chord
columns land on syllables, routinely inside a word, and the fragment was cut at
that column.

No amount of CSS fixes a string that is already wrong. Boundaries now move back
to the start of the word a chord lands inside, which is also how a singer reads
it — the chord changes on that syllable, so the whole word belongs to it.

### D119. The lane and the lyric column both get a share, not a priority
Serving the lane a fixed 224px first starved the lyrics on a wide screen. The
"fix" for that served the lyric column its cap first, which shrank the keyboard
to a 261px stub the moment the detail panel opened. The lane now takes 55% of
the pane within its own bounds and the lyric column takes what is left.

### D120. `min-w-0`, or a flex child never shrinks
In the horizontal view the chord blocks painted straight over the detail panel
and off the side of the screen. A flex item's automatic minimum size is its
content, so opening the panel narrowed nothing: the ribbon kept its full width
and simply overflowed. Three `min-w-0`s — the row, the ribbon, its scroller.

### D121. A phone gets the vertical view whatever the preference says
Horizontal spends 116px of a 390px screen on the pitch axis and then fits two
chords. That is not a second way of reading a song. The toggle is hidden below
the narrow breakpoint and the stored preference is left alone, so it returns on
a wider screen.

### D122. Nobody writes `dbaadd`
Fret patterns above the ninth were being encoded as letters. The pattern is
written the way a guitarist writes it: digits run together while they are
single digits, spaced out once any fret reaches 10 — `133111`, then
`13 11 10 10 13 13`.

### D123. Auto-keeping was true but invisible
Analysing kept the sheet and then cleared `currentId`, so nothing in the list
was marked as the song on screen. The list of your songs and the song you are
looking at were two unconnected things, which is most of why a kept sheet did
not look kept. The entry that was just written is now pointed at and labelled
**open**.

---

## Phase 23 — R6: where else does this happen?

### D124. Match on numerals, and transposition invariance costs nothing
Both sides — the user's song and the corpus — are reduced to Roman numerals
before anything is compared, so a ii-V-I in F and one in Bb are literally the
same three strings. The twelve-key test passes because there is nothing for it
to catch, which is the right way for a requirement like that to be met.

### D125. A move is a function, not a voicing
`V7`, `V42/IV`, `Vs4` and `I64` reduce to `V`, `V/IV`, `V` and `I`. Figured
bass, sevenths, suspensions and added tones all come off; case stays, because
case is the quality, and the applied-chord slash stays, because tonicising vi
is a different move from tonicising IV. A search that treated `V` and `V7` as
different things would answer a question nobody asked.

### D126. The exact match is required; the ranking is what extends
A search for a borrowed bVI that answered "well, here is a IV" would be worse
than answering nothing, so the core must match exactly. Ranking is then how far
the two songs keep agreeing either side of it, measured against the *user's*
song rather than in the abstract — which makes the ranking and the side-by-side
alignment the same computation.

### D127. Windows, not whole songs
The first comparison rendered each song from its own beginning and padded the
shorter lead-in. When a match sat thirteen chords into the other song, that put
thirteen empty boxes in front of the user's first chord and pushed the thing
being compared off the panel. Both rows are now windowed to the same six chords
either side of the core.

### D128. One analyst per song
RS200 ships two independent expert analyses of every song, which is exactly why
it is the benchmark corpus — it is the only way to compute a ceiling. It is the
wrong thing here: two readings of one song are not two pieces of evidence about
what rock music does, and shipping both would double every match list with a
near-duplicate. The benchmark keeps both; this index takes one.

### D129. 116KB, because a chord change is one byte of index
869 songs and 44,424 chord changes compile to 116KB: the numeral vocabulary is
72 entries, so each change is an integer into it. Runs of one repeated numeral
are collapsed first — a tonic held over eight bars is eight identical
annotations and says nothing about movement.

### D130. The bundle now redistributes data, so LEGAL.md says what
This is the first time the app ships third-party content rather than reading it
at build time. It is Roman numerals and titles: no lyrics, no chord sheets, no
audio — both corpora are annotation-only, so there is nothing else in them to
leak. RS200 is CC-BY-4.0 and its required attribution is carried in the index
and shown in the panel's footer rather than buried in a file; Billboard is CC0
and is cited anyway.

---

## Phase 24 — naming, and what a key offers

### D131. Nothing in a chord sheet reliably says what the song is called
A famous pop song came back under a name its owner did not recognise. Two
causes, only one of which was a bug.

Identification knows 1,089 songs from RS200 and McGill Billboard, and both
corpora stop around 1991. Anything modern will miss, and no amount of tuning
changes that — the fix would be a modern chord corpus, and scraping chord sites
is refused in LEGAL.md.

The fallback then read the first *chord line* and produced "C Am F G". For a
chords-only sheet that is the best available answer; for a sheet with lyrics
and a heading it is the worst, because it ignores the title sitting on line one.

### D132. So stop guessing, and ask
Guessing was the wrong shape. Two things can name a song for certain — a
ChordPro `{title:}` directive, which is the sheet saying its own name, and a
corpus match, which is a real identification. Everything else is now
**Unnamed**, and pressing Save asks.

`titleFor` survives as the pre-fill for that question, where being wrong costs
nothing because the field has a cursor in it. A guess sitting silently in the
library under a name you do not recognise is worse than Unnamed.

Renaming is in both lists — the library and the paste panel — because the paste
panel is the one you are looking at when you notice.

### D133. The horizontal view dropped the lyrics entirely
Defensible for a riff, wrong for a song. Time runs across in that view and
words run with time, so they belong in a lane under the pitch lane, one cell
per chord. Columns widen from 74px to 116px when a sheet has lyrics and stay
tight when it does not, so a riff still reads as a contour.

### D134. A key is seven chords, not seven notes
"A Aeolian" names a set of notes; a player wants the chords those notes build.
The palette is the seven triads in order, with the ones this section plays
marked green and the rest shown as available and unused — which turns the key
chip into something you can play out of. Pointing at one puts it on the neck
without changing the selection.

### D135. Three layers, because they are three different questions
"What is this chord", "what do I play over it" and "what is this section's key"
were being answered in one drawing, with the key relegated to a dim grey weight
that was only just holding. A three-way control separates them, and the key
view is anchored on its tonic — a scale across fifteen frets with nothing
marking home is a grid, not a key.

---

## Phase 25 — the keyboard as a grid, not a ruler

### D136. An axis whose gridlines stop at the edge of the ruler is half an axis
The horizontal view put a keyboard down the left side and then left the track
blank. Forty chords in there was nothing to read a block's height against, so
the pitch axis worked for the first screen and stopped working after that.

The keyboard's own key bands now continue across the whole track: white lanes
at 0.04, black at 0.4, which is faint enough to sit under the contour and
strong enough to be usable. The first attempt at 0.022 was technically present
and practically invisible — a value chosen by reasoning about "subtle" rather
than by looking at it.

### D137. Selecting a chord lights its own pitches, right through the block
The lit bands are the selected chord's notes, so the chord's pitches run out
from under the block you clicked and across everything either side of it —
which is the thing the left-hand keyboard could never show: where else in the
song those same pitches are in play. The root gets a stronger band and a centre
line.

The note names are drawn at the selected chord's own position rather than only
on the ruler at the far left, so the bands can be read where you are looking.

### D138. One geometry, exported
`PianoVertical` and the ribbon were both about to compute where a key band
sits. Two copies of that arithmetic drift by a pixel and the axis stops lining
up with the thing it is an axis for, so `verticalLanes()` is exported from
Piano and both read it.

---

## Phase 26 — the header had become a row of hieroglyphs

### D139. Eight controls, two of them meaningless
The header carried `moments N`, `notes`, `sound off`, `↓ →`, `fn | pitch`,
`key … 100% ▾`, `save`, `library N`. A pair of arrows and the word "pitch"
cannot be read by anyone who does not already know what they do, and there is
no room next to a 10px button to explain.

Actions stayed in the header; how the song is *drawn* moved into a **View**
menu, where an option gets a name and a sentence:

- **Down the page** / **Across the page** — not `↓` / `→`
- **What the chord does** / **The chord's root note** — not `fn` / `pitch`
- **Worth a look** and **Key dial** as checkboxes with what they are

Six top-level controls, all of them words.

### D140. The key dial is optional and off
It is a second way of saying what the ribbon already says, and it charged a
corner of the screen permanently to do it. Kept, because it is a genuinely
different reading of the same thing for anyone who thinks in fifths — but you
now ask for it.

### D141. A confidence percentage reads like a zoom level
`100%` next to the key was the margin over the next-best candidate. It only
ever mattered when it was low, so it now says **unsure** in amber when it is
and shows nothing when it is not. The number survives in the tooltip.

And the chip says **key**, not **centre**. The value still reads "A Aeolian",
which carries the modal precision that the word "key" gives up — but "centre"
alone is jargon on the one control everybody has to touch.

---

## Phase 27 — why this chord, and not the one the key predicted

### D142. "iv, no third" is a true sentence that teaches nothing
Asked about a suspended fourth on the fourth degree, the tool said: `iv`, and
"No third — the numeral is inferred from the mode, not heard." Both true. Neither
answers the question a player is actually asking, which is *why play this
instead of the minor chord the key predicts*.

Three computed facts turned out to carry almost the whole answer, and none of
them knows about any particular song:

**What the key predicted, and the exact swap.** Compare the chord against the
diatonic chord on the same root and report which note went and which arrived —
`minor 3rd → 4th against Dm`. That single line is the question restated as an
answer.

**What the new note is *in the key*.** The arriving note is usually diatonic,
which is the reason the substitution passes unnoticed: `G is the b7 of the key
— every note diatonic, so it substitutes without borrowing`. A chord can be
unexpected without being foreign, and the tool had no way to say so.

**Whether the notes are still inside the tonic.** Stack the tonic in thirds as
far as the mode allows and test for subset. `D G A ⊂ Am11` says the bass moved
and the harmony did not, which is most of why a bVII or iv of this kind feels
restful rather than like a departure.

### D143. A suspension that resolves and one that does not are different chords
The label is the least interesting part. A sus4 that lands on its third is a
delayed third; one that never lands is not tension at all — it is a chord that
has declined to be major or minor, which is why the same shape sounds
unfinished in one idiom and like a drone in another. The engine now looks at
the next chord and says which one this is.

### D144. Level 4 bailed out exactly where the interesting chords live
The Expert level returned early for any diatonic chord with no foreign notes,
on the reasoning that a fluent player has already seen it. But a suspension
that never resolves, or a fragment of the tonic sitting under a different bass,
is entirely diatonic and is the most interesting thing on the page. It now runs
the same reasoning, compressed.

### D145. A suspension is not a power chord
`quality()` returned "a power chord — no third" for anything without a third,
which was wrong for every suspension in every song. A power chord has nothing
standing in for the third; a sus has a deliberate one.

---

## Phase 28 — a round of use

### D146. The key palette wears the ribbon's colours
"A Aeolian offers" was rendering in greens and greys of its own, so the same
chord was one colour in the palette and another in the song. Both now call
`swatchFor` with the degree's function, and `functionForDegree` is exported
from the analyser so there is one table rather than two that drift. Used chords
are filled, unused ones outlined — which carries "in this song" without
spending a second colour on it.

### D147. Sound is on by default
It was opt-in on the theory that a tool which makes noise the moment you open
it is a tool you stop opening. But nothing here makes noise on its own — it
only sounds a chord you clicked — so the toggle was a gate in front of a
feature nobody found. The engine still builds no AudioContext until the first
`play()`, which is always inside a click, so autoplay policy is untouched. The
control is filled rather than outlined, because the button that turns off a
default has to be the one you spot first.

### D148. Horizontal stacks; it does not split
A ribbon that runs left to right wants the full width. So does the analysis
panel. Side by side, each got half a screen in the one direction it needed.
Stacked, the song is a band across the top and everything about the selected
chord is underneath — and the fretboard finally gets the whole width. The lane
cap came down from 560px to 380px at the same time: it will grow to fill
whatever it is given, and it was taking most of a laptop screen to say
something seven white keys tall.

### D149. Open on the first chord
Analysing landed on an empty panel. Everything the tool knows lives in that
panel, so opening with it blank made the app look like a picture of a song
rather than something to read.

### D150. "Voicing" followed by six six-digit numbers explains nothing
It now says what the digits are: one per string, low E to high E, 0 open, x not
played. The shapes were already correct; nothing said how to read them.

---

## Phase 29 — sizing, reassessed

### D151. Columns are sized to the song, not fixed
Fixed 116px columns meant a song of any length ran off the side and you
scrolled to see chords you could simply have been shown. The width is now
divided by the chord count and clamped: 84–150px where there are lyrics under
the chords, 52–108px where there are not. A short song fills the screen; a long
one still scrolls but shows far more of itself first.

### D152. `width: 100%` on a viewBox is not a size, it is a scale factor
Stacking the horizontal view gave the analysis panel the full window width, and
the fretboard obligingly stretched a 912×192 drawing to 1500×316 — half the
screen height to say exactly what it said before. Capped at its natural width.
The neck being wide is the point; the neck being *tall* is an accident of how
SVG scales.

### D153. Space is spent where the reading is
The panel was uniformly `p-4`, which read as separation between unrelated
things rather than one continuous piece of reasoning; it is `p-3` now. And in
the stacked layout the legend band sits *between* the song and the analysis
rather than at the foot of the window, so its padding was dead space in the
middle of the screen. Halved there and left alone in the split layout.

### D154. The key and what it offers come before the neck
"What key am I in and what does it give me" is the question you ask before
"where do I put my fingers". The palette moved above the fretboard, which is a
straight reversal of the fretboard-first rule in the brief — kept for the neck
within a chord, dropped for the key above it.

### D155. A theory level is a setting, not a fact about a chord
It was living halfway down the analysis panel, under the chord you happened to
have clicked, which is a strange place to keep a preference that applies to
every chord in every song. It is in the view menu with the other view settings.

### D156. Naming the formats told you nothing you could act on
The paste box said "chord sheet — ultimate guitar or chordpro", which is a
useful sentence only if you already know both. It says "paste your chords", and
the placeholder shows both shapes — chords over words, and chords in brackets —
so the answer to "will it read mine" is visible rather than asserted.

### D157. Preselecting the first chord hid the song on a phone
Opening on the first chord is right on a desktop, where the panel is a column
beside the ribbon. On a phone the panel *is* the screen, so preselecting meant
pressing Analyse replaced the song with a chord detail before you had seen the
song at all. Narrow screens open with nothing selected.

---

## Phase 30 — a hundred and thirty-eight chords

### D158. The horizontal track wraps into systems
A real song is a hundred-odd chords. At any column width that keeps a chord
name legible they cannot share a line, so the track was running off the right
of the window and you scrolled sideways to reach bar 90 — which means never
seeing the shape of the song at once, which is the only reason the horizontal
view exists.

It wraps now, the way a stave wraps into systems: as many chords as fit at a
readable width, then the next row underneath. Nothing is ever off the
right-hand edge at any window width — asserted at 1500, 1100 and 800px.

The keyboard axis repeats per row, because each row is its own pitch lane and a
ruler drawn once at the top would be measuring nothing by the third system
down. Rows are compact (170px) when there is more than one and take the full
pane when there is only one.

### D159. Two lines that told you nothing you could act on
"138 chords · 0 non-diatonic · 36 with no third" is a tally, not a finding —
and the interesting half of it (a modulation) is now the only part kept, in
amber. "Up the side = the chord's root on the keyboard" explained an axis that
has a labelled keyboard sitting against it.

### D160. A chord shape is drawn, not spelled
`505555` is correct and unreadable; glancing is the entire job. The voicings
are chord boxes now — strings across, frets down, dots where the fingers go, x
and o above, and the fret number beside the window when the shape is not at the
nut. The paragraph explaining how to read six-digit numbers went with them.

### D161. The theory explanation goes above the lookups
"Where else does this happen" and the notepad were sitting between the chord
and the reason it is interesting. The explanation is the centre of the panel
and now comes first; the cross-song lookup and the notes are at the bottom
where you go looking for them.

### D162. The header band was three rows for one sentence
34px type, then the chord name, then the notes, then the key — stacked, above
everything else in the panel, so every pixel it took came out of the
explanation. One line.

### D163. "A Aeolian offers" reads like a brochure
"Chords of the A Aeolian mode" says what the row is.

### D164. The neck is scaled, not squeezed
Its dot radii and label sizes are absolute, so tightening the string spacing
would have collided them. Capped at 720px wide instead, which puts it around
150px tall — a quarter less than it was drawn at, with nothing overlapping.

---

## Phase 31 — compaction, and three things that were wrong

### D165. A flex child cannot scroll until it is allowed to shrink
Pressing Escape closed the panel, the ribbon section took the whole height, and
the track stopped scrolling — so a long song was unreachable past the first
screen. The section was `flex-1` without `min-h-0`, which means its floor is its
content and its own `overflow-y-auto` never engages. One class.

### D166. A trailing gap is enough to raise a scrollbar
Each row's width was `count × (block + gap)`, which includes a gap after the
last block — eight pixels wider than the pane, at every width, for no reason
anyone could see except the scrollbar it produced. It is
`(count − 1) × col + block` now, which is exactly the pane.

### D167. A key band is a ruler mark, not a lane
Rows were 24px per white key and taller than the lyric line beneath them, which
is the wrong way round: the band only has to distinguish one note from the
next, because the chord block sitting on it carries the name. 18px.

### D168. The colour key is one row and it is live
Seven stacked lines — the key's notes, a tally, a colour key, a footnote — to
say what fits on one. Compressed, and the function of the selected chord is now
lit within it, so clicking a dominant on the track shows you which colour that
is instead of leaving you to match swatches.

### D169. Seven labelled cells for seven short words
Function, relationship, diatonic, degree, spelling, non-key notes and tension
were a grid at the foot of the panel. Every value is a word or two. They are on
the header line now, and the grid is gone.

### D170. The explanation sits under the key, not under the neck
It is the centre of the panel and it was below the fretboard, the shapes and
the chord-scales. It now follows "chords of the … mode" directly.

### D171. "?" and "quality inferred" were the model talking about itself
Both meant one thing: this chord has no third, so nothing in it says major or
minor and the numeral came from the key. That is a fact a player reads on
sight, so the badge says **no 3rd** — on the blocks, in the header, and in the
explanation.

---

## Phase 32 — the song gets its own bar

### D172. The contour line is gone
It was drawn as the tension profile of the song, but with the key bands now
running the full width of the track the shape is already there in where the
blocks sit. A line through them was a second, weaker telling of the same thing.

### D173. The key belongs beside the song, not in a corner
It was a 15px word in the top-right ribbon among the display settings, which is
where you put things people rarely touch. It is the single most load-bearing
fact on the screen — every numeral, every colour and every sentence of the
explanation is measured from it — so it is on the song's own bar, larger, in
its own colour.

### D174. Clicking the key says what the key IS
The popover explained how the detector scored its candidates and never said
what the answer meant. Every mode has one interval that defines it and one
chord where you hear that interval; both are now stated, with the mode's notes,
its everyday name where it has one, and what it tends to be used for.

### D175. "+ paste" named the gesture, not the destination
And "138 chords parsed" was a number nobody needed. That bar carries the song
now: what it is called (click to rename), Save, and the key. The button that
reopens the editor says **chords**.

### D176. Save was in two places once the song had a bar
Removed from the library control, where it had never really belonged — that
control is for opening songs, not writing them.

### D177. Eight facts on one line read as one long thing
The compacted header had become a run-on: symbol, numeral, notes, name, key,
function, relationship, degree, tension, all separated by dots. It is two tiers
now — identity at a size you can read across the room, then the facts as short
labelled pairs you can pick from rather than parse.

### D178. A section that does not modulate has nothing to report
"This section stays in the song's home key" spent the most prominent line of
the explanation restating what the key control and the section header both
already say. It is silent unless the key actually changes.

### D179. The theory level is its own control
It was a section inside the view menu, two clicks deep, beside questions about
colour and layout. It is the one setting that changes what the tool says, so it
has a button with its current value on the face of it.

### D180. The neck, again
620px wide, about 130px tall — a third less than it was drawn at — with the
tuning row tightened to match.

---

## Phase 33 — the words before the first chord

### D181. A chord rarely sits over the first word, and everything before it was lost
Fragments were sliced from each chord's own column, so the words between the
start of a line and its first chord belonged to nothing and were never emitted.
A sheet whose first chord lands on the third word lost the first two words of
every line — which is why the words on screen started part-way into the line.
The first chord of a line now takes the line from its start.

### D182. A continuation line was dropped whole
A lyric line with no chord line above it produced no chords, so nothing was
emitted and the entire line vanished. Common wherever a phrase carries on
without a chord change.

Piling it onto the last chord is barely better — one cell then holds a whole
line and the rest of the row is empty, and the two-line clamp truncates it. It
is cut by the *previous* chord line's columns instead and each piece appended
to the chord above it. A sheet is a grid; a continuation line is sung against
the same grid.

### D183. `N.C.` swallowed the words on either side of it
Fragments ended at the next chord in the line, including a no-chord marker —
but `N.C.` is dropped from the output, so every word between it and the chord
after it went with it. Fragments now run to the next chord that is actually
emitted.

### D184. A test can encode the bug
`gives a chord the whole word it lands inside` asserted that a lone chord over
the second word produced `["ipsum dolor"]` — documenting the dropped `Lorem`
as though it were correct. Rewritten so the chord lands mid-word on a later
column, which is what the rule was actually for.

---

## Phase 34 — three regressions, one of them mine

### D185. Making dropped lines visible made misread chord lines visible too
Phase 33 taught the flattener to treat a chordless line as a lyric carrying on
from the line above. That was right for lyrics and wrong for the other reason a
line has no chords: the classifier failed to read it as one. Those lines used
to be dropped silently; now their chord names were printed as words.

Two halves to the fix. `NOISE_RE` learned the forms it was missing — `(2x)`,
`(repeat)`, `~`, `*` — so a perfectly ordinary chord line ending in a repeat
mark is one again. And the continuation path is now guarded by a real test of
whether a line reads as words: tab lines are rejected outright, and a line
where half or more of the tokens are chord symbols is treated as music. The
error is deliberately asymmetric — dropping a line nobody could read beats
printing chord names as though they were sung.

`looksLikeLyric` already existed as `/[a-zA-Z]/.test(t)`, used only to decide
whether to log a warning. It is the strict test now, and both callers benefit.

### D186. `resume()` is asynchronous and the first chord was scheduled into a stopped clock
A context created inside the first click starts suspended. `play()` fired
`resume()` and forgot it, then scheduled the buffer immediately — against a
clock that had not started. The note was never heard. By the second attempt the
context was running, which is exactly why sound seemed to need turning off and
on again before it worked. Scheduling now waits for the resume.

### D187. The note names were printed twice
Once on the keyboard axis, and again beside the selected block a few inches to
the right. The axis is the ruler; it does not need a second copy of itself.

---

## Phase 35 — the banner takes the file, the bar takes the music

### D188. Two bars, split by what the thing is
Naming a song, editing its chords and saving it are things you do to a *file*.
They were occupying the bar directly above the music, where the music should
be. They are in the banner now, beside the app's own name, behind a divider —
which is also where the rest of the file-level controls (library, notes) were
already living.

That frees the second bar for the key and the chords that key offers, side by
side on the left. Those two answer one question together — what am I in, and
what does it give me — and they had been a screen apart, one in the top-right
ribbon and the other buried in the analysis panel.

Pointing at a palette chord still draws it on the neck, so the preview state
lifted out of the panel and into the app.

### D189. Three captions that explained what was already visible
"filled = in this song · outlined = available, unused · colour = what it does"
under a row of chords that are visibly filled, outlined and coloured. And the
whole legend band under the track — the key's notes and a tally of functions —
which is reference material for a reading you have finished by the time you
look down there. Both gone; the footer now exists only if the key dial is on.

### D190. One question, one control
The neck had a CHORD / SCALE / KEY switch deciding which notes it draws, and a
separate "chord-scale — most idiomatic first" section further down choosing
*which* scale. Two controls for one question read as two questions. The scale
chooser appears inside the SCALE layer and the section is gone.

### D191. A margin holding space for something that left
The explanation carried `mt-4` to separate it from the level slider above it.
The slider moved to the header two phases ago and the gap stayed.

---

## Phase 36 — eight after the move

### D192. A popover anchored to the wrong edge
The key's panel was `right-0`, which was correct while the control sat in the
top-right ribbon. It moved to the top left and took its anchoring with it, so
it opened off the side of the window. `left-0`.

### D193. A chord you can see and cannot hear is half a chord
Clicking a chord in the key palette drew it on the neck and stayed silent. It
sounds now, which needed a way to voice bare pitch classes — `stackPitches`
stacks them upward from the third octave so the intervals stay the right way up
rather than being spread across octaves.

### D194. The palette showed what the key offers and stopped there
Which leaves out the chords that are usually the interesting ones: the ones the
song reached *outside* the key for. They are listed after the diatonic set,
dashed and in their own function colour, under "from outside".

### D195. A play button beside things that should just play
The shapes row had one button to sound whichever shape was selected. The shapes
themselves are buttons. Clicking one now selects it and sounds it, and the
extra control is gone.

### D196. "Down the page" describes where the song goes, not what you do
"Vertical scroll" and "horizontal scroll" say what the control does.

### D197. The vertical view never had the pitch bands
The horizontal view has had the keyboard's key bands running the length of the
track for several phases; the vertical one had a keyboard at the top labelling
an axis and then nothing below it to read a block's position against. Same
geometry, turned — `horizontalLanes` beside `verticalLanes`, so the two cannot
drift.

### D198. The dial was a band across the window
Switching it on stole height from the track, worst in the stacked layout where
the track is capped already. It is a section of the analysis panel now, after
the shapes, and still off by default.

### D199. `ELSEWHERE` is parked, not removed
Answering "nothing in the corpus plays this move" from 869 songs that stop
around 1991 is a statement about the corpus, not about the music. The code and
its tests stay; the panel section comes back when there is a corpus worth
searching.

### D200. The chord box chose its window from the wrong fret
`atNut` was decided by the **lowest** fretted note: anything at or below the
fourth fret was drawn from the nut. A shape sitting at 2–5 or 3–5 therefore got
a four-row grid starting at fret 1, and its highest dots were laid out on a
fifth row that does not exist — drawn below the box and clipped. It was the
common case, not an edge one: most barre voicings of Am, G, E7 and Dsus4 span
into the fifth fret.

The window has to contain the **highest** fret. If the whole shape fits within
four frets of the nut it is drawn there; otherwise the window starts at the
lowest fretted note and the fret number says where.

The fret number also sat three pixels past the right edge of the box. It is on
the left now, which is where it is written anyway.

Tested by sweeping every voicing the app can produce — four tunings, twenty
chord qualities, 100+ shapes — and asserting each dot lands on a row that
exists. Plus a browser check that no drawn element falls outside its own
viewBox.

---

## Phase 37 — the phone, without touching the desktop

### D201. A phone showed a song with no words in it
The lane takes 55% of the pane but never less than 224px — seven white keys at
32px. On a 390px screen that floor took everything, leaving 70px for lyrics,
which is under the 80px threshold that draws the column at all. So the vertical
view on a phone rendered chords and no lyrics, silently.

The floor is now 170px (seven keys at 24px) when the measured pane is under
520px. Keyed off the space actually available rather than a device guess: it is
a question about width, not about hardware, and the same rule serves a narrow
desktop window.

### D202. Every control was a 25px target
Nine of them, against a 40px minimum that is already generous compared with
Apple's 44pt. Phone sizing is the base and the desktop value is re-asserted at
`sm:`, so the wide layout keeps exactly the padding it had.

One target is still under: the key chip inside a section header, which lives in
a 32px row. Making it 40px would push the row apart. Left as it is, and said
here rather than quietly rounded up.

### D203. Proving "the desktop is unchanged" rather than asserting it
Making those buttons centre their label vertically meant giving them
`display: flex`, and they had been `inline-block` — which moved the whole
header row by a pixel. A screenshot diff caught it: 3,226 pixels differing in
one band across the header controls.

`sm:inline-block` hands the wide layout back its original box. The diff then
came down to 12 pixels — and two runs of the *same* build also differ by 12,
so that is the renderer's own noise floor and the desktop view is identical to
the limit of what can be measured.

Worth keeping: a claim like "without damaging the desktop" is checkable, and
checking it found a real regression that no test would have.

---

## Phase 38 — three levels, and two lenses the engine was missing

### D204. Four levels was one more than the ladder has rungs
Beginner / Intermediate / Advanced / Expert asked people to place themselves on
a four-point scale where only three points had distinct content: no jargon,
jargon introduced, jargon assumed. Expert and Advanced differed by compression
rather than by kind. Three now, and Advanced absorbed what Expert did well —
saying almost nothing about an ordinary chord and a lot about an interesting
one.

### D205. Brightness, because a borrowed chord is a shade and not an intruder
The seven modes lie on one axis, Lydian down to Locrian, each a single note
flatter than the last. Nearly every borrowed chord in popular music is the same
chord seen from a darker or brighter version of the same key, and saying which
direction it moved does more for a player's intuition than naming the parent
mode does.

The engine said "borrowed from C phrygian" and stopped. It now says which way
along the axis that is, and — at Beginner — says it without naming a mode at
all: same home note, a darker colour over it.

One thing to be careful of: the number of steps between two modes is not the
number of notes this chord changed. An early draft reported "the whole
difference is 3 notes" directly above a line saying one note changed. The step
count describes the shade; the substitution line describes the chord.

### D206. What actually moved
A chord change is heard as voices moving, not as two labels in sequence. "One
note stays exactly where it was and the other moves a semitone" is something a
player can find on the neck and hear on purpose; a Roman numeral is not.

Each note of the new chord is paired with its nearest neighbour in the old one.
That is not a claim about how anybody voiced it — it is the smallest account of
the change, and it is what the ear picks out.

### D207. Levels differ in vocabulary, not in what is true
Beginner names notes and directions; Intermediate names the concepts and
defines each where it first matters; Advanced assumes all of it and compresses.
A test now asserts Beginner does *not* say "3rd" while the other two do —
asserting the absence, because the level exists to avoid the word and a test
that demanded it would be defending the wrong thing.

---

## Phase 39 — the audience changed

### D208. Advanced was the right default for one expert and the wrong one for everybody
The brief specified a single competent musician who wanted full vocabulary and
no on-ramp, so the explanation opened at Advanced. For an audience arriving
without the vocabulary, the top level reads as a wall: it assumes exactly the
words it would otherwise be teaching. **Intermediate** is the default now, one
click from either neighbour.

### D209. Dropping a level orphaned everyone who had chosen it
Going from four levels to three left a `4` in the stored preferences of anyone
who had picked Expert, and nothing clamped it — the header control would have
been named after a level that no longer exists. `loadPrefs` now validates the
stored value rather than spreading it in blind.

A migration is owed whenever a stored enum loses a member, and this one was
missed at the time the member was removed. Tested in both directions: a stale
4 becomes the default, a valid 1 survives.

---

## Phase 40 — a file you keep, and a page that introduces itself

### D210. The library goes out to a file and comes back
Everything Harmony keeps lives in one browser and nowhere else. That is the
point of it, and it also means a cleared cache takes the lot and a song pasted
on a laptop is not on a phone. Until sync exists — and as the fallback for when
it is down — a file the user holds answers both, with nothing leaving the
machine unless they ask.

**Import merges; it never replaces.** Importing onto a device that already has
songs is the ordinary case, not the exception: that is what "I set this up on
my laptop too" looks like. Anything already present by id is left exactly as it
is, so **the file loses ties**. A restore that silently reverted an edit would
be the worst bug this feature could have, and it is the one it is written to
avoid.

Preferences are exported but deliberately not restored. Orientation, tuning and
theory level describe where you are sitting, not what is in your library, and
importing on a phone should not hand it a layout chosen for a desktop.

### D211. The landing page was written for someone who already knew
It described the mechanism — twelve roots, seven modes, chords classified
against a detected centre — to a reader who has just been asked to paste
something into a blank box and has no idea what any of that buys them. And the
two sentences that decide whether a stranger pastes at all were below the fold,
under the box they were meant to be persuading someone to use.

What it does for you, then what happens to what you paste, both above the box.
The second matters more than it looks: being able to say the page *cannot*
send your paste anywhere — enforced by the browser rather than promised in a
policy — is worth more than any feature on the list.

---

## Phase 41 — the word explains itself

### D212. A level control asks people to classify themselves before they have seen anything
And most never touch it, so the text either talks over the reader or under
them. **Prototype:** every term the glossary knows is a dotted-underlined word
that explains itself on hover, on focus, or on tap. One voice for everybody —
the sentence stays short, and the word carries its own definition for whoever
needs it, at the moment they meet it.

Built alongside the existing levels rather than replacing them, so the two can
be compared before the control is dropped.

Two details that matter. Terms are matched **longest first**, because
"dominant" sits inside "secondary dominant" and matching the short one explains
the wrong thing. And the definition card is anchored left and clamped to the
viewport rather than centred on the word: the terms that most need explaining
turn up at the ends of sentences, which is exactly where a centred card hangs
off the screen.

A definition that needs its own glossary has failed, so each is one or two
sentences and free of other jargon.

### D213. The disclaimers describe the architecture, because the architecture *is* the policy
Every claim in **About** is one the code enforces and a reader can check:

- Ships with no songs, lyrics or chord sheets — and a test fails the build if a
  real lyric ever enters the repository
- `connect-src 'none'` means the page *cannot* make a network request, so
  "your paste stays here" is a statement about what is possible rather than a
  promise about conduct
- Sync, when it exists, encrypts before anything leaves — named here as a
  constraint on what the product may become, not a feature that could be traded
  away later
- What the app *does* contain: harmonic analyses, numerals and titles, with the
  corpora and their licences named
- No affiliation with any chord site, publisher or rights holder, and no
  fetching from any of them

Written to be checkable rather than reassuring. It needs a lawyer's eye before
this goes anywhere wide; what it gets right today is that it does not claim
anything the code does not do.

---

## Phase 42 — the analysis stops at facts

### D214. The engine held sentences, which made it English and made it rigid
Changing what the tool *said* about a suspension meant editing prose in four
places; changing what it *knew* meant editing the same prose again. The two
were the same code.

They are separate now. `facts.ts` ends the analysis at a discriminated union —
one variant per thing that can be said, each carrying data and no words —
and `compose/en.ts` turns facts into English. Nothing below the split knows any
music; nothing above it knows any English.

That is what makes a second language a second composer rather than a second
copy of the engine, and it is why the languages plan says do this refactor
*before* translating anything.

### D215. Facts are assertable in a way prose is not
"Does it mention the suspension" is a fragile claim about wording. "Does it
produce a `suspension` fact, and does that fact say `moves on`" is not. Nine
new tests assert against the analysis directly, including one that walks every
fact and fails if any string field is long enough to be a sentence — the guard
that keeps prose from leaking back down into the analyser.

### D216. Two bugs the refactor exposed, both pre-existing
**A power chord was being given a quality it never had.** The numeral on screen
claims major or minor; when no third is heard that claim comes from the key
rather than from the chord, and the reader is owed that sentence. It had been
present at one level only, so the composer now says it at all three — the one
place the tool admits it guessed.

**The tonic was being told its bass had walked away from home.** `insideTonic`
fires when every note sits inside the extended tonic, which is true of a chord
rooted *at* the tonic — so an `E5` in E was getting "the bass has moved and the
harmony has not". The bass had not moved. Guarded on the root.

### D217. A degree and a job are different facts and can disagree
A borrowed chord on the fifth degree is not functioning as the dominant. Stated
as two flat labels in a row — "the dominant", then "Modal" — that reads as a
contradiction rather than as the interesting thing it is. One sentence now,
which says both and lets them differ.

---

## Phase 43 — a benchmark that can be failed

### D218. Everything except key detection was unmeasured
`bench/` scored the detector against human annotations and nothing else. The
parser, the analyser, the fretboard, the cross-song search and the explanation
engine had unit tests — which say a known case still works — and no measure of
how well they do across a range, or what they do when the input is hostile.

`bench/capabilities.ts` covers all of it: what the parser recovers, whether the
analyser is ever silent, how long a real song takes, whether every chord has a
playable shape in every tuning, whether the cross-song search answers the same
in twelve keys, and whether identification claims songs it has no business
claiming.

### D219. Every check carries a threshold and the harness exits non-zero
A benchmark nobody can fail is a benchmark nobody reads. This one is a gate:
`make bench-capabilities` returns 1 when a number slips, so it can sit in front
of a release rather than in a document nobody opens.

Current numbers, all passing: parser recovery 100%, hostile inputs survived
100% with the worst at 537ms, 256 chords analysed end to end in 31ms, every
chord and level saying something, every chord playable in every tuning, one
answer for one progression across twelve keys, no false song claims, and the
detected tonic agreeing with the annotation on 114 of 150 songs.

### D220. The gate caught a bug in itself before it caught one in the app
The first key-detection check scored **0 out of 0** and reported it as a
failure rather than a pass. It was scanning RS200 files for chord letters, but
those files hold Roman numerals against a declared key — the letters only
appear in the header. Nothing was being measured, and a check written the other
way round would have reported a confident 100%.

It goes through `adapters/rs200` now, which already renders numerals to symbols
and is tested. The measure also reports explicitly when the corpus is present
but nothing scorable comes out of it, because that is a different failure from
being wrong and should not look the same.

---

## Phase 44 — the phone, and a login a phone can pass

### D221. A phone keyboard capitalises the first letter, so the username must not care
Basic Auth was hashing `user:pass` and comparing. Phone keyboards capitalise
the first character of a text field by default, so a username typed on a phone
arrives capitalised whatever was written on the note it came from — which is a
guaranteed failure on the device someone is most likely to open a shared link
on.

The username is matched case-insensitively now. **The password is not**:
lowercasing it would shrink the search space for nothing. Split on the first
colon, which RFC 7617 guarantees is the separator because a username cannot
contain one. Verified across four casings, with a wrong password and a wrong
username still refused.

### D222. Three rows of chrome above the song
Notes, sound, view, level, about and library took about a third of a phone
screen, permanently, for controls you touch once a session. They are behind one
button now and hidden by default; the song's own controls — chords, its name,
save — stay out, because those you actually use.

Header 122px → 61px, and the track went from 61% of the screen to **78%**. The
desktop header is untouched: the collapse is `sm:hidden` and the cluster is
`sm:flex`.

### D223. The paste box was sized for a desktop
176px tall on a 390px-wide screen, pushing the samples and everything under
them below the fold before anything had been typed. 96px on a phone, unchanged
above the breakpoint.

---

## Phase 45 — the song in a paragraph

### D224. Per-chord analysis cannot answer "what is this song"
It answers "what is this chord doing here", forty times, and leaves the reader
to assemble the shape themselves. The first question someone opening a sheet
asks is the one the tool had no way to answer: what key does this live in, how
is it built, and is there anything here worth looking at.

Three sentences, between the key and the song. Same split as the chord engine
— song-level facts first, prose second — so a second language stays a second
composer rather than a second copy.

### D225. A summary that manufactures interest destroys its own credibility
A plain I–V–vi–IV loop gets: *"Nothing leaves the key and nothing is doing
anything unexpected — whatever makes this song work, it is not the harmony."*
That is more useful than a paragraph of hedging, and it is what keeps the
sentence worth reading on the song where there *is* something.

Ambiguity alone was disqualified from the brief for the same reason. A
I–V–vi–IV genuinely does sit between its major and its relative minor, and the
moments rail is right to flag it — but leading a whole-song summary with it, on
a song that does nothing else, tells the reader there is something here when
there is not.

### D226. The brief cannot leak what was pasted
It reads section names, chord symbols, numerals and keys — the structure the
sheet declares and the harmony we derived. Not one word of the pasted text
reaches it. There is a test that pastes nonsense words and fails if any of them
turns up in the output, so the guarantee survives the composer growing.

### D227. Three things the first draft got wrong
The same chord was listed three times when three detectors each flagged it —
one chord is one fact. Section structure read "2 sections — verse, chorus",
which announces a count and then immediately makes it redundant. And mode names
came out lower-case mid-sentence: "borrowed from A ionian" rather than
"A Ionian", which reads as a typo rather than as a name.

---

## Phase 46 — a password for the person you sent it to, not for you

### D228. Two listeners, differing only in whether they challenge
`:8420` carries the Cloudflare tunnel, which is a public hostname, so Basic
Auth applies to it always. `:8422` carries the Tailscale mapping, which only
devices on the tailnet can reach — and Tailscale has already authenticated
those. A second password on top of that is a password typed on your own
machine for nothing.

Same reasoning `quant` already runs on in `services.toml`: tailnet membership
*is* the access control. Harmony's mapping is `public = false`, and there is
now a comment against it saying that if it ever becomes Funnel it must be
pointed back at the authenticated port first — Funnel would otherwise publish
an app with no password on it.

### D229. 8421 belonged to something else, and the crash took the product down
The first attempt bound the open listener to 8421. Something undeclared was
already there, the bind error was unhandled, and node died — so the
*authenticated* listener went down too and the public link stopped answering
entirely. A convenience took out the product.

The open listener now handles its own error and logs that the authenticated one
is unaffected. A port collision costs the tailnet shortcut and nothing else.

Worth noting separately: whatever holds 8421 is not declared in
`services.toml`, which is supposed to be the single source of truth for this
machine's ports. It is not exposed, so nothing is leaking — but the file is
less trustworthy than it reads.

---

## Phase 47 — R10, the music stand

### D230. A scale factor, not a second component
The brief said read-mode is a presentation of the existing views and not a fork
of the tree. So the ribbon takes a `scale` and multiplies its own geometry —
block size, row pitch, section head, and the two type sizes inside a block.
Measured on an iPad: blocks 66×46 → 99×69, chord type 16px → 24px, and the song
goes from 82% of the screen to 100%.

The sizes had to be threaded into `ChordRow` and `SectionHead` as props, since
those are separate components and could not see a local computed in the parent.
That is the whole cost of not forking.

### D231. Two things the browser has to be asked for
**The screen must not sleep.** An analysis that goes black after thirty seconds
is not on a stand, it is off. The Wake Lock is dropped by the browser every
time the tab is hidden and has to be retaken on return — that is the API
working as designed, so the visibility listener is part of the feature rather
than a workaround for it.

**The scroll position must survive a reload.** You are mid-song and the
connection drops; coming back to the top of the sheet is the difference between
a tool on a stand and a tool you put down.

### D232. `empty` and `stand` had to move, not the code that used them
Three ordering errors in a row came from declaring `stand` after the ribbon
props that consume it, and `empty` after `stand`. Moving the declarations up to
sit with what they derive from — `empty` beside the parse, `stand` above the
props — is the fix; adding a second copy further up would have been the bug.

### D233. About no longer describes what does not exist yet
The sync paragraph went. A page whose entire value is that every claim on it is
checkable should not describe a feature nobody can check — and "if sync
arrives" invites the reader to trust a promise, which is the opposite of what
the rest of the page does. The list of shipped corpora went with it.

---

## Phase 48 — Distonic

### D234. The name, and a mark that means something
Three bars, one displaced. A chord is a stack of notes at rest, and the whole
subject of this tool is the note that has moved out of the stack — the borrowed
third, the flattened seventh, the suspension that never lands. Geometry only:
no gradient, no text, nothing that stops reading at 16px in a browser tab.

### D235. One register, no level control
The control asked people to classify themselves before they had seen anything,
and most never touched it — so the text either talked over the reader or under
them. Terms explain themselves where they appear instead, which serves both
without a setting.

Anyone carrying an old stored level is brought to the single voice rather than
quietly kept on a level that can no longer be chosen. The composer still holds
all three voices; collapsing it to one is a follow-up, and leaving it is honest
rather than tidy.

### D236. Hover is what a mouse has and a finger does not
A tap on a phone already lights a chord's notes, so a long press would be a
second gesture for the same result — and the least discoverable one there is.
What a pointer can do that a finger cannot is point at something *without
committing to it*, which is exactly what "what is that one?" needs. Hovering a
chord lights its pitch bands and leaves the selection alone; it is off below
the narrow breakpoint, where there is no pointer to speak of.

### D237. A usage page that cannot become a surveillance page
The front of the app promises that what you paste cannot leave the browser, and
a usage page is exactly where that promise gets quietly broken. So it counts
events: a request happened, on this day, from a visitor we can tell apart from
another visitor. Never which song, never any part of what was pasted.

The visitor id is a salted hash of the forwarded address, and **the salt is
minted per process** — so ids do not survive a restart and cannot be joined up
across time even by us. That costs a little accuracy and buys the property that
there is nothing here worth subpoenaing.

It lives on the tailnet listener only. Serving it from behind the shared
password would mean anyone holding that password can see who else is using it,
which is not what a password on a demo is for. Verified: the shared listener
falls through to the app and the page appears only on the private one.

---

## Phase 49 — The language is a setting, not a guess

### D238. The interface language never infers anything from the song
A Brazilian player working through an American songbook wants the sheet
exactly as written and the explanation in Portuguese. A setting that tried to
read one from the other would get that backwards, so it does not try: the
browser's preference seeds the choice once, and after that it is a preference
like any other. Chord symbols are untouched in every language; note names in
prose and on the keyboard are not.

### D239. A closed record, so a forgotten string cannot compile
`Chrome` is a typed record rather than a bag of strings. The failure mode of a
translation catalogue is not a crash — it is a Spanish interface with four
English words in it, which nobody reports; they close the tab. A missing key is
now a build error, and a test additionally checks that the words most likely to
survive a lazy pass actually differ from their English originals. `vertical`
and `horizontal` are exempt: they are genuinely the same word in three of these
languages, and an identical string there is a correct translation.

### D240. Spelling is musical, naming is linguistic, and they compose in order
The keyboard works out that a pitch is A flat rather than G sharp *because the
scale spells it that way*, and only then decides whether to print `Ab` or
`La♭`. Doing it in the other order loses the spelling, which is the part that
carries meaning.

### D241. Say which half is translated
The menus and note names speak all five languages; the generated explanations
speak English. Rather than let someone pick Japanese and wonder why the
paragraphs did not change, the selector says so — in the language just chosen.
`PROSE_LOCALES` is the single place that claim is made, so a composer landing
flips the notice off by adding one entry.

### D242. Verified in jsdom because the browser would not open
Chrome refused to bind its debug port on this machine, so the language switch
is proven by mounting the real menu and clicking the real buttons: the group
label, the option titles and a blurb all change, and the English disappears.
That covers the wiring, which is where this app has failed before. It does not
cover *layout* — whether a long Spanish blurb or Japanese type overflows a
288px menu is unproven by machine and wants an eye on it.

---

## Phase 50 — Hold to look, and a language that reaches the whole screen

### D243. The hold is the finger's version of pointing
Press-and-hold on a chord lights its notes and changes nothing else; lifting
puts it back. This was refused once, on the reasoning that a tap already lights
the notes on a phone — which missed the point. A tap also *moves you there*,
and "what is that one?" is asked precisely when you do not want to leave the
chord you are on. A mouse can point without committing; the hold is how a
finger does the same thing.

Three details decide whether it feels broken rather than clever:

  - **The click after a hold is swallowed.** Otherwise peeking at a chord ends
    by selecting it — the one outcome the gesture exists to avoid.
  - **Movement cancels.** A finger that travels more than 10px is scrolling,
    and without this the ribbon becomes impossible to scroll past.
  - **350ms, and a haptic tick.** Long enough not to fire mid-scroll, short
    enough not to feel stuck; the tick matters because the finger is covering
    what it just revealed.

Two hooks, not one: the vertical ribbon has a real `ChordRow` component, the
horizontal one maps buttons inline, and a hook cannot be called inside a map.

### D244. A translation that stops halfway is worse than none
Shipping the view menu translated and leaving the rest of the app in English
produced exactly the complaint it deserved. The sweep now covers every
user-facing string — the About page in full, the ribbon legend, the panels, the
header, every tooltip and aria-label — in all five languages.

The two level components were deleted rather than translated: they had been
unreferenced since the level control was dropped, and translating dead code is
how dead code survives.

### D245. Coverage is enforced by a scan, because nobody reports a missing word
A new button lands with `title="Save this"` and the Spanish interface grows an
English word. Nothing crashes, no test fails, nobody files anything — they just
find the app slightly broken in a way they cannot name. So a test greps the
source for user-facing attributes holding English and fails on any it finds.
The fix is always a catalogue key, never an addition to the allow-list, which
holds proper nouns only.

### D246. Still English: the generated explanations
The chrome is done; the composer is not. Every paragraph the analysis writes is
still English in all five languages, and `PROSE_LOCALES` says so in the
selector. That is the next real piece of work, and it is not a translation job
— it is four more composers, or a refactor that splits the sentence-building
logic from the phrases it builds with.

---

## Phase 51 — Things that answer the same question sit together

### D247. The brief belongs in the key band, not under it
"C Ionian throughout" and "nothing leaves the key — whatever makes this song
work, it is not the harmony" are two lengths of the same answer. As two stacked
full-width strips they read as two separate announcements, and the eye treated
the second as a footnote to the header rather than as part of it. The brief now
wraps onto its own line *inside* the key band, with no rule between them.

### D248. The library sits next to Save
Putting a song away and getting one back are two halves of the same idea, and
the library had been at the far right among the view and about controls —
across the header from the button it pairs with.

It is declared once and placed twice. With no song loaded the song group is not
rendered at all, and import and export live behind this button and nowhere
else, so it falls back to the right-hand group rather than becoming
unreachable.

---

## Phase 52 — A language test with teeth

### D249. The brief sits to the right of the chords, in its own bubble
It takes the remaining width rather than a fixed one — the key chip and the
palette are the fixed things and must not be squeezed — and it is capped in
height so a wordy song cannot push the ribbon down the screen. Below `lg` it
drops to its own line rather than reducing the chord palette to a column of
stubs.

### D250. Drive the whole app in each language and read the screen back
The catalogue test proves the words exist. The menu test proves the switch is
wired. Neither can see the case that actually reaches users: a button whose
label was never routed through the catalogue at all, sitting in plain English
in the middle of a Spanish interface.

Written first, it failed immediately and named four: `notes`, `chords`,
`tonic`, `dominant`. Two of those were domain values — `HarmonicFunction` and
`Relationship` — being printed straight to screen, which reads as correct
English and as an untranslated string everywhere else. They now go through
`functionName()` and `relationshipName()`, kept in the i18n module so the
domain stays unaware there is such a thing as a language.

### D251. `data-prose` separates a bug from a known gap
The remaining hits were all composed prose — the summary, the explanation, a
glossary term. Excluding them by guesswork would have made the test lie, so the
regions are marked with the language that actually wrote them. The test strips
`[data-prose]` before scanning, and a second test asserts the attribute is
still there and still says `en` — so a composer landing without updating it
fails loudly rather than silently switching the check off.

### D252. A word is a leak only where the language has a different one
French for "notes" is *notes*. Flagging that would push the next person to
mistranslate a correct string to quiet the test, so the check skips any word
that appears in the locale's own catalogue.

---

## Phase 53 — Invariants, not a longer list of bad inputs

### D253. Properties beat examples for hostile input
The benchmark runs a fixed list of hostile sheets, and a fixed list only ever
finds what someone thought of. These tests generate thousands of adversarial
sheets from a seeded xorshift and assert properties instead — the seed prints
on failure, so a break is reproducible rather than a story about a flake.

The properties are deliberately weak, because a parser fed line noise has no
correct answer but still has wrong behaviours:

  - it never throws
  - it is deterministic — the same sheet twice gives the same chords, which is
    where Map or Set iteration order leaking into output would show
  - it never emits more chords than there were tokens, so a splitting bug
    cannot manufacture symbols out of noise
  - no blank, untrimmed or newline-bearing symbols
  - every emitted chord gets an analysis, with tension inside 0..1
  - a key is always named, even for a sheet with no music in it

Plus seven pathological shapes with time budgets: 200k-character single tokens,
20k-line sheets, no newlines at all, and every code point below 0x2000.

One caveat recorded honestly: the first failure was my own test asserting
`detectKey(...).tonic` when the function returns a `KeyDetection` whose centre
is `.winner`. The fallback to C Ionian at zero confidence was already correct.

---

## Phase 54 — The refactor, steps 1 and 2

### D254. A commit that does not compile is refused
Three times in one session a green test run stood in for a working build. The
gate is now a pre-commit hook running `npm run build` then `vitest`, scoped by
what is staged so a fitcoach commit does not pay for harmony's build. It lives
in `config/hooks/` with `core.hooksPath` set, so it is version controlled
rather than sitting untracked in `.git/hooks`.

`--no-verify` still works. Bypassing should be a decision rather than an
accident, and that is the whole of what this buys.

Verified by breaking the build on purpose: the commit was refused and the TS
errors printed.

### D255. Two names for one value means the concept had no home
`litChromas` in one ribbon was `selectedChromas` in the other. `litRoot` was
`rootChroma`. Same expressions, same order, two vocabularies — which is the
tell that the idea existed in neither file and so grew a copy in each.

`useRibbonModel` is that home: which chord is lit, its pitch classes, its root,
the axis key, the swatch, whether there are words. Eight tests now cover rules
that previously agreed by luck — including that hover falls back to the
selection rather than to nothing, and that hovering does not move the axis
under the reader.

### D256. Geometry stayed out, deliberately
Where a chord sits and whether pitch runs across or down genuinely differ, and
folding them in behind an `orientation` flag would trade a little duplication
for a conditional threaded through six hundred lines. The two components stay
separate and stay dumb.

### D257. The duplication metric got worse while the code got better
Extracting the model pushed identical 8-line windows from 11 to **14**, because
both files gained the same hook call. That number was never measuring logic: 10
of the original 11 were sliding windows over one prop interface declared twice.
Extracting that interface too brought it to 9 — 5 of which are windows over
each component destructuring its own props, which is not duplication at all.

Recorded because the metric was quoted in the architecture review as evidence
of copy-paste, and it was not. The duplication was real; the number was
measuring the wrong thing.

### D258. The gate's first catch was my own flaky test
The pre-commit hook refused the very commit that followed it. Not the refactor
— a wall-clock budget in `resilience.test.ts` that passed alone and failed at
6.7s against a 4s ceiling the moment it ran straight after a build.

A timing assertion in a parallel runner measures the machine as much as the
code, and a flaky test inside a commit gate is worse than no test: it teaches
you to reach for `--no-verify`, which is exactly the habit the gate exists to
remove. Performance already has an owner in `bench/capabilities.ts`, which runs
alone and exits non-zero. The resilience tests now assert termination and
correctness only; an accidental O(n²) still surfaces, as a suite that hangs
rather than a number that drifts.

---

## Phase 55 — The refactor, step 3

### D259. Twenty-three variables became five and four concepts
`App` held 23 `useState` calls in one scope: the song, the selection, the
preferences, the library, the panels, the key corrections and the audio engine
all siblings of each other, so none could be reasoned about alone. It now holds
five, and four named units carry the rest:

  - `usePanels` — the four things that are open or shut
  - `usePreferences` — settings that outlive the session
  - `useSelection` — what the reader is looking at
  - `useLibrary` — everything the browser is keeping for you
  - `useKeyCorrections` — the keys the player has fixed by hand

The line count barely moved, and that is the point. This was never about file
size: it is that adding hold-to-preview meant touching state declared 400 lines
from where it was used.

### D260. Each unit earned its existence by owning a rule
Grouping state by type would have been filing, not design. Each of these holds
a rule that previously lived nowhere:

  - Opening the rail shuts the notes index. Written out at both call sites and
    existing as a rule in neither, which is how a third panel would have
    quietly broken it.
  - Choosing a chord cancels a palette preview — now in the same update rather
    than in an effect keyed on `selected`, which meant one painted frame with
    the neck showing the preview and the panel showing the selection.
  - Setting a section's key closes the dialog, whether it set or cleared.
  - `adopt` opens the newest entry, so "kept automatically" is visible rather
    than merely true.

Eleven tests now cover those rules. None of them could be tested at all while
they lived inside a 1,288-line component.

### D261. Saving stayed out of the library
`explicitSave` needs the sheet, the key override and the chord symbols, and
pulling those in would have made the library depend on the whole song. The
collection is the concept; deciding what belongs in it is the caller's
business. `adopt` is the seam.

---

## Phase 56 — Key detection, and what the benchmark could not see

### D262. The weights are a table you can sweep
Seven `const`s scattered through `key.ts` meant the only way to ask "is this
weight wrong?" was to edit source, rebuild and re-run — so nobody asked. They
are now `TUNING`, and `bench/sweep.ts` writes to it. A detector at 76% needs
its numbers to be arguable with evidence rather than with opinion.

### D263. The detector was losing to one line of code
`bench/trivial.ts` scores the dumbest baselines. "The first chord is the key"
gets **78.3% on tuning and 81.7% held out**. The whole scorer — membership,
cadences, mode fingerprints, priors, seven hundred lines — was getting 72.7%
and 74.5%.

That is the most important number produced this session, and it was never
measured before. A clever system with no dumb baseline beside it cannot be
known to be working.

### D264. The first fix worked, and was wrong
Weighting the opening chord inside `occurrenceWeight` took the 150-song
benchmark from 76.0% to 81.3%. It also turned `Am Dm G C` — a textbook ii-V-I —
into A Aeolian, because `occurrenceWeight` multiplies into membership, tonic
evidence *and* the cadence weights: it did not add evidence, it bent the scale
everything else is measured on. At weight 40 the detector scored 78.3%, exactly
the trivial baseline, which is what convergence on a one-line heuristic looks
like from the inside.

A corpus win that breaks textbook harmony is a corpus win that has learned the
corpus. Reverted.

### D265. One flat term, competing on the cadences' own scale
`opensOnTonic: 2.4` is added once to a candidate whose tonic is the opening
chord, next to the cadence bonuses (authentic is 3.2) rather than multiplying
them. A real cadence still wins; the opening chord decides only songs where
nothing else does. Tuning 72.7% → 74.5%, held out 74.5% → 77.5%.

Two gates, each a bug found by a test the benchmark cannot express:

  - **Three distinct roots minimum.** `Am G` is honestly ambiguous between A
    Aeolian and G Ionian, and saying so is correct. With two chords the opening
    *is* the evidence, so the bonus would manufacture confidence out of the
    fact that a song has to start somewhere.
  - **`isSongStart`, not "first in the array".** `findAmbiguousSpans` scores
    sliding windows, and a window begins wherever it begins. Scoring that as an
    opening made every window look decided, and ambiguity detection went silent.

### D266. 78.7% was available and not taken
`opensOnTonic: 3.0` scores three more corpus songs and breaks the test that
flags a section reading as its own relative minor. That flag drives the
per-section key chips — surfacing where the app is unsure is a product
behaviour the corpus cannot see, and three songs is not worth it.

The detector still loses to the trivial baseline by four points. Closing that
is not a tuning problem, and no weight in this table will do it.

---

## Phase 57 — Maintenance, within the constraint the app is built on

### D267. Two of the four suggested feed-ins cannot exist here
The recommended shape — Sentry, a `/feedback` endpoint, fixtures, AI triage —
is sound advice for a normal web app. Two of the four are impossible in this
one, and not by oversight: the page is served with `connect-src 'none'` and
`form-action 'none'`, so the browser blocks every request it could make.

That is the promise the About page makes in as many words: *"it cannot send
your paste to us, because it cannot send anything anywhere."* Sentry needs to
POST events. A `/feedback` endpoint needs to POST a payload. Adding either
means relaxing the CSP, editing the About page, and retiring the only property
of this app that is hard to copy. That is a product decision and not one to
make quietly while implementing a maintenance ticket.

### D268. The report is built in the page and handed to the reader
Key detection is right about three quarters of the time, which means a quarter
of the time the reader is looking at a confident, colour-coded, fully-explained
analysis of the wrong key. The app has to be easy to contradict.

"Wrong?" sits next to the key. It builds a report, shows it in full, and copies
it. It does not send it — the reader does, however they like. Slower than an
endpoint, and it keeps the guarantee.

Two properties worth keeping:

  - **The sheet is reconstructed from the analysis, not taken from the
    textarea.** There is no code path from the pasted text into the report,
    which makes "no lyrics" a fact about the program rather than a claim about
    a regex.
  - **The payload is rendered before it is copied.** A report you cannot read
    is a report you should not be asked to send, and it lets the reader see for
    themselves that their words are not in it.

The report is emitted already shaped as a fixture file, so a report becomes a
test by being saved. A report that has to be transcribed is a report that
mostly does not become one.

### D269. `fixtures/` makes the backlog measurable
Each reported misdetection is a file with a status. `fixed` ones are regression
tests and fail if they break. `known-gap` ones do not fail the build — they are
counted, and the suite fails if one *starts passing* without being promoted,
because a gap that quietly closed is progress nobody notices and a next person
who believes it is still broken.

It earned this immediately: the first `known-gap` written was already fixed by
the `opensOnTonic` work an hour earlier, and the test said so.

Seeded with six: three regression tests, three still open.

---

## Phase 58 — The explanations learn four more languages

### D270. "Almost nothing changes" was a measurement, not a feeling
The chrome was fully translated and the switch was wired, and both were beside
the point: `lang-coverage.test.tsx` renders the app in English and in Spanish
and counts how many visible words differ. **15%.** The other 85% was chord
symbols and Roman numerals — which correctly never translate — and the
composed prose, which is most of what anyone reads.

Translating the part I was looking at and calling the feature done is the same
mistake twice in one session. The number now stands in the test suite so the
claim cannot be made again without evidence.

### D271. One composer, five phrasebooks
`compose.ts` decides which facts are worth mentioning and in what order —
musical judgement, identical in every language. A `Phrases` decides how to say
them, which is not. Every entry is a function rather than a template string,
because word order is the translator's decision and a `${}` in a fixed English
sentence takes it away: Japanese puts the verb last, Spanish and French agree
adjectives, and a phrasebook that could only fill blanks would produce five
English sentences wearing other vocabularies.

English was moved rather than rewritten, so the output is unchanged and the
tests that pinned it still pin it. **15% → 62%.**

### D272. `PROSE_LOCALES` is derived, not declared
It used to be the literal `['en']`, kept in step by hand with what the composer
could do. It now comes from the registry, so a language gains a phrasebook and
loses the "still in English" notice in the same commit, or neither.

### D273. The report was being rebuilt on every render
`ReportWrong` reconstructed the whole sheet and JSON-encoded it on every render
of the key band, to fill a `<pre>` that was not on screen. Cheap for eight
chords, not for a four-minute song — and it pushed four React tests past their
timeout, which is how it was found.

### D274. Twenty failures that were the machine, not the code
A full run went from 30s to 207s with 20 timeouts. Load average 86, 62MB free:
concurrent vitest, vite and headless-Chrome processes I had started. Nothing
was wrong with the code, and committing a "fix" for it would have been fixing
the wrong thing. Verified after the load fell: 396 passed, build 264ms.

---

## Phase 59 — Beta, a language button, and the last four English things

### D275. "Beta" belongs next to the name
The app is confidently wrong about the key roughly a quarter of the time, and
someone arriving from a shared link has no other way to know the confident
colours are a first draft. The badge sits beside the wordmark rather than in a
corner, because it is part of what the thing is called right now.

### D276. The language is not a view setting
It began inside the view menu, grouped with layout and colour as "how things
look". They are not the same: the others change how the same information is
drawn, and this one changes what language the app is written in. Someone who
cannot read the current language had to open an unlabelled menu to find the way
out of it — the one control that must not be nested.

It now sits between View and About, and the trigger shows the current language
in its own name (日本語, Español), so it identifies itself without depending on
the language you can already read.

### D277. The last four English things, found by asking rather than assuming
The composer spoke five languages and four things still did not:

  - **the chord headline** — the most prominent line in the panel, computed in
    `explain.ts` rather than the composer, which is exactly why it was missed
  - **the section line**, shown when a section modulates
  - **the song brief**, the first prose anyone reads
  - **the glossary**, which was worse than untranslated: it matches *words in
    the prose*, so once the composer stopped writing English its English terms
    matched nothing and every definition silently vanished in four languages

Two more surfaced on the way: `distanceWords` put "a semitone" inside four
translated sentences because every phrasebook called the same English helper,
and `describeAmbiguity` had its own four paragraphs.

**15% → 62% → 80%.** The remaining fifth is chord symbols, Roman numerals, note
letters and the reader's own section names, which correctly never change. The
test now fails below 70%, because a floor is the only thing that would have
caught any of this the first time.

### D278. Japanese needs its own word boundaries
`\b` is defined against ASCII word characters, so it never fires either side of
Japanese text and no glossary term would ever match. Japanese also has no
spaces to anchor on, so its pattern matches bare while the others keep `\b`.

---

## Phase 60 — Auth for an address that is no longer a secret

### D279. The shared password was right, and stops being right
Two secrets protected the app: a password, and a hostname that rotated on every
tunnel restart. Losing either cost nothing on its own. On `distonic.app` the
address stops being a secret, so the password becomes the entire defence — and
one shared password cannot be taken back from one person without taking it back
from everyone.

### D280. Invite codes, because this repo already solved it
`CAPABILITIES.md` says to copy `cel-scanner/celscan/beta.py` before exposing
anything, and it is right: one code per person, revocable individually, with a
label so you know whose it is a year later. Ported to Node rather than adopted
wholesale — harmony has no Python and no framework — but the model is theirs.

Cloudflare Access was the alternative and is genuinely stronger: real identity,
an audit log, enforced before a request reaches the mini. It was not taken for
two reasons. It puts Cloudflare in the identity path, learning who every user
is, which sits badly beside a front page promising the app cannot send anything
anywhere. And an email round-trip is heavy friction for "look at a chord
sheet". It remains a one-config addition if the calculus changes.

### D281. Four properties, each easy to get wrong
  - **Codes are stored hashed** (HMAC under a key kept out of git), so a copy
    of the database is not a set of keys. The plaintext prints once, at minting.
  - **The cookie is signed, not looked up** — no session table to grow — but
    the id behind it is re-checked against the database on every request, so
    revoking a code kills a live session on the next page load rather than
    whenever a cookie happens to lapse. Tested explicitly.
  - **Failures are rate limited per address.** Nine characters from a 28-word
    list is about 2^25: trivial at a few thousand guesses a second, out of
    reach at eight per fifteen minutes.
  - **Wrong code and rate-limited look identical** — same page, same status,
    same 400ms delay. Saying which one happened says whether they are close.

### D282. The gate is not part of the app
Submitting a code needs `form-action 'self'`, and the app must never have it:
its whole guarantee is that the page cannot send anything anywhere. The gate is
a separate response with a separate policy, so the door can take a key while
the room still cannot phone out.

### D283. The signing key was one commit from being public
`config/harmony.session.key` was not covered by any gitignore rule. `config/`
ignores `.env`, `*.json` and `*.p8` by name, and a new extension simply was not
on the list. Now `config/*.key`.

---

## Phase 61 — distonic.app

### D284. A named tunnel, and the machinery that came off with it
The quick tunnel minted a fresh `*.trycloudflare.com` hostname on every start,
and `sync/` had grown a small apparatus around that fact: scrape the log for
the hostname, write it to `logs/tunnel_url.txt`, read it back to tell anyone
what the address was. All of it existed to answer "what is it called today",
and all of it is gone. `tunnel_link.sh` now answers a better question — is it
up, and is it still shut?

### D285. The ingress names 8420 and must never name 8422
Two listeners: 8420 challenges, 8422 does not, because Tailscale is the lock on
that one. Putting 8422 in the tunnel's ingress would publish an
unauthenticated app to the internet on a domain people are being invited to.
Written down here because it is one line in a config file and entirely silent
if wrong. Verified after the switch: `/_control` returns nothing on the public
address and the full page on the tailnet one.

### D286. The first code was burnt before anyone used it
`FRET-TEMPO-84` was printed a dozen times while testing the gate end to end,
into terminal output that is not private. A credential that has been shown is
spent whether or not anyone was looking, so it was revoked and reissued rather
than shipped. The revoked row stays in the table — it is a record of what
happened, and `uses: 4` beside it is the test run.

---

## Phase 62 — Seven pieces of feedback, and a security review

### D287. The banner shows the key where you are looking
The chip showed the song's home key always, while the chord palette six pixels
to its right showed the *section's* — so on a song that modulates the two
disagreed in plain sight. The chip now follows the selected chord, in amber and
labelled "in this section", but only where the section genuinely modulates and
never over a manual override, which is a statement about the whole song.

### D288. A memo froze the brief in its first language
`summarise` reads the current locale internally, and the memo's dependencies
were `[chords, keys, moments]`. So the brief was computed once, in whatever
language happened to be first, and never again. A dependency you cannot see in
the call signature is one you have to remember, and I did not.

### D289. Music-stand mode needed the axis, not bigger boxes
Blocks are centred on positions along the pitch axis, and that axis is set by
the pane rather than by `scale` — so multiplying block width by 1.5 grew every
block into its neighbour while leaving them all in the same places. On a stand
the lane now takes 86% of the width instead of 55%: the panel is hidden and the
words matter less than chords readable from two metres. Lane 590 → 996, blocks
66 → 99 with room to spare, type 16px → 22px. Desk mode is untouched.

### D290. Seven chips became two, and 150 words became 56
`degree` restated the headline, `is` restated it for anything not diatonic, and
`tension` was a number out of a hundred nobody can act on. The headline said
"The supertonic — two minor of G Mixolydian" while the key sat in 18px green
directly above it. A secondary dominant produced six explanation points and a
hundred and fifty words, which is not an explanation, it is a wall — two show,
the rest on request.

### D291. Chord symbols in solfège, opt-in
Sheets are written `Am F G7` everywhere, so a player reading from paper needs
the app to agree with the paper: letters stay the default. But Spanish,
Portuguese and French *speak* chords in solfège, and a learner who thinks in
Do-Re-Mi reads `Lam7` faster. Offered as a choice, shown only in languages that
read notes as syllables. The root is renamed and the suffix is left alone —
ASCII accidentals inside a symbol, because `Fa♯m7b5` is two conventions in one
word.

### D292. The security review was right about the beacon, and I was wrong first
An external review found Cloudflare Web Analytics injected into the
authenticated page. My first check said no — because I used `curl` with no
browser headers, and Cloudflare only injects for browser-shaped requests. With
a real User-Agent it is there.

It is **inert**: Cloudflare did not rewrite the CSP, so `script-src 'self'`
stops it loading and `connect-src 'none'` would stop it reporting. It also
carries an SRI hash, which the review said it lacked. But it is a third-party
script tag inside a page whose front door promises the opposite, and it becomes
live the instant the CSP loosens. It has to go, and that is a zone setting.

### D293. My entropy comment was wrong by nine bits
The code space was 28 × 28 × 90 = 70,560 — **16.1 bits**, beside a comment
claiming 25. Per-address limiting reads as sufficient against that until you
notice it does nothing against a thousand addresses: at eight guesses per
address per fifteen minutes, a distributed attack exhausted a 16-bit space in
about two hours.

Three words from a 64-word list now: 2^24.5, about a month against the same
attack. And a **global brake** — a delay that climbs with the total failure
rate across every address, which is the thing per-IP limits cannot do.
Deliberately a delay and not a lockout: a hard global cut-off lets anyone lock
out every real invitee by failing a few hundred times, trading a guessing risk
for a denial-of-service one.

### D294. The rest of the review, taken as read
HSTS at the origin (two years, preload-eligible — `.app` is already preloaded
at the TLD, so this covers clients without the list). `no-store, private` on
every gate response, because a shared cache holding an authentication boundary
serves the gate to someone who is in, or the app to someone who is not.
`security.txt` in front of the gate, because a security contact reachable only
by invitation does not exist. A 200k-character cap on the paste box: the parser
survives anything, but surviving is not the same as doing it before the tab
freezes. And "delete every saved song", because the library kept what you
analysed and nobody was told — on a shared machine the next person sees what
the last one was learning.

---

## Phase 63 — French written in French, and a key name in two languages

### D295. The translations were English wearing other vocabularies
Reported as "too literal", and correct. The tell was *home*: it works in an
Anglophone method book and had become « la maison » — « retombant à la
maison », « l'accord de maison ». No French method writes that; it reads like a
children's book. French says la tonique, le repos, le point d'appui.

The same fault throughout. *The pull* became « la traction », which is
towing — French is l'attraction, or l'appel. « rien dans l'accord ne dit » is
a calque of "says". « la conclusion la plus forte que possède la tonalité » is
an English possessive in French clothing.

It is not a French problem. `casa` appears 16 times in Spanish and Portuguese
for the same reason, and **Japanese carried the literal English word "home" 18
times** — not a register failure, untranslated text.

### D296. A key name is half a sentence, and it was in English
`centreLabel` produced "F Ionian" and that string went everywhere: the key
chip, the palette heading, the brief, half the explanation sentences. So a
French reader got French prose with an English key name inside it — not a
translation with a gap so much as a sentence in two languages. `keyLabel` moves
both halves: the tonic through the solfège table, the mode through its own
name. `centreLabel` survives for tests and the benchmark, which compare strings
and must not move.

The same leak, three more times: `role.fn` put the raw domain value
`'subdominant'` into a French sentence; scale names arrived from `tonal` as "C
Major Pentatonic"; and the chord symbol inside the tonic-extension sentence
never went through `chordName`.

### D297. Picking French means French, chord names included
`solfegeChords` was a boolean defaulting to false. It is now `boolean | null`,
where null means *follow the language* — so choosing French gives `Lam7`, and
someone reading from a letter sheet can still say otherwise, which is then
remembered as an explicit choice rather than an absence of one.

### D298. Two English strings deleted rather than translated
`chordName` from `tonal` is "C major" in every language and sat beside the
symbol and the notes, which already said it. The composer's quality line said
the same thing again one line further down. Both gone: there was nothing to
translate them from, and they were duplication before they were anything else.

**85% of visible words now change with the language**, up from 80. What remains
is the reader's own section names, guitar tuning names, and the string letters
on the fretboard — conventions rather than English.

### D299. The keyboard is a picture of a piano, so it should press
Any key sounds, not only the lit ones — a note outside the chord is exactly the
one worth hearing against it.

---

## Phase 64 — Borrowing the register instead of inventing it

### D300. Translating is not the same as knowing the vocabulary
Two passes had already been made at the French. The first translated *home* as
« la maison », which no French method writes. The second fixed the word and
kept the English frame underneath — better vocabulary, same shape.

What was missing was not lexicon, it was the **cadre**. French harmony does not
describe a distance from a house. It describes a movement of **tension** and
**détente** around a **centre de gravité**:

  - tonique — le centre de gravité, la stabilité
  - sous-dominante — ce qui fait *sortir de la stabilité*; the jonction
    between rest and the dominant
  - dominante — « le degré de la tension », attracting toward the tonic
  - sensible — the note whose attraction toward the tonic makes the system work
  - résolution — SD → D → T

Every one of those is quoted from a French source, not composed by me. The
phrasebook header now names them, so the next person can check the register
against something rather than against taste.

Jazz terms verified in a French treatise rather than assumed: cadence parfaite,
cadence plagale, conduite des voix, dominante secondaire, substitution
tritonique, and *emprunt* as the verb — « en jazz on emprunte les accords aux
trois gammes mineures ».

### D301. The same is owed to the other three
Spanish and Portuguese carry `casa` sixteen times each, and Japanese still has
the literal English word *home* eighteen times. Doing to them what was just
done to French means reading their own pedagogy first — Spanish and Portuguese
have their own functional vocabulary, and Japanese popular-music theory borrows
so heavily from English that the right answer there may genuinely be katakana.
Not guessed at here.

---

## Phase 66 — Space Oddity, and three things it exposed

### D302. A chord squeezed onto a lyric line was lost twice
Reported from a real sheet: `G#  Far above the world`. The line reads as a
lyric because one token in five is a chord, so the chord was never emitted —
and worse, its symbol was printed *inside the lyric* of the chord before it:
"Here am I G# Far".

A leading chord is now rescued, but only when two signals agree: more than one
character, so a line opening "A day in the life" is not decapitated, and
separated by two or more spaces, which is how a sheet spaces a chord above its
words rather than how prose spaces two words. Both false positives are tested.

### D303. The app knew why F→Fm works and buried it
This is the one that matters, because explaining exactly this is what Distonic
is for. The analyser had every fact: borrowed from C Aeolian, Ab replacing A,
relationship `modal-interchange`. The reader saw none of it.

Three causes, all mine:

1. **Fixed ordering.** The generic role line came first, so `Fm` opened with
   "Built on the 4th note of C Ionian… that is what the numeral records: the
   scale degree, capitals for major…" — a lecture on notation — and reached
   "borrowed from C Aeolian" at point three.
2. **The two-point cap from Phase 62** then hid point three behind "more". I
   decluttered by truncating rather than by cutting what was worthless, so the
   answer went under the fold and the boilerplate stayed above it.
3. **Nothing said what it does.** Named, sourced and spelled is not explained.
   "Ab replaces A" and "this is the sound of the parallel minor's shadow" are
   different facts, and only the second is the reader's actual question.

Fixed by making the order follow interest — a chord that is not in the key
leads with why — by deleting two lectures that repeated verbatim on every
chord (how Roman numerals work; the modes bright to dark, both of which the
glossary already defines on hover), and by adding a `borrowEffect` line in all
five languages that says what the borrow does to the song.

The cap could then go to three, because with the boilerplate gone the first
three points are three different facts about *this* chord: what changed, where
it came from, what it does.

### D304. The brief needed a measure, not a corner
It had been squeezed into whatever width the key chip and the palette left
over, capped at 3.4rem and scrolling inside — a paragraph of prose in a gap,
which is neither readable nor ignorable. It is now its own full-width row in
the same band, clamped to two lines, expanding on click. It is read once, at
the start, so it earns a moment of real width and then gets out of the way.

## Phase 67 — deleting what was never wired up

### D305. Eight files that nothing referenced
`src/lib/entitlements.ts`, five one-shot bench scripts (`annot`, `descend`,
`ensemble`, `errors`, `scale-vs-tonic`) and two plan documents for features
that were never built.

The bench scripts were written during the Phase 56 key-detection investigation
to answer one question each. Every question they answered is recorded in the
decisions above, so the scripts were a slower path to a conclusion already
written down. `trivial.ts` and `validate.ts` stay: the dumb-baseline number is
the argument for the whole detector, and `validate.ts` gives a clean
before/after on both partitions, so both get run again.

The plan documents read as commitments. Neither was started, and if sync or
tuning detection is ever wanted the plan is worth writing from what is known
then rather than from what was guessed in Phase 46.

### D306. Two judgements kept out of the deletion
`entitlements.ts` held one thing that was not speculative, and it is a product
rule rather than a feature: **the paid boundary follows the architecture — what
runs entirely in the browser is free, what needs a server behind it is not.**
That line is explainable, which is most of whether people resent it, and it
falls out of the same property the whole project rests on. The local library
sits deliberately on the free side: charging for it would mean either billing
for something that runs on the user's own machine, or moving pasted sheets onto
a server, and the second is the one thing this project will not do.

The tunings plan held the argument for the feature: in any tuning other than
the selected one the neck answers a question nobody asked, and it does so
confidently. **That is worse than showing nothing, because it looks right** —
and the sheet usually states the tuning at the top already.

Both are recorded here because a deleted file is recoverable and an unrecorded
judgement is not. The files themselves are in the history at the commit before
this one.

## Phase 68 — the Japanese app was writing English

### D307. "home" was never translated, 18 times
`ja.phrases.ts` and the Japanese glossary carried the literal English word
*home* inside Japanese sentences — 「ここが home（帰る場所）です」 — everywhere
the tonic was described. Anyone choosing 日本語 read English in the middle of
their own language, in the sentences that matter most.

The fix is not a word swap. Japanese theory writing does not use a spatial
metaphor for the tonic at all: the axis is **安定 / 緊張 / 解決** — stability,
tension, resolution — and the tonic is where things 着地する. So the register
decides the word. Level 1 is plain and says 中心; levels 2 and 3 are technical
and say トニック, which the file already used for every other function name.
`headlinePlain` says 安定の中心, and the cadence lines now say
ドミナントがトニックに着地する, which is how the sources put it.

Same lesson as the French pass: the vocabulary comes from the language's own
pedagogy, not from translating the English metaphor.

### D308. The leak scan stepped around the place the leak was
`language.test.tsx` strips `[data-prose]` before looking for English, on the
grounds that composed prose was English in every locale until each language had
a composer. All five have had one for phases. The exclusion outlived its reason
and hid this defect for four phases.

The scan now also reads prose, per locale — and immediately found a second
defect it was not looking for: `interest.ts` builds the brief's "worth a second
look" reasons as English sentences, and every phrasebook interpolates them
verbatim. That is analysis producing prose, which is the one thing the
facts/composer split exists to prevent.

It is a real defect and not this one, so it is recorded as work item 12 and
**locked rather than excluded**: the test asserts the leak set is exactly
`['dominant']`. A new leak fails immediately, and the day item 12 lands this
test fails too and asks to be tightened to `[]`. Excluding it is what hid the
Japanese defect; a lock that expires loudly is the version of that with a
deadline.

### D309. The plists were bootstrapped from the repo, not symlinked
Every other module in this repo symlinks its plist into
`~/Library/LaunchAgents/`; harmony's two were bootstrapped straight from
`config/launchd/`. The review filed this as a convention gap, which undersold
it: launchd only auto-loads from the LaunchAgents directories, so two jobs that
were absent from there would not have come back at the next login. The site
was one reboot from being down with nothing reporting it — the monitoring
watches the jobs, and a job that was never loaded has no transition to alert on.

Both are now symlinks. The running jobs were deliberately not restarted:
creating the link is enough for the next login, and `launchctl print` still
naming the repo path is harmless because the symlink resolves to that same
file. Rebootstrapping would have taken the public site down to fix something
that is not broken while the machine stays up.

Validated both ways per CAPABILITIES — `plutil -lint` and `plistlib.load` —
through the symlink rather than the target, since the link is what launchd
will read.

### D310. The tunnel wrapper waited for the origin and then gave up waiting
`run_tunnel.sh` polled the origin sixty times and then started the tunnel
regardless. A dead origin therefore produced a running job, an exit code of 0,
and distonic.app serving 502s under its own domain name — up, monitored, and
delivering nothing. That is `reference-lifeos-silent-failures` again, in the
one component whose whole job is to be reachable.

Two failures now exist where there were none. If the origin never answers, the
tunnel is not started at all and the wrapper exits 1 after 48s. If the tunnel
starts but `https://distonic.app/` does not come back 401 within a minute, the
wrapper kills it and exits 1. Both are non-zero, which is all the existing
watchdog needs: `KeepAlive` retries on a 10s throttle and the transition is
what gets reported.

401 is the entire test, deliberately. It goes out to Cloudflare and back in
through the tunnel, so it exercises DNS, the tunnel, the origin and the gate in
one request — and only a healthy origin can produce it. A 200 would mean the
gate had disappeared; a 502 means the tunnel is up against nothing.

The cost is that `exec` had to become a background process and a `wait`, which
means the wrapper now has to forward SIGTERM itself — `exec` was doing that for
free. Without the trap, stopping the job would leave cloudflared running and
the next start would find the tunnel name already claimed.

Both paths were then measured against the live system. With the app job booted
out, the wrapper logged `origin http://127.0.0.1:8420 never answered — not
starting the tunnel` 48s after start, exited 1, and launchd recorded status 1
and restarted it on the throttle — a transition, which is what the watchdog
reads. Restored, the wrapper logged `https://distonic.app/ answering 401 — live
and gated` 3s after starting the tunnel. Total downtime about 100 seconds.

**This covered startup only** until D349 added the steady-state watch below.

### D311. A second door out of the report dialog
"Copy report" put the payload on the clipboard and left the reader to find
somewhere to put it. A `mailto:` opens their mail client with the subject and
the payload already in it.

It is allowed to exist because it is not a network request: the browser hands
the URL to whatever the machine registered for mail, and the page does nothing.
`connect-src 'none'` is untouched, and so is the CSP.

What it *could* have cost is D32 — no URL ever carries a pasted sheet, because
a URL is how text escapes into history and into wherever it is pasted next.
A mailto body is a URL. It is safe here only because `chordsOnly()` rebuilds
the sheet from the analysis rather than reading the textarea, so there is no
path from what was pasted into what is sent. That was already true; it is now
asserted, with lorem ipsum pasted and the URL checked for every word of it.

**No recipient.** The app publishes no email address — the security contact is
a GitHub advisory URL — and putting a private one into a page every invite
holder can read is a decision for whoever owns the address, not a detail of
this button. The client opens with the payload and the reader chooses where it
goes.

Copy stays primary, and not only out of caution: mail clients truncate long
`mailto:` bodies silently, and a four-minute song is long enough for that.

## Phase 69 — the scorer stopped arguing with the first chord

### D312. A weight became a threshold
`TUNING.opensOnTonic` gave a candidate 2.4 points for being the chord the song
opens on. It is deleted, along with both gates that decided when it applied.

The reason it had to go is in the numbers it lost to. "The first chord is the
key" — one line, no scoring at all — reached 81.7% held out. The whole scorer,
with membership, cadences, mode fingerprints and priors, reached 77.5%, and
coordinate descent over every weight in the table topped out at 78.9%. As a
weight the opening chord argued with the cadence terms on their own scale and
lost most of the arguments it should have won, and no value of that weight was
ever going to fix it.

As a threshold it does not argue. Above `trustDetector` (0.90) the scorer keeps
its answer; below it the first chord decides, by promoting the best-scoring
candidate rooted there. **74.5% -> 84.9% held out, 72.7% -> 79.8% on tuning.**
The capability measure across the whole corpus goes 76.7% -> 88.0%.

0.90 is high deliberately: the modal readings the tests pin — `E5 F5 G5` as E
Phrygian among them — all score at confidence 1.00, so they never reach this
code.

Removing the bonus costs about 0.2pp against keeping both, because the bonus
was doing real work in a few songs. A tuning constant and two special cases for
0.2pp is the trade this was for.

### D313. The guard the books paid for
Eight of the forty Beatles fixtures turn on relative-minor ambiguity, and
Pollack describes *The Long and Winding Road* as "opening on the relative
minor" — the song is in Eb and starts on Cm. That is the one shape where the
first chord is a trap rather than a clue, and the corpus work would not have
found it: the song is not in RS200 or in Billboard, and none of the eight carry
chord data.

So: a song that opens on a minor chord whose relative major the scorer has
already chosen keeps the scorer's answer. Worth +0.4pp held out on its own,
breaking nothing.

It also closed a misdetection reported two days ago and still open —
`Gm7 C7 F7 Bb` read as G Aeolian when it is a ii-V-I into Bb. That fixture was
filed from the app's own report button, marked `known-gap`, and the suite
promoted it to `fixed` by failing until it was. Nobody connected it to the
Beatles reading; the guard fixes both because they are the same shape.

**Seven of the eight remain unverified.** They have no chord data, so the claim
that the prior does not regress them rests on one measured song (*Yesterday*:
detector said Bb at 0.51, the prior says F, Pollack says F) and on Pollack's
own description of the eighth. That is worth saying plainly rather than
implying forty songs were tested.

## Phase 70 — the modulation bar could not be raised

### D314. The approved fix did not survive being measured
The plan was one constant: 10.8% of corpus songs modulate, the detector flags
about 1.4 sections per song, so raise `MODULATION_MARGIN` until the flag rate
approaches the base rate. The acceptance was ≤0.3 flags per song **with no loss
on the 95 annotated modulating songs**.

Swept, those two clauses turn out to be incompatible:

| margin | flags/song | recall on the 95 | precision |
|--------|-----------|------------------|-----------|
| 0.10 (ships) | 1.38 | 94% | 18% |
| 0.20 | 0.81 | 87% | 25% |
| 0.30 | 0.59 | 82% | 31% |
| 0.40 | 0.43 | 74% | 38% |
| 0.50 | 0.33 | 68% | 43% |

The margin only reaches the target by refusing to flag real modulations. This
is what the comment above the constant already said and what the sweep now
proves: **C and G share six of seven notes, so a section that leans toward the
dominant outscores home without anything having changed, and no score margin
separates leaning from arriving.**

Two better signals were tried and neither paid. Requiring the new tonic to be
asserted at a section edge moved the rate 1.38 → 1.37, because with any
sectioning the new tonic lands on an edge by chance. Requiring arrival at the
section *end* plus two or more chords rooted there reached 0.41 flags per song
at 78% recall — better, and still nowhere near both clauses at once. Both were
reverted rather than left in: complexity that does not pay is worse than the
number it failed to fix.

**So the constant is unchanged and the amber chip stays as wrong as it was.**
"Leave it alone" was a permitted outcome and this is one. The real fix is a
different signal — a cadence into the new tonic, at a real section boundary —
which is a piece of work, not a threshold.

### D315. What did ship: the number is now gated
`bench/capabilities.ts` gains a Modulation line: flags per song, ceiling 1.5,
with the recall on annotated modulating songs printed beside it. It exists to
stop the rate getting worse silently, not to claim it is good.

It sections songs in fixed 8-chord chunks and never on the annotated key
changes. The first version of this measurement split sections *on the
annotation*, which makes a song that never modulates impossible to flag: it
reported 0.14 flags per song and 100% precision, both meaningless. Recorded
because the mistake is invisible in the output — the numbers simply look
excellent.

## Phase 71 — the Space Oddity fix had fixed one case out of six

### D316. The gap is the signal, not the position or the length
Reported again: chords still sitting inside the words. D302 had claimed this
fixed. It had fixed exactly one shape.

That first version took a *leading* chord, at most one, and refused symbols of
a single character so that a line opening "A day in the life" was not
decapitated. Measured against the shapes a real sheet contains, five were still
broken:

| shape | before | after |
|---|---|---|
| `Fmaj7  lorem ipsum` | rescued | rescued |
| `lorem ipsum  Em` (end of line) | lost, printed in the words | rescued |
| `lorem  Am  ipsum` (middle) | lost, printed in the words | rescued |
| `C  lorem  Em` (both) | **both** lost | both rescued |
| `Fmaj7  Em  lorem` (two) | first only | both |
| `C  lorem ipsum` (single letter) | lost, printed in the words | rescued |

The last row is the one that mattered most: the length guard dropped `C`, `D`,
`E`, `F` and `G` — the commonest chords there are — which is why the report came
back after the fix.

The signal that separates a chord from a word is neither where it sits nor how
long it is. **It is the gap.** A sheet spaces a chord away from the words it
sits over, so a chord token is one flanked by two or more spaces, or by the
ends of the line, on both sides. Prose is not spaced that way, so "A day in the
life" keeps its A — one space after it is not a gap — and `Am,` stays a word,
because the symbol has to validate exactly, punctuation included.

Chords are blanked out of the lyric in place rather than cut out. `lyricFragment`
finds the words under a chord by counting characters, so closing the gap would
slide every word left of where it is actually sung.

### D317. The test for it contained real lyrics
The Phase 66 test asserted against four lines of Space Oddity and a Beatles
line. This module's first rule is that no song lyrics live in it, and the
guardrail that enforces it reads `fixtures/` and `samples.ts` — not the test
files. Rewritten in placeholder text. The rule was right and the enforcement
had a hole in it; the hole is worth knowing about, since it is the reason a
year of careful fixture discipline sat next to a test file that broke the rule
outright.

## Phase 72 — the brief stopped speaking English to everyone

### D318. `interest.ts` was writing prose
`reasonFor()` returned English sentences — `secondary dominant of six minor`,
`vi borrowed from C Ionian` — and every phrasebook interpolated them verbatim.
The Japanese brief read `A7（secondary dominant of six minor）`. Analysis
producing prose is the single thing the facts/composer split exists to prevent,
and this was the analyser doing it in the most prominent paragraph on the page.

`Moment.reason` is now a nine-member discriminated union and each phrasebook
renders it. The split it should always have obeyed: `interest.ts` decides *what*
is interesting, the phrasebook decides how to say it.

Roman numerals travel — `V/vi` is `V/vi` in all five languages — so only
English speaks them aloud, and `spokenNumeral` moved into `en.phrases.ts` where
it belongs. The other four leave the numeral as written, which is what a
musician reading any of those languages sees on a chart anyway.

Two consumers were leaking the same English and are fixed by the same change:
the moment rail rendered `m.reason` straight into the DOM, and `summary.ts`
decided whether to drop an ambiguous moment with `/sits in two keys/.test()` —
a regex against English prose, which would have broken silently the moment
anything was translated.

### D319. The lock worked exactly as it was built to
`language.test.tsx` asserted the leak set was *exactly* `['dominant']` rather
than excluding the region. It failed the moment this was fixed, which is what
made the tightening to `[]` unavoidable rather than optional. The four
per-locale prose scans now pass at zero.

The interest tests were matching English substrings — `expect(a7.reason).toContain('secondary dominant')` — which is precisely how the
defect survived. They assert on `reason.kind` now, plus one test that renders
the same fact through English, French and Japanese.

## Phase 73 — what the books could and could not be asked

### D320. The four books are readable, and one cross-check idea is dead
`pandoc` for the three EPUBs and `pdftotext` for the PDF; 3.7M characters
across Pedler, Doll, Nobile and Rooksby. The 101MB Pedler file is mostly page
images and yielded its 1.5M characters intact.

Phase 3's premise was that Pedler could act as a second analyst against Pollack
on the forty Beatles fixtures. He mentions 37 of the 40 and states a key 277
times, so it looks like pattern-matching. It is not.

Proximity matching gave 22 disagreements out of 40; restricting to the same
sentence gave 11 out of the 20 that had one. Reading three of those ends it:
*Yesterday* names the key the song was **conceived** in, not the record's;
*Hey Jude*'s sentence gives the key of **another song** being compared to it;
*Something*'s is the key its **bridge modulates to**. Three disagreements
sampled, three different category errors, none of them an actual disagreement
with Pollack.

The asymmetry is the useful part: **agreement is evidence and disagreement is
not.** Agreeing by accident is about a 1-in-24 event per song, so the 9
same-sentence agreements corroborate Pollack; the 11 disagreements say nothing
until someone reads them. Phase 3 therefore needs reading rather than matching,
by something that can tell four things apart when a sentence says "the key of
X" — the song's, a section's, the one it was written in, and another song's.

Recorded because the cheap version was tried, produced a confident-looking
table of 22 disagreements, and every one of them checked so far is wrong. A
number that looks like a finding is the most expensive kind of mistake here.

### D321. Eight `why` gaps are four facts and one open question
The corpus uses 17 of 19 `why` values; eight name something the analyser cannot
say, because the label is a gesture across chords rather than a property of one.
Checked against the code rather than assumed, `plagal_return` was never a gap —
`phraseEnd` already carries `approach: 'plagal'` and every phrasebook says it.

The remaining seven collapse to four facts: a deceptive cadence (covering
`cadential_avoidance` and `deceptive_resolution`), a bass line (covering both
directions), a pedal point, and a chromatic approach. Three of those four need
the same thing the analyser has never had — **a pass over consecutive chords
rather than one chord at a time** — so writing it once buys three of them.

`blues_inflection` is the exception and stays open: separating a blues bVII/IV
from a Mixolydian borrowing is a judgement about idiom, not about intervals, and
a rule that is wrong half the time is the amber modulation chip again. Sized in
the phase-65 plan as work item 11, not approved.

### D322. The report has somewhere to go
The `mailto:` shipped with no recipient, because the app publishes no address
and choosing one on the owner's behalf is not a button's decision. It now
addresses `reports@example.invalid`.

An alias rather than a mailbox, and deliberately so: the address is *published
by being here* — anyone holding an invite can read the page source — so the
property that matters is revocability, not convenience. If it ever attracts
anything unwanted it can be switched off on its own, without changing an
address anybody real depends on.

The test pins the exact recipient rather than merely asserting one exists, so
swapping in a personal mailbox has to break a test before it can reach a
reader.

### D323. The beacon acceptance was aimed at the wrong page
Work item 10's proof was "curl with a browser User-Agent, expect 519 bytes not
1824". Measured, that cannot show anything: Cloudflare injects Web Analytics
into `200` HTML responses, and the front door of this site is a `401`. The gate
page came back 2888 bytes with no `cloudflareinsights` in it, with and without
a browser User-Agent, both before the setting was changed and after.

The beacon was only ever on the authenticated app page, and that page cannot be
fetched without a live code — they are stored hashed, so no session exists to
borrow. Recorded so the next person does not read a clean gate page as proof of
anything. The check that works is the browser: sign in, DevTools, Network,
filter `insights`, expect nothing.

Our own HTML has never referenced the beacon — confirmed against the origin on
8422, which Cloudflare never touches. It was always an injection, never
something this repo asked for.

## Phase 74 — three things the prose was saying that it should not

### D324. The brief was counting chords nobody counts
`Down in a Hole` read "built from 9 chords out of 174". The 9 is the fact — how
many distinct chords the song uses. The 174 is how many chord *events* the
sheet contains, which is a property of how long the song is and how the
transcriber wrote out the repeats. Nobody wonders about it, and putting a
number in a sentence implies it means something.

`briefStructure` lost the parameter rather than stopping at printing it, so
there is nothing left to print by accident. "Built from 9 chords" already reads
as nine different ones.

### D325. The tool was showing its own arithmetic
An ambiguous stretch said the two readings "are within 0.3% of each other".
That is the scorer's margin — an artefact of how candidates are ranked, on a
scale nobody outside the code has any way to interpret. 0.3% sounds precise and
tells the reader nothing; worse, it points at a model where the sentence should
be pointing at the music.

It now says neither reading is the better one, which is the same claim without
the false precision. `gapPct` is gone from the phrasebook contract and from
`describeAmbiguity`, so it cannot come back through a different sentence. The
terse expert line dropped it too — being brief is not a licence to expose
internals.

The scored breakdown under the key chip stays. That is a control someone opens
deliberately to see the working, which is a different thing from prose
volunteering a percentage at a reader who asked about a chord.

### D326. The neck showed a scale and never said what to do with it
The key layer lit up seven notes and named them. For a player who was never
formally taught — which is who this is for — that answers "what fits" and
leaves "what do I play" to be inferred from a diagram.

It now names the pentatonic and, more usefully, the two notes it leaves out:
not wrong notes, the two that pull hardest, worth landing on by choice rather
than by accident.

**The catch is the part worth having.** In every mode except Ionian and
Aeolian, one of the two notes the pentatonic drops is the note that defines the
mode — Mixolydian's flat seventh, Dorian's natural sixth, Lydian's sharp
fourth, Phrygian's flat second. Play the safe shape over a Mixolydian vamp and
you sound like nothing in particular, which is worse than a wrong note because
it is not obviously wrong. So the advice says so, by name, and only when the
pentatonic actually loses it.

Found by writing a test that asserted the opposite — that Mixolydian's flat
seventh would survive into the pentatonic. It does not, and the failing test was
right about the music where the code and the comment were both wrong.

### D327. The brief listed sections instead of naming the shape
`Down in a Hole` read "Verse, chorus, verse, chorus, bridge and chorus". That
is every section the song has, in order, with only *consecutive* repeats
collapsed — so any song built the ordinary way reads as a stutter.

The reader wants the shape, not the running order: "Verse, chorus and bridge".
`distinct` was already computed and already passed, being the same names in
first-appearance order without the repeats; the sentence was simply reading the
wrong one of the two. The contract now says which is which and why, because the
mistake is easy to make again from the parameter names alone.

`order` is still what tells a one-section fragment from a song, so it stays.

### D328. The key layer looked like nothing was lit
Scale tones draw at `#1a1f29` on a `#0b0d12` board — almost into the wood. That
is deliberate against a chord: the shape is the subject and context competing
with it is noise.

The key layer has no shape to compete with. The scale *is* the answer there,
and the same treatment made the neck read as one root and fifteen frets of
nothing, which is what was reported.

`scaleProminent` lifts them onto the key's own colour: swatch fill, swatch
stroke, brighter label, a touch larger. The tonic still draws as a filled
square, so raising the scale does not cost the one thing anchoring it — a scale
across fifteen frets with nothing anchoring it is a grid, not a key.

Pinned by tests rather than by a screenshot: the machine that serves this is
headless, and an assertion about which colour a dot carries survives a redesign
of the panel around it.

## Phase 75 — encrypted library sync

### D329. Two earlier decisions stop holding in full, and this is where it is said
**D32** said `localStorage` is the whole persistence story and nothing else
reads it. **D59** said Distonic serves static files — no API, no database, no
writes. Both were true and both were load-bearing: they are why a stranger
finding the URL could only look at a chord diagram, and why the About page
could say the app cannot send anything anywhere.

Sync needs a request, a route and a table. Rather than rewrite history, this
entry records the boundary. ADR-010 holds the decision; `docs/plans/phase-67-sync.md`
holds the design. The parts of D32 and D59 that survive are the parts that
mattered: pasted content still never reaches the server in a form the server
can read, there are still no permalinks, and a browser that has not turned
sync on is served a policy under which the page still cannot make a network
request at all — not as a promise, as before, but as the same CSP line it has
always had.

**D282 is extended, not touched.** Turning sync on is a server page with the
gate's policy, reached by a link, for the same reason the gate is one: the
app cannot `fetch` to enable the thing that lets it `fetch`.

### D330. The server had no tests, because nothing could import it
`serve.mjs` called `.listen()` at module top level, so the only way to reach
the handler from a test was to bind the production ports. The handler and the
policies it chooses between now live in `app.mjs`, which listens on nothing;
`serve.mjs` is thirty lines that bind two ports. The split is mechanical — a
script moved the text — and was proven behaviour-preserving before anything
was added: HEAD's server and the split one, side by side on ephemeral ports
against one temp database, answered seventeen request pairs across both
listeners identically, headers and bodies, date excluded.

The first two attempts at that proof reported zero differences and were both
wrong. In zsh, `path` is `PATH`, so `for path in …` emptied the search path
and compared empty strings; and an unquoted `$pair` does not word-split, so
the second attempt sent every request to a malformed URL. Both were caught
only because the harness asserted the old server had *answered*, not merely
that the answers matched. A verification that cannot fail on its own defects
is not one; the guard stays.

### D331. Sync on the wire
Two routes and two pages, on the gated listener only. The tailnet listener has
no cookie to read and therefore no library to attach anything to, so there
`/sync*` is a 404, asserted.

**The policy is chosen per response, from the cookie, before a byte is
written** — a document request carries cookies and nothing else the page
controls, which is the whole reason it is a cookie. `SYNC_CSP` is derived from
`CSP` by one substitution and the server refuses to start if the substitution
stops matching: silently serving `'none'` to sync users would look like sync
being broken, and silently serving `'self'` to everyone would break the front
page's word. The tests assert the two policies differ in that word and nothing
else.

The sync cookie is `sync.<id>.<expiry>` signed under the existing key — the
access cookie's shape with a purpose prefix, so one can never be read as the
other (tested by trying). No token secret in the table; the row is the
revocation and it is checked on every request, so revoking a browser takes
effect on its next request rather than when its cookie lapses. `last_seen` is
written at most hourly, because every asset request carries the cookie and
"seen today" is all anyone reads back.

Turning sync on is a server page with the gate's policy, for the reason the
gate is one: the app cannot fetch to enable the thing that lets it fetch. The
token's label is a browser family — "Safari on iPhone" — never the user-agent
string, which is a fingerprint nobody asked us to keep.

Writes need `If-Match`, the octet-stream content type, and a custom header a
cross-site form cannot set; with no CORS headers on the server, a credentialed
cross-origin fetch never leaves the browser, and that header is the whole
CSRF defence. The precondition is one UPDATE whose WHERE is the version, so
two browsers racing cannot both win. Two mebibytes, enforced by destroying the
stream, with nothing stored past the cap — tested with the cap plus one byte
and with the cap exactly.

**A lapsed subscription can still read.** It cannot write. You can always get
your own data back; you just cannot keep putting more in. `ungrant` revokes
every one of a person's tokens and keeps the blob; `sync-purge` is the
separate, deliberate step that deletes it.

The live server is unaffected until it is restarted: it loaded the old code at
start, and the schema migration is additive and runs on the next open of the
database. Neither has happened. That restart is the Safety STOP.

### D332. The envelope, and what a wrong guess costs
AES-256-GCM under a random data key K. K is wrapped twice — under a key derived
from the passphrase by PBKDF2-SHA256 at 600,000 rounds, and under a recovery
key of 32 random bytes shown once as 52 base32 characters — so recovery works
without the server holding anything, and a later passphrase change could
re-wrap K without touching the library. K has to be extractable to be wrapped,
so it is generated, wrapped, discarded; the K that encrypts anything, on every
device including the one that made it, is the unwrapped copy the browser will
use and will not hand out.

**The header is in the AAD.** Version, KDF parameters, both wrapped keys and
the encoding are authenticated with the ciphertext, so lowering the iteration
count or swapping a wrapped key is a tamper that fails to open, not a weaker
envelope that opens. Tested by flipping one bit in each. A floor of 100,000
rounds is enforced on read as well — not against tampering, which the AAD
already catches, but against ourselves ever shipping a weak default, and it is
where the tests run so a case costs a tenth of a second rather than a minute.

The plaintext is deflated before encryption. Measured in Phase 0: a thousand
forty-line sheets is 3.4 MiB as JSON, over the server's cap; synthetic data
compresses 58× and real lyrics will not, so 4× is the planning figure until a
real export is measured. Inflation stops at 16 MiB and calls anything larger a
bad blob — nobody without K can build a bomb, and the cap costs a line.

Passphrases are NFKC-normalised before derivation, so "café" typed on a Mac
and "café" typed on a phone are the same passphrase. Wrong passphrase and
tampered ciphertext are the same GCM failure underneath; they are reported as
different kinds because the reader needs to do different things about them.

### D333. Last write wins, tombstones, and what "delete everything" now means
Per song and per note, the copy with the later `updatedAt` wins outright; ties
go to the local side so a device never silently loses its own newest edit.
`StoredSong` gains `updatedAt`, set on every write and read as `savedAt` for
anything saved before it existed. No CRDT, no per-field merge — one person's
library across their own devices needs neither.

Tombstones are recorded on every delete, whether or not sync is on, because a
deletion made before enabling sync still has to beat the copy on the other
device. They expire after ninety days, by which time every device that syncs
has applied them.

**`forgetEverything` now tombstones every song and note it removes.** With sync
on, "delete every saved song" would otherwise mean "delete every saved song
until the next pull", which is not what the words say. The Phase 3 screen has
to say so before the button. Flagged for the owner as the one semantic change
to an existing control.

### D334. Fail closed, as five tests rather than a sentence
`syncOnce` writes the local library at most once, and only after a decrypt and
a merge both succeeded. The tests hand it a store that records every write and
a server that can be told to fail in each way — network down, 5xx, lapsed,
push refused, push too large — and assert the store was never written and is
byte-identical afterwards. A blob this device's key cannot open changes nothing
and becomes a conflict for the person, and nothing is pushed over it. A `412`
pulls and merges again, three times, then stops: never a blind overwrite. The
state machine is a pure reducer so every transition is a test with no network
in it. There are no timers; triggers are the caller's.

`guardrails.test.ts` stops banning `fetch(` in all of `src/` and instead
permits it in `src/lib/sync/` alone, where it also asserts that the only
destination ever written is the literal `/sync` and that no file there spells
a scheme or constructs a URL. The ban was a product decision made as a test.
So is its narrowing, and it is narrower than the ban was broad.

### D335. A marker the page can read, beside the cookie it cannot
The sync cookie is HttpOnly, which is right — script should never hold the
token — and it leaves the app unable to tell whether sync is on except by
attempting a request that `connect-src 'none'` would block, logging a policy
violation on every free-tier page load for nothing. So the server sets a
second cookie beside it, `distonic_sync_on=1`, carrying no secret. Its
presence means "try"; the server still decides on every request. It is set
and cleared with the real one, and cleared on any page load where the real one
turns out to be invalid — so a browser whose token was revoked from `make`
stops trying on its next visit rather than showing "offline" forever. Tested
both ways, including that a free-tier browser gets no `Set-Cookie` at all.

### D336. The six surfaces, and the one the free tier sees
For a browser without sync the library panel gains one sentence and a link —
*This library lives in this browser only. Turn on sync* — and nothing else:
no button, no dialog, no state, no request. A test renders the panel and
asserts exactly that, in English and in French.

With sync on, the same place shows one of seven states in plain words —
synced, syncing, not synced, offline, lapsed, and two kinds of conflict — with
the three verbs beside it: sync now, forget the passphrase on this device,
turn sync off. The passphrase dialog says before the field that a lost
passphrase cannot be recovered; the recovery key is shown once and the
continue button waits for a checkbox, because the one thing that screen must
not allow is dismissing the only copy of the key with a reflex click. The
unlock dialog takes the passphrase or the recovery key. "Delete every saved
song" now says it will sync the deletion to your other devices. The About page
gains a section saying exactly what sync changes, and the paragraph above it
gains one sentence pointing to it. Thirty-eight chrome keys, five languages
each, forced by the closed record.

### D337. The hook read yesterday's state and refused to start
`confirmCreated` dispatched `unlocked` and ran the loop on the next line. The
ref it read had been set during render, so it still said `needs-passphrase`,
and the loop — correctly — refused to run without a key. The recovery key
rendered, the checkbox gated the button, and nothing was ever pushed. The
enable-flow test found it: it asserts the fake server holds version 1 after
continue, and it held nothing.

The loop now takes the state it starts from and sets the ref synchronously,
in every path that transitions and runs in the same tick. A React ref updated
in render is a snapshot of the last render; anything that changes state and
acts on it before the next one has to carry the new state by hand.

The IndexedDB key store is still untested — jsdom has none — and is first
exercised on real devices in Phase 4. Everything else in the enable flow runs
against the real crypto at the real iteration count, which is why that one
test is allowed twenty seconds.

### D338. Deployed, and what the wire said afterwards
One `launchctl kickstart -k` on 2026-09-10 at 13:08. The server that had run
since September 8 was replaced by the one carrying three phases of sync work;
the database migrated on open — one column, two tables, all additive.

Read back from the wire rather than assumed: the public front door is still a
401 gate; `/sync/enable` with no cookie is the gate; `/sync` with no sync
cookie answers `403 {"state":"no-token"}`, which is the API and not the
fallback; `/sync` on the tailnet listener is 404; the tailnet policy is still
`connect-src 'none'`; `security.txt` carries the per-browser sentence. The
owner's code is granted through 2027-09-10 and no browser has turned sync on
yet. The tunnel reports live and gated.

Between the Phase 3 commit and this restart, the free-tier line and its *Turn
on sync* link were live for about an hour against a server that answered the
link with the SPA fallback — the pre-commit hook rebuilds `dist/`, and the
server reads `dist/` from disk. Harmless, and named rather than skipped,
because "the build is the deploy" is a property of this setup worth knowing
before the next client change.

`bench/capabilities.ts` now starts the real handler on an ephemeral port and
reads the policy off the wire: every free-tier response must carry
`connect-src 'none'`, and a sync-enabled one must differ from it by exactly
one directive. The brief, the README, the root `CLAUDE.md` and
`CAPABILITIES.md` say the per-browser version, per plan §8 — the last three
places the old sentence lived.

**Still to come from the owner:** the two-device script and the IndexedDB key
store's first real run. Recorded here when it has happened, not before.

## Phase 76 — what the first real use of sync asked for

### D339. One name, one song
The library kept every analysis — a re-paste, a corrected chord, a second
transcription — and showed each as its own row, so three saves of one song
read as three songs. `groupBySong` had existed in `storage.ts` since versions
were introduced and the panel never called it.

The panel now shows one row per *name*: versions fold under the newest with a
count, opening goes to the newest, and rename and delete apply to every
version, so a song cannot be half-renamed into two rows. Name is the primary
identity for display, not the chord fingerprint: two sheets that happen to
share four chords under different titles are two songs to the person looking
at the list, whatever the fingerprint says — the fingerprint only folds
entries with no usable name.

Nothing that would create a twin is allowed to. Renaming onto a name the
library already has joins that song; a new analysis whose title matches an
existing song joins it too. Nothing is deleted by any of this; every version
stays reachable under its song.

### D340. Coming back from turning sync on
The enable page sent people back to `/` — the paste box — with no sign of
where their songs had gone or what to do next. The hook now lives in the
library panel, which opens itself and puts up the passphrase dialog when sync
is on and this device has no key; the dialog appears once and a cancel does
not bring it straight back. The enable page says this will happen before the
button. The panel's tools became two labelled sections with real buttons —
*Sync* first, with a status dot and one primary action, then *Library file*
with Export, Import and Delete all — in place of one line of tiny links with
the sync sentence squeezed under it.

### D341. Two asks that change the design, stopped rather than built
*Recovery by email* collides with the product's central sentence: a server
that can restore access to encrypted data without the passphrase is a server
that holds the key. The honest choice is between emailing the recovery key
to the person at setup (their mailbox holds it, not our database; needs
outbound mail, which this repo has never sent), escrowing the key on the
server (the end of "cannot read it"), or better copy. *Billing* is a phase of
its own with choices in it — Stripe versus a merchant of record for tax, a
one-year pass versus a subscription, the currency. Both are laid out with a
recommendation in plan §11 and wait for the owner. The current no-recovery
copy is alarming because it is true and unexplained; it will lead with the
recovery key whichever way the decision goes.

### D342. Passwordless: the recovery key is the credential
Sync no longer asks for a passphrase. At setup a random data key is made on
the device and kept there; the recovery key that wraps it is shown once, and
the setup screen offers to email it — through the person's own mail client,
addressed to themselves, the way the report button already works. The key goes
from the page to their inbox without touching distonic.app. On another
browser they paste it once and that browser keeps it. Nothing is typed again.

The server holds ciphertext, as before, and never sees the key. "Recover by
email" is literally true, because the key is in the person's mailbox — which
is where every email-recovery design puts it; the difference is that this one
does not also put it through us. The passphrase wrap survives as an optional
field so an envelope made before this still opens either way, and its absence
is authenticated with everything else in the header.

Not built: sending the mail from the server. It would need a mail provider
account and would route the key through two more parties for the sake of
saving one tap in a mail client. Available later if wanted.

### D343. A one-year pass, sold by a merchant of record
Lemon Squeezy takes the card, charges the buyer's sales tax or VAT wherever
they are, and sends the receipt. This server does two things: sends a
signed-in buyer to the checkout with their invite-code id as custom data, and
grants that code a year when the `order_created` webhook arrives. The webhook
is authenticated by an HMAC over the raw body, verified with `node:crypto`;
no SDK. Grants are idempotent — the order id is a primary key, so a replayed
webhook is a constraint violation and touches nothing.

A pass, not a subscription: `mode` is a one-off purchase, the grant is 365
days on top of whatever remains, and renewal is buying another year. No
cancellation flow, no card on file, no renewal emails to write. Discount
codes, including the 100% one the owner asked for, are made in the Lemon
Squeezy dashboard and typed at their checkout; this repo does not know they
exist.

With no config file the routes do not exist and the paid-add-on page says to
ask. The config is one JSON file under `config/`, which `config/*.json`
already ignores — the reason the example file lives beside `billing.mjs`
instead, where git can see it.

### D344. The schema migrates on first use, not on start
Restarted 2026-09-11 at 09:11 to deploy the passwordless client's server half:
the enable page's wording, the billing routes, and the order ledger. Verified
from the wire — the gate is a 401, `/sync` without a token is
`403 {"state":"no-token"}`, the tailnet policy is still `connect-src 'none'`,
and `/billing/*` is a 404 because no config file exists, which is the intended
state until one does.

`billing_orders` was absent from the live database afterwards, and briefly
looked like a failed migration. It was not. `store()` opens the database
lazily and every request made to check the deploy returned before reaching
it — a missing cookie short-circuits in `readCookie` and `readSyncCookie`
ahead of any query — so nothing had opened it. `make invites` created all four
tables on its first statement.

Worth writing down because the shape recurs: a lazily-created schema means the
first request that needs it is the one that runs the migration, which is fine
until that request is a payment webhook arriving once and never retried on a
malformed reply. The habit is to open the database deliberately after a deploy
that changes it — `make invites` is enough — rather than letting production
traffic discover it.

## Phase 77 — sync stays in the shadows, and the hub can watch

### D345. Ask instead of dead-ending
Sync is built and not for sale. The page a non-paying invite holder saw said
"ask the person who invited you", which is a dead end that teaches nothing and
collects nothing. It now says sync is not open yet, explains what it will be,
and asks for an email — the only thing worth knowing at this stage is who
wants it.

The address is given deliberately, for one purpose, and the page says so in
the sentence above the field rather than in a policy nobody opens. One row per
invite code, so asking twice replaces the address instead of piling up;
`make interest` is the only thing that reads it, and the control page shows it
to the owner on the tailnet. It is stored trimmed and lower-cased, validated
for shape only — a real address is proved by mail arriving, not by a regex.

The switch is the billing config file that already existed: with one, the page
sells a year; without one, it asks. "Shadow for now" is therefore the absence
of a file rather than a new flag, and turning sync on for sale later is
creating that file and restarting.

### D346. A form post met the method check before the gate
`POST /sync/interest` with no invite cookie answered **405**, not the gate. The
sync routes fall through when there is no access cookie, and below them sat
the handler's "only GET and HEAD" guard — so a form post met a method error on
its way to a login screen, while a GET to the same area correctly showed the
gate.

The gate is now a function, called at the fall-through rather than reached by
falling past everything else. Found by a test asserting a stranger's post
cannot register an address; it could not, but for the wrong reason, and the
wrong reason would have become a real one the first time a sync page needed a
POST from someone not yet signed in.

### D347. The control page says what the database knows, which is very little
`/_control` counted requests and visitors. It now also shows invite codes live
and revoked, codes paid for sync, browsers syncing, libraries stored and their
size on disk, orders, and who has asked to be told when sync opens.

That list is exhaustive, and it is short for a structural reason rather than a
disciplined one: there is no song, no sheet and no chord in that database to
show. The only free text in it is an address somebody typed into a form on
purpose. Stated on the page, because a page that shows what it *can* see is
the clearest possible statement of what it cannot.

`stats()` and `interest()` are wrapped in one try: a control page that 500s
because a table is missing is worse than one that says the database could not
be read. The first build of this shipped with `interest` never imported, which
that catch turned into a quiet "could not be read" — the test that asserts an
address appears is what caught it.

### D348. The hub calls it Distonic, and links to the traffic page
The hub card still said "Harmony" and described the old product. Renamed, with
the description the app has had since the rewrite, and a card of its own added
for `/_control` — a separate card rather than a second link inside the app's,
because an anchor inside an anchor is invalid HTML and the whole page is made
of card-shaped anchors. Checked with a parser rather than by eye.


### D349. The tunnel now notices when the site behind it dies
D310 closed the startup case: a wrapper that refuses to publish a dead origin.
It left steady state open — an origin dying an hour later still left a tunnel
serving 502s until something restarted the job, and the process table said
everything was fine.

The wrapper no longer `wait`s on the tunnel. It asks the same question the
startup check asked, every sixty seconds: does `https://distonic.app/` answer
401? Three consecutive misses — three minutes — and it stops the tunnel and
exits 1, so `KeepAlive` restarts the job and the watchdog sees the transition.
One miss is logged and forgiven, because a blip at Cloudflare's edge is not an
outage and restarting a healthy tunnel for one costs more than three minutes
of a real one. A tunnel process that ends on its own propagates its exit code
instead of being swallowed by the loop.

Proven without touching production: the function is extracted from the script
verbatim and run against a dummy process and a fake site at one-second
intervals. Three misses kill the dummy and exit 1 in three seconds; a 502
followed by a 401 logs the miss and the recovery and does not exit; killing
the dummy from outside yields exit 143, SIGTERM, as it should. The interval
and strike count are environment-overridable for exactly this reason.

Not proven live: killing the origin for three minutes on the public site to
watch the wrapper exit. The loop is the same code either way; what the live
run would add is confidence in the real curl against Cloudflare, which the
startup check already exercises every time the job starts.

## Phase 78 — the server holds the key, and nobody types anything

### D350. Why ADR-010's design did not survive its first user
Two rounds of feedback said the same thing in different words: a passphrase
was too much to ask, a recovery key on screen was still too much, and "lose
it and the synced copy is gone forever" was not an acceptable sentence to put
in front of a person. The owner's actual requirement was the ordinary one —
register an email once; if you lose everything, get a new link — and that
requirement cannot be met by a server that cannot produce the key. ADR-012
accepts the consequence, including the one particular to this app: pasted
sheets carry lyrics, and a server that can read libraries holds them.

Superseded here, not rewritten: D332's wrapped-key envelope, D342's
passwordless-with-a-recovery-key, the recovery half of D336. The client-side
crypto, the merge, the fail-closed loop and the marker cookie survive
unchanged; only the identity machinery around them went.

### D351. What replaced it
Turning sync on asks for an email and sends a one-time link. Clicking it sets
the browser's sync cookie; the app fetches the data key from `/sync/key` and
keeps it non-extractable in IndexedDB. A link works once, lasts an hour,
belongs to the invite that asked for it, and is limited to three an hour per
person. A spent or expired link offers a fresh one instead of a wall. A lost
laptop costs a click.

The data key is made server-side on first use and stored wrapped under a
master key in `config/harmony.sync.key` — the session-key pattern — so a
leaked database alone is still ciphertext. `sync-purge` deletes the key with
the blob. A registered interest address pre-fills the sign-in address.

Mail goes through the owner's Gmail over SMTP with an app-specific password:
about a hundred lines over `node:tls`, no package, no paid service. Every
step waits for its reply code or throws with the server's own words; a typed
subject cannot become a second header; the body is dot-stuffed. Tested
against a fake SMTP server on a plain socket, which the real config can also
point at. With no mail config the enable page says sign-in is not available
yet rather than pretending.

The panel showed "Synced." the moment the key arrived, before the first sync
had run — the rewritten tests caught it before a person did. The loop shows
syncing for its duration now.

`/sync/open` sets a minute-long landing cookie. The library panel reads it
once, opens itself, and the person sees their songs arriving rather than an
empty paste box — the complaint that started the first round of feedback.

The envelope header shrank to version and encoding, both still in the AAD.
There were no real libraries under the old format; the owner's test blob, if
any, is purged at deploy.

### D352. Mail is live
`config/harmony.mail.json` written by the owner on 2026-09-14 with a Gmail
app password; the file had Google's display spaces in the password and was
world-readable, both fixed without the secret being read. `make mail-test`
sent one message through Gmail to an iCloud address and it arrived in the
inbox, not junk — the deliverability question a new Gmail account raises,
answered on the first send. Server restarted 13:54; the sign-in page offers
the email form. Sync's sign-in flow is complete end to end on the server side
and awaits the owner's first real pass through it.

### D353. The About page says four things
The owner set the About page's text to the letter on 2026-09-14: what it
does, that it hosts nothing, that it is affiliated with nobody, and that what
you paste is your responsibility. Every one of those six strings was already
on the page word for word; what came out was the privacy section — the
`connect-src 'none'` claim and where the library lives — and the sync
section. Five keys, five languages, gone.

The privacy claim is still true for the free tier and still enforced by a
capability gate; it is just no longer a paragraph on this page. The sync page
says what sync does, where sync is turned on. A page that says less and says
it exactly is the owner's call to make, and it was made.

### D354. What is pasted is recorded, while in beta (ADR-013)
Asked for on 2026-09-14: keep what people paste, synced or not, so an input
that crashes the site can be reviewed and so performance can be measured
against real sheets rather than fixtures — and keep it invisible to the
person pasting. Three choices were put to the owner and made: the raw sheet,
not a shape-only profile; `connect-src 'self'` for every browser, so the free
tier can report too; and one disclosure sentence on the About page, framed
as what it is — performance analysis during beta, to be narrowed to crash
records afterwards.

What it cost is written in the ADR rather than smoothed over here: the
server now holds lyrics, the structural "nothing leaves your browser" claim
is over, and "we host none of it" sits on the About page beside a sentence
saying pastes are recorded. Two things keep it honest. The sheet is sealed
under the sync master key before it reaches the database, so the nightly
backups carry ciphertext and `make paste ID=n` on the box is the only
reader. And the guardrail test still pins every `fetch` in the source to a
directory and a literal path: `lib/sync/` to `/sync` and `/sync/key`,
`lib/telemetry/` to `/telemetry`, nothing to anywhere else.

The record is the sheet, a profile (bytes, lines, chords, distinct chords,
sections, format, lyrics or not, parser warnings), the parse / detect /
analyse timings, the detected key and confidence, the locale and a browser
family — never the user-agent string. One per paste, keyed on the paste, so
correcting a key by hand does not report the sheet again. A crash reports
the sheet on screen with the error, from the two window events, wired in
`main.tsx` before React. The server answers 204 and the page never reads
it: a rate limit, a size cap and a malformed body are all status codes into
the void. 90-day retention, pruned on insert. `SYNC_CSP` and the per-cookie
policy switch are gone — one policy — and the capability gate that used to
assert `'none'` for the free tier now asserts `'self'` and no host for
everyone. 583 tests; the control page grew three boxes.

### D355. Full screen replaces the music stand; the sheet is a view
Asked for on 2026-09-14: replace music-stand mode with a full-screen mode
behind its own button, and next to it a toggle that takes the analysis off
and shows the pasted input, formatted, with the chords coloured and named in
the chosen language.

**Full screen** is the browser's own (`requestFullscreen`), asked for from a
header button rather than a switch in the view menu, and not persisted: a
browser will not re-enter full screen without a gesture, so a remembered
preference could only come back half-honoured — which is exactly what the
old `stand` pref did on reload. What the stand did well stays: chrome
hidden, type at 1.5×, wake lock, scroll position remembered across a reload.
Where the browser has no Fullscreen API (an iPhone), the app hides its own
chrome and calls that full screen; Escape leaves either way. In full screen
two controls float top-right: the map-or-sheet toggle and a close button.

**The sheet** is a segmented map / sheet pair in the header, persisted,
because someone who reads sheets reads sheets. It renders the parsed song —
not the raw text — in monospace, so the chords sit over the syllables they
were typed over in both formats the parser accepts, with section names kept
and lines the parser could not classify left out as they are everywhere
else. Two things are done to it and nothing else: each chord is coloured by
its function (or pitch class, following the colour preference) and named by
`chordName()`, so French with solfège on reads `Lam  Fa  Do  Sol`. A
translated name can be longer than the one on the sheet; it is nudged right
by as little as it takes rather than overlapping, and the lyric never moves.
A chord is a button: clicking it selects it and the detail panel opens, so
the analysis is one click away rather than on the page. The key brief is
hidden while the sheet is on; the key control and the palette stay.

Seen, not assumed: the mini is headless, so `playwright-core` in the
session scratchpad drove the cached headless Chrome through paste → sheet →
click → French → full screen and the five screenshots were read. 594 tests.

### D356. Sync is greyed out as under development until sales open
Asked for on 2026-09-14. The free-tier panel used to offer "Turn on sync",
which led to a page asking for an email; the owner wants sync visibly
parked — the words, greyed, nothing to click — until monetisation is turned
on. The switch already existed: billing is the presence of
`config/harmony.billing.json`. What was missing was a way for the page to
know, and it is a readable cookie, `distonic_sync_open`, set by the gated
listener while billing is configured and cleared when it is not — the same
mechanism as the sync marker, decided per response before a byte is
written. So opening sales is a config file and a restart, and the client
does not change. The tailnet listener never sets it. A browser already
signed in (marker present) syncs regardless: entitlement is the server's
call, and that is how the owner tests it. Five languages; `/sync/enable`
still answers but nothing links to it.

### D357. The control page records requests, and tells people from strangers
The old counter said a thousand visitors a day on a link nobody had been
sent, and could not say what they were. Read properly on 2026-09-14: two
invite codes exist, one of them the owner's, used ten times. Everything
else was addresses bouncing off the 401 — the background noise any public
`.app` domain gets — and the counter had no path, no user agent, no
country and no record of whether anyone typed a code, so it could not
tell. The owner asked for the lot: unique visitors, location, what each
person pasted, who comes back, a year of it.

One row per response now, in `hits`: a salted hash of the address (salt in
`config/harmony.traffic.key`, so a copy of the database says "the same
visitor again" and never who), the invite code, a one-word `kind`, path,
status, browser family, and Cloudflare's country / region / city headers.
No lookup service, no address stored. The page separates a *person* —
holds a code, counted exactly — from a *stranger* — told apart by address
and user agent, good enough to call it noise, not good enough to count
heads — and says so at the top. People get first/last seen, days active,
returns, views, pastes, distinct sheets (an unsalted hash of the text, so
the same song pasted twice is one sheet), crashes, place and browser, with
a per-person day-by-day and a per-paste page that shows the sheet decrypted
— on the tailnet listener only, where the terminal is not always to hand.
The gate gets its own section: by country, by client, by path, and how
many typed a code. `logs/usage.json` and its per-process salt are gone.
Retention a year for hits, still 90 days for pastes. 606 tests.

### D358. Stage A, part 1 — silent codes replace the gate
Decided by the owner on 2026-09-15, implemented as decided. The invite
screen is gone. A browser that arrives with no cookie is minted a code on
the spot — a row with random bytes in the hash column that nobody can type,
no label, `silent = 1` — and the same signed cookie the gate used to issue
is set on that very response. Nothing is shown. Every table downstream keys
on the code as before: pastes, sync, the control page. "A person" is now
"a browser", and the People table says so.

Only a page load mints: `/` or `/index.html` with `Accept: text/html`. A
scanner asking for `/.env` meets a 404 (unknown paths no longer fall
through to the app; it has no routes of its own) and gets no row; `curl /`
gets the page and no cookie. Ten mints an hour per address, then the page
without a cookie and a 429. A revoked code is a blocked browser — 403, and
no fresh code for it — which is what `make revoke` now means. `last_seen`
is bumped at most hourly per code; silent codes unseen for thirty days go
nightly (`com.lifeos.harmony.prune`, 03:10) with their pastes and sync
state, and labelled codes are never touched.

What the gate carried with it: `/_enter`, the gate page, the failure-rate
brake — all gone from the server; the functions stay in access.mjs, unused.
The tunnel watchdog and `make link` used a 401 as the sign of life; now it
is `security.txt` coming back with the app's name, the one response only
this origin gives. 609 tests.

### D359. Stage A, part 2 — hardening for a public door
`/telemetry` takes four kilobytes on the wire and not a byte more (the
socket is destroyed mid-body), and is rate-limited per address (300/hour)
on top of per browser (120/hour), because a script that drops its cookie
for a fresh code each request is still one address. The gate's brute-force
brake — failed attempts per address, the climbing delay — is deleted from
access.mjs with its tests: there is no code to guess.

The control page was audited for stored XSS: every string a visitor can
put on it — label, user agent, path, country, city, paste key and locale,
error text, sheet, interest email — passes through one `esc()`, and a test
now writes `<script>` and `<img onerror>` into each of those places and
reads all three views back. `src/` has no `dangerouslySetInnerHTML`, no
`innerHTML`, no `insertAdjacentHTML`, no `document.write`: React escapes
everything it renders, and nothing bypasses it.

The library import validates every record field by field before it is
written, keeping only the fields the app reads and dropping — not
repairing — anything else: a song whose sheet is a number would have
crashed the parser on next open, a note whose anchor is a string would
have crashed the index, and both got through before. Fifty hostile files
(wrong types, oversize, throwing getters, prototype-shaped JSON, a record
wearing an existing id) now either throw `ImportError` or import what is
well-formed, with the library that was there before intact byte for byte.
612 tests.

### D360. Stage A, part 3 — telemetry carries no sheet; a sheet is sent by hand or not at all
Implements the ADR-013 amendment. `/telemetry` takes a profile (bytes,
lines, chords, distinct chords, sections, format, lyrics-or-not, warning
count), the stage timings, key and confidence, locale, and on a crash the
error's type, message and five frames of stack. It refuses any payload
with a `sheet` field, and any payload whose strings — under any key, at
any depth — contain a line of chord symbols, a section header or a
bracketed chord. Four kilobytes on the wire. The client no longer keeps
the sheet on screen for a crash report.

`/report` is the one door for a sheet, and it opens from the Wrong? dialog
only: a "send to distonic.app" button, and beneath it a checkbox, off by
default, *Send this sheet with the report*. Unticked, the report is the
chord symbols and the correction, as the copy-and-mail version always was.
Ticked, the sheet goes too, sealed under the master key as before, 90
days, `make paste ID=n`. Both paths are the only literals the telemetry
directory may name; the CSP is unchanged at `connect-src 'self'`, which
on this origin now means those two paths.

`make forget-sheets` deletes every sheet recorded automatically under the
original decision and keeps reports sent by hand; run at cut-over after a
Safety STOP. The About sentence now says what is true: nothing you paste
leaves the browser, the page reports counts and timings, unless you tick
the box. 617 tests.

### D361. Stage A — sync is built, tested and hidden
Decided by the owner: no UI, no copy, no route. The less-code option was
two flags rather than a branch or a deletion. The server answers `/sync*`
and `/billing*` only with `HARMONY_SYNC=1` in its environment — read per
request, so a test can flip it — and sets the sales-open cookie only then;
without it every one of those paths is a 404 and a stale cookie is
cleared. The client renders the library panel's Sync section only with
`VITE_SYNC=1` at build time; the section carries its own hook, so nothing
sync-shaped runs when it is not rendered. The test runner sets both, so
the whole sync suite keeps passing against code nobody can reach; a
separate test mocks the flag off and reads the panel for the word "sync"
and finds nothing. The delete-everything confirmation lost its "if sync is
on" clause in five languages. 619 tests.

### D362. Stage A, part 4 — the words for a public site
The About page keeps the owner's four statements and gains two sections
in five languages. **Privacy** is the policy stated exactly: analysis in
the browser; songs and notes in this browser's storage, exportable and
deletable; the page talks to distonic.app and to no other site
(`connect-src 'self'`); what `/telemetry` sends on every analysis, and
that it is never the text; what `/report` sends and only when the box is
ticked, kept encrypted 90 days; the year of request rows with a hashed
address, browser family and Cloudflare's country and city; one cookie,
30 days; no account, no ads, no third-party scripts; a contact address.
**Terms** is one paragraph — as is, free, no warranty, detection can be
wrong, you are responsible for what you paste — and absorbs the old
footer sentence. The landing screen says, under the worked example:
free, no ads, no account, nothing you paste leaves your browser.

Every "invite" in the code and the documents is gone or past tense:
`security.txt` now describes the cookie and the two routes; the README
and the root `CLAUDE.md` describe silent codes; comments in app.mjs and
ReportWrong.tsx say what is true. The palette's "from outside" label,
the one English string left in the five-language chrome, is a phrasebook
key now. The Empty screen's other English strings ("a worked example",
"no chords found") are noted and left: they predate the phrasebooks and
are a separate job. 621 tests.

### D363. Stage A, part 6 — the network policy is a capability gate
`bench/capabilities.ts` gate 10 is now two measures read off the wire from
the real handler. First: every response, with a cookie and without, on
five paths, carries a `connect-src` that is exactly `'self'` — CSP cannot
name a path, so "own origin and no other source" is the strongest thing
the header can say. Second: `/telemetry` refuses a profile payload with a
newline-separated chord line smuggled under any key — `key`, a stray
field of `profile`, a stray field of `timings`, or a `sheet` field — and
takes a clean profile with no sheet stored. Thirteen measures gated.

### D364. Stage A cut-over
2026-09-15 10:08 local. `cloudflared` 2026.8.2 → 2026.9.1. `make
forget-sheets` deleted the four sheets recorded under the original
ADR-013 — all the owner's own, from testing — and left nothing with a
sheet in the table. Server and tunnel kickstarted back to back, because
the old tunnel watchdog would have struck out against a 200; the prune
job bootstrapped. Read back from the wire, not assumed: a browser-shaped
request to `/` gets a 200, the app policy and a fresh signed cookie; a
`curl` gets the page and no cookie; `/.env` and every sync path are 404s;
the control page is 404 on the public listener and 200 on the tailnet;
`security.txt` describes the cookie and the two routes; the tunnel log
says "answering as Distonic — live". The site is public and nobody has
been told. Plan: docs/plans/phase-68-stage-a-public.md.

### D365. Share this analysis — the sheet as text, where you send it
Asked for on 2026-09-15. A "share" button in the header's song group,
beside Save. What it shares is the sheet written out the way the Sheet
view lays it out: the title, the key, and each section as a chord line
over its lyric line, every chord named in the chosen language with its
roman numeral next to it (`Am(ii)`), nudged right rather than overlapping
where the label is wider than the column it was typed at. The first
version was chords only, on the pattern of the Wrong? report; the owner
said chords without the words is useless for sharing, which it is — the
report is chords-only because it comes *to us*, and this goes to a
friend. It leaves through the phone's share sheet (`navigator.share`,
which hands text to another app and is not a network request; a
dismissed sheet counts as done) or the clipboard, and says "copied" or
"could not copy". It is not a link — D32 stands: no URL carries pasted
content — and it never touches the server. Five languages; 626 tests.

### D366. Share this analysis is a link — D32 reversed, on the owner's decision
The text version (D365) lasted an hour: "what I want is a sharable link to
the page with the analysis." D32 (no permalink may carry pasted content,
because a URL lands in history and chat logs) stood in the way, and the
owner reversed it: that is exactly where a share is meant to land.

The song travels in the URL fragment — `distonic.app/#s=1.<payload>`,
the sheet, the title and any hand-set key as JSON, deflated, base64url.
A browser never sends the part after `#` to any server, so distonic.app
does not see the sheet when a link is opened; the About page's promise
holds, and the Privacy section says so. A verse-and-chorus sheet is a
link of a few hundred characters; sixty verses compress to under a
quarter of their length. Opening a link analyses and keeps the song the
way a paste does, with the key it was shared under. Payloads over 64 KB
are refused ("too long to link"); a fragment that is not ours decodes to
nothing.

What D32 was protecting against is still enforced by the guardrail test:
the app never writes to the address bar itself — no assignment to the
hash, no history API — so a link exists only because someone pressed
Share, and it is handed to them through the share sheet or the clipboard,
never navigated to. `navigator.share` hands a URL to another app and is
not a network request. Five languages. Ships over D365's text share,
which is gone.

### D367. Short share links: the server holds ciphertext it cannot read
"Is there a way to make the links shorter?" Three were offered — squeeze
the payload (20–35 % shorter, still long), store the song under a short
id, or a third-party shortener (never from the app). The owner chose to
store, and the honest variant of storing is the one built: the browser
encrypts the payload under a fresh AES-128-GCM key, posts the ciphertext
to `/s`, gets an eight-character id back, and puts the key in the
fragment — `distonic.app/s/k7Qx2pAb#<22 chars>`, about 60 characters. The
key never reaches the server, so what sits in `shares` is bytes nobody
here can open; `make paste` has nothing to show for a share and a copy of
the database has nothing to read. Opening a link fetches the ciphertext
by id (in a header, so the share directory's one literal stays `'/s'`)
and decrypts with the key from the page's own address. `/s/<id>` is served
as the app and mints a browser like the front door. 64 KB cap,
rate-limited per browser and per address, deleted after 90 days unopened,
counted on the control page. When the post fails — offline, refused —
the button falls back to D366's long fragment link, so sharing never
depends on the server being up. ADR-013's second amendment records the
one sentence that changed: "stores no sheet" became "stores no sheet it
can read". Privacy paragraph updated in five languages. 637 tests.

### D368. The landing page is a song, and the button says paste your own
Asked for on 2026-09-15: make the owner's shared analysis the landing
page, and make the chords button clearly the thing to press. The song has
lyrics, and the repository holds none — a rule with a test behind it — so
the song is not in the code. The client holds the share's id and key
(`src/lib/landing.ts`; the key is public by design, this is the front
page) and, on a visit with no song in the address, opens it the way any
shared link is opened: fetched as ciphertext, decrypted in the page,
analysed. Shown, not kept — a visitor's library starts empty. The share
row is pinned (`make share-pin ID=…`; the nightly prune skips pinned
rows). If the fetch fails, the empty screen is what it always was.

While the worked example is up, the header's chords button is filled
green, glows, and reads *paste your own chords*; a banner over the map
says the same and opens the paste box; both step back the moment a song
of the visitor's own is analysed. Five languages. 640 tests.

### D369. Phase 69, step 2.1 — the handler is a function of a Request, the database is an interface
The migration's risk, taken first and on the mini. `server/db.mjs` is one
interface — `get`, `all`, `run`, `exec`, all promises — with two backends:
`node:sqlite` wrapped (this machine) and D1 (Cloudflare, written now,
unused until step 2.3). Every module that touches the database awaits it;
65 statements became `await db().…`, every function that held one became
async, and every caller followed — the control page, the CLI, the tests.
The schema moved into `migrate()`, which whichever backend opens the
database runs. Two traps found on the way and worth naming for the next
person: `await f().x` awaits the property, not the call, and the converter
wrapped 36 such chains in parentheses; and a schema split across two
`exec` calls lost its second half in the first pass, which a test noticed
on the first run.

`server/handle.mjs` is the handler as a function: a WHATWG Request in, a
Response out, with a `Platform` for what only the platform knows — how to
serve a file, the client's address, whether this listener mints codes or
carries the control page. `server/app.mjs` is now the node adapter around
it (Request from `req`, Response to `res`, files from `dist/`) plus the
legacy sync and billing routes behind `HARMONY_SYNC=1`, untouched in
shape and asyncified, which the Worker will never carry. 640 tests, 80 of
them over the adapter; the capability gates pass; a scratch instance
answered every route the way production does. Deployed to the mini the
same day, so the adapter is the thing in production before anything
moves.

### D370. Phase 69, step 2.2 — keys from wherever the platform keeps them
`server/keys.mjs` resolves the three 32-byte keys — session, master,
traffic — lazily and in a fixed order: what the platform provided
(`provideKeys(env)`, the Worker's secrets), an env var holding hex
(`HARMONY_*_KEY_HEX`), a file minted on first use (node, the mini,
unchanged). Importing a module never touches the filesystem now, which is
the property a Worker needs. access.mjs and traffic.mjs lost their file
reading; `node:fs` is imported inside the file branch only, through
`process.getBuiltinModule`, so a bundler for the Worker never sees it.
Four tests on the order. 644 tests.

### D371. Phase 69, step 2.3 — the Worker
`server/worker.mjs` is forty lines: `provideKeys` from the secrets, D1
behind the `Db` interface, `migrate` once per isolate, then `handle()`
with a `Platform` that serves files from Workers Static Assets, takes the
address from `cf-connecting-ip`, and lets the control page answer only
when Cloudflare Access has stamped the owner's email on the request —
Access runs at the edge before the Worker, the Worker is bound to the
zone route only (`workers_dev = false`), so the header cannot arrive
unverified. `scheduled` is the nightly prune. `wrangler.toml` says the
rest: `nodejs_compat` (Buffer, node:crypto), `run_worker_first` so the
page can mint a cookie, `not_found_handling = "none"` so a probe is a 404
from us and not an asset lookup.

Two things had to give for a bundle that never sees node: the schema is
applied one statement at a time with comments stripped (D1's `exec` is
not SQLite's), and the default database path is resolved lazily
(`import.meta.dirname` is undefined in a Worker, and it was being read at
import). Run under workerd with a local D1: every route answered as the
mini does — cookie minted with the same CSP, probes 404, assets served,
control page gated by the Access header, telemetry 204 and 400, a share
posted and read back byte for byte, the share page served, sync 404, the
cron prune executed. `make cf-dev / cf-init / cf-secrets / cf-deploy /
cf-tail`. Nothing deployed; no account touched.

### D372. Phase 69, step 2.4 — the contracts on the runtime that will serve them
`vitest.workers.config.ts` runs `server/worker.test.mjs` under workerd
with a local D1 and the built assets, through `SELF.fetch`; `make
test-cf`. Eight tests rather than the mini's eighty — the plan allowed a
day for porting all of them and this is the honest shortcut: the eighty
keep proving the handler on node, where it is the same function, and the
eight prove what only the runtime can break — the cookie minted on a page
load and not for curl or a probe, the policy header, ten mints then 429,
assets served immutable, security.txt and robots, telemetry taking a
profile and refusing a sheet by name or content, a share stored in D1 and
read back byte for byte, `/s/<id>` served as the app, sync and billing as
404s, the control page answering only to the owner's Access email. Two
runtime facts surfaced: the pool's workerd caps the compatibility date
(2026-08-22 for now), and Static Assets sets its own Cache-Control, so
the Worker restates the mini's — hashed assets immutable, the page
never cached. 652 tests across the two runs.

### D373. Phase 69, step 2.6 — the CLI runs against production D1 unchanged
The plan said "rewrite the make targets over `wrangler d1 execute`". The
better answer fell out of 2.1: `d1HttpDb` is a third backend of the same
interface, over D1's HTTP API with bound parameters, so `codes.mjs` and
every `make` target it serves run as they are — `HARMONY_DB=d1 make
invites` — against the real database, with a token in
`config/harmony.cloudflare.json` that needs only D1 rights. `make paste`
therefore decrypts here, on the machine that holds the master key, which
is decision 2 of the plan without a line written for it. Blobs cross the
API as byte arrays and come back as Buffers; verified against a stub now
and against the real database at cut-over. Four backend tests. 648 tests
plus the eight on workerd.

### D374. Phase 69, step 2.7 — cut over to Cloudflare, 2026-09-15 17:26 AEST
The owner logged wrangler in (an SSH port-forward for the OAuth callback,
because the browser was on the Air and the callback server on the mini);
everything after that ran from here. D1 `distonic` created in region OC;
three keys uploaded as secrets from `config/`; the mini's database dumped
and loaded — ten tables, every count matched, the landing share's 247
bytes intact and pinned; the Worker deployed and exercised from outside
on a preview hostname, minting code #32 in the mini's own sequence.

The switch was a **route**, not a custom domain: the tunnel's DNS record
was in the way of one, and a route in front of it is the more reversible
thing anyway — delete it and the record underneath answers again. The
first three requests after deploy minted #40–#42 in D1 while the mini's
file stopped at #31, which is how "the Worker is the one answering" was
known rather than believed. `/_control` redirected to the Access login;
a forged Access header on the preview hostname was refused — the Worker
trusts it on distonic.app only, a check added that afternoon. The owner
confirmed from a phone off wifi: landing song, a share link, the control
page after the one-time code. Then the tunnel job was booted out.

What stays on the mini: `com.lifeos.harmony` running the same handler,
unrouted; `com.lifeos.harmony.d1mirror`, new, rebuilding
`data/harmony.db` from a full D1 export every night at 01:30 — proven by
hand: 45 codes, 2012 hits, 5 pastes, 3 shares — so the 03:00 backup job
verifies it unchanged and the fallback is last night's data, not last
week's. The mini's prune job is unloaded; the Worker's cron prunes D1.
The Privacy paragraph gained one sentence in five languages: what the
server keeps lives in a database on Cloudflare's infrastructure. ADR-014
Accepted. Sync and billing remain unported, 404s.

### D375. The 15 September review, Block C — what sync does with doubt
Three questions the review asked to be decided, not just fixed. **A
library already in the browser belongs to the browser** (L01): when
account B signs in on a device that held A's songs, they merge into B's
library, as an import would; the sync page says so, and the cached key is
bound to the account that issued it so B never writes under A's key.
**One malformed record refuses the whole envelope** (L05): the same
validators as import and storage (R09), and the local library is not
touched — dropping the record quietly would have deleted it everywhere on
the next push, a refusal is loud and reversible. **The merged library
lands locally before the push** (L05): the merge is idempotent, so a push
that then fails costs a retry and no record, whereas pushing first with a
local write that then fails would leave the other device ahead of this
one. The local write is all three keys or none, and a refusal is a state
the panel shows, never "synced".

### D376. The review deployed, 2026-09-16 13:09 AEST — and what the smoke check found
The Safety STOP lifted by the owner. Production D1 had neither `quotas`
nor `schema_version`; `make cf-migrate` needs the D1 API token the owner
has not made, so the migration ran through wrangler's login instead — the
SQL generated from the code's own `SCHEMA` plus the two versioned steps,
nonces from `randomblob(16)`, after a full export to
`data/backups/distonic-d1-pre-review-20260916-1307.sql`. Verified: version
2, no code without a nonce, every old order marked applied. Then the gates
by hand in the deploy target's order, `wrangler deploy`
(`780c3eb6`), `cf-check`. From outside: a document request is minted the
four-part cookie, a revisit is not re-minted, a forged signature is 403,
`/.env` 404, `/sync/key` 404, the share opens, the quota rows appear.

And one thing that is not ours: **`POST /telemetry` is blocked at the
Cloudflare edge** — a 403 "Sorry, you have been blocked" page from curl
and from headless Chromium alike, while `POST /report` and `POST /s` reach
the Worker. `hits` has no telemetry row since the cut-over; the last 204
is the mini's, 07:08 UTC on the 15th. So the acceptance line in the phase
69 plan, "`/telemetry` answers 204", was never true on Cloudflare. The
wrangler token cannot read zone security settings; the owner finds the
rule under Security → Events with Ray `a3bcb124ee217c19-MEL`, and the fix
is a skip for that path or the rule's removal. Until then the app is
whole — telemetry is fire-and-forget by design — and blind.

### D377. Phase 71 — the gallery, built through step 8, not deployed
Public chord charts, findable, lyric-free by construction: plan
`docs/plans/phase-71-gallery.md`, nine commits `47440aa`…`60dd0b9`.
What was decided in the building, beyond the plan:

- **The server runs the real parser.** Node 25 and wrangler both load
  `src/lib/parser.ts`, `key.ts` and `analysis.ts` unchanged; five relative
  imports gained explicit `.ts` extensions so plain node resolves them. No
  port, no second grammar. A gallery page is parsed, detected and analysed
  by the same three calls the app makes, without a language pack.
- **Headers are stricter on the server than in the parser.** The parser
  reads any bracketed line as a section name, which is right for a sheet
  and wrong for storage — `[lorem ipsum]` is a lyric in brackets. The
  gallery accepts a section word (verse, chorus, bridge, intro, outro,
  solo, riff, breakdown, interlude, refrain, hook, instrumental, coda,
  tag, ending, break, part, section, link, middle 8, turnaround, vamp,
  fill), a number, a repeat, and ≤ 24 characters.
- **Validation before quota.** A refused title is not a day's lockout; the
  day's five per browser and twenty per address are spent only on what
  would be stored, and an existing chart costs nothing. The numbers are
  the plan's placeholders (§11).
- **The entry as data travels in a header.** `GET /g` with `x-gallery: id`,
  the same trick as `/s`, so `src/lib/gallery/` names one literal and the
  guardrail test can pin it — and forbid the word "lyric" in the directory.
- **workers-og, measured.** 2.2 MiB raw, 801 KiB compressed, against the
  free tier's 3 MiB; `make cf-size` asserts it in the deploy path. Loaded
  on first use by worker.mjs only: the wasm does not load in node, so the
  node suite never imports it and the mini's fallback answers 404 for the
  card and nothing else. Fonts: two Latin-subset Inter WOFFs vendored under
  the OFL; a Japanese title on a card renders as boxes until a CJK subset
  is vendored (an open item, not a blocker — the OG text fields carry it).
- **Hide from the control page is a POST form, same origin only.** No link
  with a side effect; a cross-site form gets 403.
- **Findable.** Reverses phase 68's noindex for `/` and `/g/*`; `/s/*`, the
  control page and the routes keep it; robots.txt and the sitemap agree; two
  capability gates hold it. Note for the owner: the front door shows the
  landing song with its words, decrypted client-side, and a crawler that
  runs JavaScript will read them there — the owner's own song (D368).
- ADR-013 amended a third time (`2e6ac94`): "no sheet it can read" becomes
  "no words it can read".

Not done from the plan's §9: a migration up/down against a copy of the D1
export (the restore drill it would ride on is phase 70 D3.2, unbuilt), and
a Playwright run of the publish flow — the jsdom App test covers the same
path with a fake transport and asserts the body carries no word. Owner-side
before shipping: quota numbers, seeding, the DMCA agent, and the `POST /g`
smoke check against the zone rule that already blocks `/telemetry` (D376).
The deploy is the Decision STOP: `make cf-migrate` (schema v3) then
`make cf-deploy`; the moment the header change lands, the site is findable.

### D378. The gallery deployed, 2026-09-16 14:52 AEST — findable from now
On the owner's go. Schema v3 through wrangler again (the token's D1
export call was refused this time — an auth scope, not a data problem —
so the pre-gallery export is this morning's; the migration is purely
additive, an empty table and a version row). Gates, `cf-size` 802 KiB
compressed, `wrangler deploy` (`9452ee0e`), `cf-check` — which now proves
`POST /g` reaches the Worker from curl, so the zone rule that still
blocks `POST /telemetry` (D376) is specific to that path. From outside:
no `X-Robots-Tag` on `/` or a gallery page, `noindex` kept on `/s/`; a
chart published, a lyric line refused 400, the page with `C(I)` in it,
the wrong slug 301'd, the card a PNG with `cf-cache-status: HIT` on the
second fetch, robots and a sitemap with three URLs. The smoke entry was
hidden by SQL afterwards (404, out of the sitemap); its card may sit in the
edge cache up to a week, since the purge target needs the zone token.
Cosmetic, open: the card's bottom row is not full-width under satori.

### D379. The launch afternoon's loose ends, closed in the owner's browser
Driving the owner's Chrome (Claude in Chrome) with the owner giving each
change its go: the custom WAF rule "telemetry" (`POST /telemetry → Block`,
the cause of D376) deleted, telemetry 204s landing again within the hour;
`ACCESS_AUD` read from the Access application and deployed, the control
page rendering through Access; the `distonic-cli` API token (D1 Edit,
Cache Purge, Zone Read) created by the owner and its file in place —
`make cf-deploy` now runs its whole path. Thirty well-known progressions
seeded through `make gallery-seed` (D377's §11), nine with key overrides
where the detector misread them — a detector test set for later. Google
Search Console verified by HTML file (`public/google….html`, which needed
`html_handling = "none"` on the assets binding) and the sitemap submitted.
The share dialog reduced to two lines at the owner's request. The unfurl
card's footer positioned absolutely, since satori would not lay the row
out full-width. Left for tomorrow: the DMCA designated agent (Login.gov +
US$6, the owner's); parked: a CJK font subset for the card.

### D380. The launch checklist, 2026-09-17
The owner's eight items, checked against what was live. Done on the day:
the front door's head — a real title, a description, canonical, Open
Graph and Twitter tags, and `/og.png` drawn by the gallery's own card code
for a I–V–vi–IV in C; a "gallery" link in the header, five languages,
behind the ⋯ menu on a phone like About; and a bug the phone pass found
— `/g` was the app shell with the list inside `#root`, so the app booted
over it and a person saw the landing song where a crawler saw the charts;
the index is now its own light page. A phone-viewport Chromium pass
against production ran paste → analyse → share → public link → publish →
open the link (chords, no words, banner) → index → header link, green;
the QA entry hidden after. Already done the day before: noindex off,
robots, sitemap, Search Console; the telemetry rule; DMCA and About; the
seed. Not done by machine: a real Safari on a real phone, and pasting a
link into Slack or Discord to see the card — the crawler UAs get the
right tags and a 200 PNG, which is what those cards read.

### D381. Phase 72 — near-duplicates become versions of one song (built, not yet on production rows)
Plan `docs/plans/phase-72-gallery-versions.md`, five commits
`9e106c0`…`9eda3b8`. Verification of phase 71 as built found nothing to
fix. One shared normaliser (`src/lib/gallery/normalise.ts`, node and the
Worker agree through WebCrypto): songKey folds title and artist hard —
case, diacritics, punctuation, brackets, a trailing qualifier after a
dash or a marker word, every space, a leading "the" on the artist only;
chordKey spells enharmonics one way and folds quality aliases, keeps
extensions and structure; bareKey drops extensions for the canonical
rule. Decided while building: **spaces are removed entirely** from the
keys (the plan wanted "wonder wall" = "Wonderwall", which "collapse
whitespace" alone cannot give; "theend" is as good a key as "the end");
**merged rows 301 to their survivor** (§7, the recommendation); the
qualifier list gained unplugged, karaoke, instrumental, edit, mix. The
dry run of the backfill on a copy of the mirror with the 33 production
rows loaded caught a migration bug the fresh-database tests could not —
SCHEMA created the new index before an older database had the column —
and the index now lives in migration v4 only, with a v3→v4 startup test.
Dry run result: 33 keyed, 0 merged, 33 distinct songs, second run 0
changes. Also seen: the mirror had no gallery rows — `d1mirror` looks to
have failed on the D1 export call (an auth scope), owner-side to check.
**Safety STOP** before `make cf-migrate` (v4) + `HARMONY_DB=d1 make
gallery-backfill` + deploy.

### D382. The header, redesigned: two rows, one hierarchy (2026-09-17)
The owner's brief: song actions, display settings and navigation had
come to compete across two rows of small outlined uppercase buttons that
all looked equally important. Three commits (`4799cfa`, `57b9f6c`,
`674e978`) after an inventory and a Decision STOP. Row 1 is the
application — "Distonic." with the beta pill (kept: the key is still
wrong a quarter of the time), Library ▾ holding the gallery, the notes
index, the songs, import and export, "+ New song" as the one filled green
button, and ≡ with the languages as rows and About (no Help: About is the
help). Row 2 is the song — its title as a ▾ of Edit chords, Rename, Keep
in library (the named save), Song notes, Save version (another copy under
the same name, no question asked); Share; a status "Saved in this
browser" / "Not saved" read from the last write (R08); Map/Sheet; Display
▾ (View, renamed); ♪ and ⛶ as the only icon-only controls, each with an
aria-label and a tooltip. "Wrong?" is "Correct key…" at the foot of the
key popover. Sentence case everywhere, one size up, no outlines on
ordinary actions, no uppercase labels. `Menu.tsx` is the one popover:
Enter/Space, Escape (kept from the editor's Escape, R15), Tab and arrows
trapped, focus returned. On a phone the same hierarchy: row 1 wordmark,
+ New song, ≡ (Library inside); row 2 title, Map/Sheet, ⋯. Existing tests
migrated to the menus; new tests pin the rows, the single filled button,
the absence of uppercase styling, the aria-labels, the menu contents, the
R08 status, and every new string in five languages. The moments count
moved into the Display menu; Song notes and All notes open the same index.
Screenshots at 1280 and 380 by Playwright (the app is dark-only; there is
no `make shot` here). Deployed on the owner's "keep going" (`af2d7800`). The same evening the
nightly `d1mirror` was found failing since the 16th — wrangler's login is
no longer accepted for the D1 export endpoint — and now exports with the
`distonic-cli` token from `config/harmony.cloudflare.json`; the mirror
is fresh again (33 gallery rows).

### D383. Phase 73 — the 18 September live review, blocks A–D (2026-09-18)
Plan `docs/plans/phase-73-live-review.md`; fourteen commits `3b2bcd3`…
`1178413`, each with its test first. The product's one line —
*Understand the chords in a song — and know what to practise next.* — on
the landing, in About, in the HTML description. **A**: the privacy text
says what the client actually sends, route by route, and a test reads
the fetch literals from the source and demands each in the text of every
language; "Most opened", counts from ten; the plain song brief names the
chord that defines the mode and asks for the click; a key says whether a
person, the detector or the section chose it, and a "possible alternative
reading" is named only below the confidence threshold and never over a
manual choice or beside "throughout". **B**: on a phone the key first,
one sentence with "more", the palette behind one toggle, the invitation
until one own song; "My songs" one tap away; the song menu named for its
song, Map/Sheet a radio group, the chord overlay a modal dialog; 44 px
targets. **C**: section loop playback (one bar per chord, 60–160 bpm,
repeat, stop; the clock injected) and transpose ±11 with capo (symbols
and shapes follow, the analysis is relative and does not move; corrections
stored in the original's terms and moved on the way out and back; notes
matched on the original's occurrences; ±k round-trips the text) — both in
the preamble, not on the toolbar. **D**: the gallery's input boundary
audited (limits, escaping, cookie, same-origin hide/show, durable quotas,
dedupe present; Origin on POST /g mitigated by SameSite=Lax, a lifetime
storage cap and a publisher's own removal path listed as work); an
explicit "I understand this chart will be public" added; R01–R04 and R14
re-verified with their tests; the cookie is 30 days and slides, the same
30 About states. Numbers at 4× CPU: bundle 309 kB gzip, cold load 506 ms
DCL / 1.27 s to the example on screen, a 1,194-chord sheet 7.3 s to the
key on screen of which the pipeline is ≈0.7 s — the cost is rendering the
ribbon, so the candidate is on-demand or virtualised sections, not lazy
loading. Slash-chord numerals carry the bass note (I/F#), a naming
artefact the transpose test steps around; a degree-based spelling is a
small item. Deferred and not to be re-proposed: guided exercises, a
practice workspace, a teacher view, voicing transitions, AI chat,
accounts, social features, new toolbar buttons.

### D384. Phase 74 / 74.1 — `make demo`: a launch clip per gallery song (2026-09-21)

**Built on `feat/demo`.** One command records fifteen seconds of one
song and writes the four files a post needs plus the caption. The
choreography is Playwright's real mouse over the built app on localhost
(`vite preview`), the song delivered as a long share link so the run
fetches nothing; each stop is anchored to the clip's own clock, because
every mouse move is a round trip and accumulated holds came out at 19.8 s.
Decisions against the plan as written: **the viewport is 1080 wide at CSS
zoom 1.25 and the frame is the map and the card from the map's top edge
down** — the plan's 1600×900-then-crop had to cut either the card
mid-sentence or the map, and at 864 CSS px the app's own layout keeps the
two side by side with the text a quarter larger; the square is the map box
and no wider. **No CI smoke** (the repo's only workflow is ruff) —
`make demo-smoke` is the same check. **The chord the camera points at**
(`pickShowcaseChord`): borrowed → secondary dominant → pivot → the
diatonic chord played least → the IV, first occurrence, with the rarest
chord winning only when strictly rarer than the IV so an even four-chord
song gets its IV and not an arbitrary "rare" pick; null for a tonic-only
sheet. **Captions in a player's words**, from a closed table on the chord's
role (74.1 §3); the theory clause stays on the card. Learned in the run:
the map is scrolled once before the clip so nothing reframes; the tonic is
hovered on the map because the palette is above the frame; "in view" means
inside the frame and not under the piano strip; the press is a tap since a
held press is a peek; the injected cursor divides the pointer by the zoom.
Hero songs: Hotel California, Creep, Hey Jude, Hallelujah, Yesterday —
five different moments; every file under 1.2 MB. Playwright 1.63 joined
devDependencies; `gifski` and `ffmpeg` come from Homebrew.

### D385. Phase 75 — /learn: concept pages that grow out of the songs (2026-09-21)

**Built on branch `learn`, blocks 0–5, not yet on production** (the D1
migration to schema v5 and the deploy are the one stop). Theory is taught
from the song outward: an analysis names its one interesting move (the
badge), that links to a concept page, and the page links to more gallery
songs that use the same move. Everything is registry + engine output +
gallery data; the ten pages' text is the owner's (`learn-concept-pages-en.md`,
loaded verbatim, `learn-registry.test.ts` holds it to the document).

**Tagging: option A.** The Worker runs the engine at publish time —
the server already imported the parser, the key detector and the analyser
for the gallery's own page, so the detector added 16 KiB gzip to a bundle
with 2.2 MB of headroom, and a chart is analysed in milliseconds. Tags are
(entry, chord ordinal, concept) in `gallery_concepts`, written by the same
`analyseSheet` the browser runs, so a client cannot mis-tag and the badge
and the page agree. `make learn-backfill` is idempotent.

**Detections are the engine's own findings, not new ones.** Cadence at a
phrase end (perfect → three-chords, plagal → amen-ending), relationship
and numeral (secondary dominant; modal interchange on iv / bVII in a major
key), the pivot of a key change (to the relative → relative-minor; up one
or two semitones in the same mode → key-lift). The one engine change: the
cadence family gains its third member, V → vi at a phrase end (deceptive),
with a line of prose in each phrasebook — a completion of a taxonomy the
engine already had, not a detection written to fit a page. **Two concepts
have no finding to read: `two-five-one` and `four-chord-loop`.** Their
pages ship with A/B, fretboard, why, practise and the quiz types that need
no gallery data; they show no song list, no "try it on your own song", and
are never the badge (owner's rule 2).

**Ladder.** The app has one register now (the level control went), so the
page shows *Why* and folds *Advanced adds* + the *Expert line* behind
"Going further" rather than reviving a level setting for one surface.

**Languages and URLs mirror /g/*:** one URL, the reader's language from the
app's locale; the server-rendered HTML for crawlers is English, as the
gallery page's is. FR is written in French theory terms (cadence parfaite /
plagale / rompue, emprunt, dominante secondaire, modulation) and is marked
for the owner's review; ES/PT/JA are translated from EN.

**Privacy posture unchanged.** The analyser's CSP is untouched; the badge
is computed from the analysis on screen; the concept page's two requests
go to `/g` with a header, the gallery directory's one literal; "in your
library" and quiz scores are computed and kept in the browser
(`distonic.learn.v1`, every access wrapped). No lyric anywhere: the
registry, the strings and the tags hold none, and the guardrail tests say
so.

**Garnish shipped (block 5):** sandbox strip (four slots, cycle a chord,
loop), the stats line ("appears in X % of gallery songs, mostly in the
chorus" — from `x-learn-stats`, cached ten minutes), "Songs that use the
same ideas" on gallery pages (entries sharing the most concepts), the 3/3
share (one sentence and the page URL). Six seed charts for the concepts the
gallery had fewest of. Counts on the mirror after the backfill:
three-chords 9, secondary-dominant 7, amen-ending 6, flat-seven 5,
borrowed-iv 4, key-lift 2, relative-minor 1, deceptive-cadence 0 —
`relative-minor`, `key-lift` and `deceptive-cadence` are under three and
degrade to "more songs appear here as the gallery grows".

**Owner's answers, 2026-09-21 (same day).** (1) The deceptive cadence
stays: V → vi and V → ♭VI, at a phrase end only, and never inside a
section that is one short pattern played round and round (`isLoopingSection`,
2–4 chords repeated to fill the section) — there is no ending to fake.
No gallery song gains the label today. (2) Two detectors in the learn
layer, over the engine's numerals and without touching its output:
`four-chord-loop` = I–V–vi–IV or a rotation, diatonic to one key, at least
twice in a row; `two-five-one` = ii–V–I in the home key, with or without
sevenths. Every concept is now detectable, so every page has a song list
and any can be the badge. (3) Counts on the mirror after seed + backfill:
three-chords 9, four-chord-loop 7, secondary-dominant 7, amen-ending 6,
flat-seven 5, borrowed-iv 4, key-lift 2, two-five-one 2, relative-minor 1,
deceptive-cadence 0.

### D386. Phase 76 — the /learn review fixes, one run (2026-09-21)

Seven blocks on branch `learn-fixes` from what was live (prod 425cc5fc).
**Scrolling (1):** the song view's `body { overflow: hidden }` stays; the
learn shell scrolls inside its own `h-full overflow-y-auto` box — the
smaller change against scoping the lock to the song view, and the same
shape the panels use. `e2e/` is a Playwright suite over the built app,
real wheel events at 948×771 and 390×844 (chromium in iPhone geometry:
the mini has no WebKit build). **A/B (2):** labels "A · Plain" / "B ·
With the move", opening on A, in five languages. **Content (3):** the
hint promises a difference, not "one thing"; borrowed-iv's A is I–IV–IV–I
and its listen-for names the third chord (a deliberate departure from
the source text, the verbatim test steps around it); the sandbox counts
its slots and says "phrase" on tier-2 pages; "the note that changes" is
key-aware (`{7}`, `{b6}`, `{#4}` … filled from the key on screen in the
reader's spelling); ♭/♯ are display-only via `pretty()`; the term line
uses a dash; the quiz hides chord names until answered. **Songs (4):**
production answered every concept; the cause of "empty or intermittent"
was two client requests to two routes with a dropped one rendering as
"no songs". Now one x-learn answer carries songs, total, count and
section; the client retries twice with a back-off, reports failure as a
"try again" link, and shows the stats line only when there are songs
behind it. **Raw HTML (5):** `stripShellHead` drops the shell's
front-door description/canonical/og/twitter before a page emits its own;
learn pages add twitter:title/image; the no-JS key lift is transposed
after the bar. **Clean profile (6):** not reproduced on production or on
the node adapter (fresh contexts, direct and via /g, 22 blocks, paste
hidden); the one `/g` request is by design (entry as data under
x-gallery); openEntry retries anyway; a permanent e2e project runs
against the real server on a copy of the mirror. **Song view (7):**
section pills with repeats collapsed and one open at a time; an
instrument dock (≥180 px, sticky) with fretboard/piano tabs; legend in a
popover; the palette behind its toggle at every width — a disclosure,
the pattern the phone already used, rather than a new popover
component. Screenshots in docs/plans/phase-76-shots/.

**Block 7 rolled back (2026-09-22).** The owner did not like the section
pills, the instrument dock and the popovers; `84eb0a90` is reverted
(`6aec2297`) and the song view is as it was before phase 76 — palette
visible on a desktop, fretboard block with shapes and the legend strip,
the ribbon's piano strip as the axis. Blocks 1–6 stay. The screenshots
were removed with it.

### D387. Phase 77 — /learn content redo, ten pages (2026-09-22)

The owner's spec (`docs/learn-pages-redo.md`) replaces the phase 75 text
and fixes the template. **Base:** dev HEAD, which is what is deployed
(learn-fixes merged, block 7 reverted) — `learn-fixes` itself still
carries the rolled-back block 7, so it was not used as the base the
wrapper suggested. **One source for the music (Appendix B):**
`src/lib/learn/theory.ts` computes the key's seven triads from its scale,
each chord's intervals in frets, and voice leading — every note of the
first chord to the nearest note of the second, ties down; "added" only
for what a bigger chord brings in (a 7th on top, a root underneath), not
a triad tone two voices skipped, which is what the spec's tables show.
The What-changes table and the fretboard arrows both read it; tests
reproduce Appendix A and every table in C and compute every page in six
keys. **The "from A to B" row** appears when the two chords share a root
or two notes (F → Fm, Dm → D7, C → Am, F → Dm7), and by a registry flag on
flat-seven (G → B♭), which the spec has; it is left off where a nearest-
note mapping would be noise (G vs C, G vs F). **The key-lift's A** keeps
its second half in the home key; only B lifts. **Role words** are shown
only where they add to the quality word (the spec's "minor" on Am is the
quality). **The ladder is gone:** Why carries the term in parentheses and
Going further lists aliases, as specified. **Prose stays literal in
practise**, as the spec says; the technical line and going further take
`{key}`, `{rel}`, `{shared}` placeholders so the relative-minor and
key-lift lines follow the key picker. The crawler text is in C. FR/ES/
PT/JA translated with standard terms — for the owner's review.


---

## Phase 78 — the song view remodel

### D388. Two rows above a full-width stage (2026-09-23)

The song page had nine stacked rows before the piano, and the piano was
56px tall and half a window wide. The owner's mock ("Distonic remodel",
artboards Today / Proposed / Chord drawer / Key popover) cuts that to
two: a header and a context strip. Everything else is a popover, an item
in the `⋯` menu, or the drawer.

This is the second attempt at this problem — phase 76's block 7 tried
section pills, an instrument dock and popovers, and was rolled back
(D386). The difference is not the ambition, it is the authorship: this
one is drawn, not proposed. Where the spec is silent the mock decides.

**Kept, not moved:** the engine, the data, the URLs and the sheet view's
own layout are untouched. Every control named in the spec is one that
already existed; nothing here is a new capability.

### D389. The chord map replaces the key-aligned ribbon

Supersedes D41 and D35. The ribbon placed every chord under its root on
a pitch axis, which answered "how far is this chord from the tonic" at
the cost of the question people actually arrive with — what happens
next. Reading four chords in a row meant hopping up and down a column of
lanes. The map is playing order, left to right, one row per section,
200 × 72 cards.

The pitch axis is not lost; it moved to the piano, where one chord at a
time can have the full width and 220px of height instead of a 56px strip
shared with a ribbon lane. `Ribbon`, `RibbonHorizontal`, `ribbon-model`
and the old inset `Piano` are deleted with it, and with them the
vertical/horizontal orientation preference, which had nothing left to
choose between.

A section's key is printed in the gutter **only where it is news** — a
modulation, or a correction. Repeating the song's own key down the left
of every row is a label that is always true and therefore never read.
The section *name* is the button that opens the key picker, so the
correction affordance survives the label going away.

### D390. The drawer is closed by default, and slides over the stage

Supersedes D28 and amends D43. Selected and "I asked to read about this"
were the same bit, which is why the panel was permanently open: a song
opens with its first chord selected, because an unlit keyboard is a
picture of nothing. They are two bits now — a card, a pill or Enter is
the ask.

It overlays rather than resizes, which is what lets the piano be
*promised* the full width: opening the drawer changes nothing
underneath. Three tabs (CHORD / SCALE / GUITAR), because "what is this
chord", "what do I play over it" and "where do I put my fingers" are
three questions and a reader with one of them should not scroll past the
other two. The tab is remembered per session. Nothing in a tab is in the
DOM until it is chosen, so the fretboard and the shapes cost nothing on
a page nobody asked about guitar on.

### D391. State that leaves the strip must not leave quietly

Transpose, capo and repeat are set once and then read back off the
result, so they go behind `⋯`. The risk is a song silently two semitones
up with nothing on screen saying so, so the `⋯` button wears a green dot
whenever transpose or capo is non-zero, and the popover still carries the
"sounds in D · shapes in C" line. Same argument for the brief and the
trick: behind the `ⓘ`, which is one gesture, not gone.

### D392. The key pill is named, not labelled

`aria-label="Song key"` on a button reading "G Dorian" *replaces* the
visible words for a screen reader rather than introducing them — the one
thing a label must never do to someone using both their eyes and their
ears. The compact pill carries a `sr-only` "Song key" span instead, so
the accessible name contains what is on screen. Lighthouse
accessibility on the song page is 100.

### D393. From 1024px the explanation is a column, not a drawer (2026-09-24)

Amends D390, at the owner's request. D390 promised the piano the full
width *always*, and made the drawer overlay rather than resize so that
opening it changed nothing underneath. From 1024px that promise is now
narrower: the keyboard shares its row with the explanation — piano left,
explanation right — and the chord map keeps the full width underneath.

What D390 was protecting still holds where it can. Below 1024px nothing
changes: the piano owns the row and the drawer slides over it, a
full-screen sheet under 900px. And the thing the overlay existed to
prevent — the layout moving when you select a chord — is prevented here
by a fixed column (420px, 480px from 1280) that is present whether or
not a chord is selected. Selecting one swaps the column's contents and
moves nothing; measured 480 → 480px across a click.

Docked, the panel is not a dialog. It does not trap Tab, does not take
focus on mount, carries `role="region"` rather than `role="dialog"` and
has no ESC button, because there is nothing to close — and Escape drops
that layer from its unwind, so one press clears the selection instead of
silently closing a drawer that is not there. With no selection the
column holds the line the stage hint used to carry, so the hint is
suppressed rather than said twice.

The cost, accepted: the explanation is taller than the 220px keyboard,
so the left column is empty below the piano and the map begins under the
whole row. Putting the map in the left column and making the explanation
a full-height rail would remove that space; the owner asked for piano
left and explanation right, and that is what this is.


### D394. The drawer overlays at every width again (2026-09-24)

Supersedes D393; D390 stands as written. The docked column shared the
piano's row with a panel taller than the keyboard, so the row grew to the
panel's height and the chord map started under the explanation, not under
the piano — at 1568px the map began well below the fold. The owner asked
for the spec back: one column, piano full width, the map directly beneath
it, and the explanation as a drawer over the right edge, closed by default.

The docked mode is removed rather than switched off (`Stage` has no
`aside`, `ChordDrawer` no `inline`, `useWide` is gone). New with it: the
drawer slides in and out, on `transform` only (D106: a
width transition re-lays-out the stage every frame). Slide-out needs the
element to outlive the state that rendered it, so `DrawerPresence` replays
the last drawer with `leaving` for 200ms — inert, focus already handed
back to the card. Under reduced motion it neither slides nor lingers
visibly.

### D395. From 900px the explanation is a full-height rail (2026-09-25)

Supersedes D394 and D393's layout; D393's reasoning about a docked panel
(not a dialog, no focus trap, no ESC, Escape clears the selection) stands.
The owner, on seeing D394: the piano and the chord explanation must both be
on screen at once on a desktop, with the explanation open on the first chord
from the start; showing and hiding it is for the phone, where there is no
room for both.

D393 had the right idea and the wrong geometry: it put the explanation in
the piano's row, and the row grew to the explanation's height, so the map
started under the panel. Here the explanation is a rail as tall as the
stage, on the right, scrolling on its own; the piano and the map share the
left column and the map sits directly under the piano. However long an
explanation runs, it moves nothing on the left.

The line is 900px — the app's existing phone breakpoint, where the drawer
was already a full-screen sheet — not D393's 1024: between 900 and 1024 the
overlay would have covered half the stage, which is the "can't see both"
this decision exists to remove. The rail is 380px, 420 from 1024, 480 from
1280, fixed so a new selection swaps its contents and moves nothing. Below
900 nothing changes from D394: the sheet slides in on a tap, out on close.

---

## The native pass — every language, not just French (2026-09-25)

### D396. Each language explains harmony the way its own teachers do

Owner, 2026-09-25: "make sure it's good quality please and not word for word
translation from english but proper native language, no need to redo if
already the case." That also answers QUESTIONS.md Phase 65 Q3 ("rewrite
Spanish and Portuguese before there are readers?"): yes, now.

The principle is D300's, applied everywhere: a translation that gets the
words right but keeps the English metaphor is still a translation. English
teaches the tonic as *home*, with *away* and *the doorstep* for the other two
functions. None of the other four languages teaches it that way, and every
place the app said casa / maison / 家 read as translated. Each language now
uses its own teachers' terms: **reposo / tensión / resolución** (ES),
**repouso / afastamento / tensão** and *campo harmônico* (PT-BR),
**centre de gravité / tension / détente** (FR, D300), **安定 / 緊張 / 解決**
with 中心 and トニック (JA, D307). Where a string was already natural it was
left alone.

Verdict per language, across the phrasebook, /learn, the glossary and the
interface:

  - **Spanish: rewritten.** "casa" was used for the tonic 16+ times, "tirón"
    for the pull, and English idioms throughout ("visto con mejor tiempo",
    "la herramienta se cubra", "cambio de escalón", "funcionando como").
    Neutral tú, no regionalisms ("pillado", "coge" are gone); cadencia
    perfecta / plagal / rota; tonicalización; sustitución tritonal. The
    interface was mostly fine: about 30 edits.
  - **Portuguese: rewritten, and made Brazilian throughout.** The phrasebook
    had the same "casa" problem. /learn was European Portuguese from end to
    end (tu, tónica, secção, partilham, trastes). The rewrite uses você,
    cadência perfeita, empréstimo modal, tonicização, and "tonalidade
    homônima" for parallel keys. The Roman numeral is "o grau", not
    "a cifra", which in Brazil means the chord symbol. The one "casa" left
    is a fret, which is what Brazilian guitarists call a fret.
  - **French: already native, with regressions fixed.** Later commits had
    brought "la maison" back into the plain headlines and the brief. /learn
    (phase 77) carried maison / dehors / seuil about 40 times and is
    rewritten as repos / départ / tension. The rest is left as D300 had it.
  - **Japanese: mostly native, with regressions and three real errors
    fixed.** 家 had come back into the brief, and /learn (phase 77) carried
    家・外・玄関先・ホーム about 60 times. English "parallel" had been
    rendered 並行; the correct term is **同主調** (平行調 means *relative*,
    and was already used correctly). The ungrammatical 「暗いくなって」 is
    fixed, and an English numeral phrase ("two minor") is now a numeral.

One leak was shared by the phrasebooks and is fixed in each: `borrowEffect`
received the mode name in English ("Aeolian") and printed it inside the
sentence. A separate defect (D397) meant the non-English glossary never
showed a definition at all.

Left as it is, and recorded: a major key is named 「C アイオニアン」 in
Japanese where a J-pop reader expects メジャー; "Do par tons" in French; the
modulation sentence receives the interval as notation ("3M") in every
language; English `briefNoThirds` says "N of its chords have a third" when N
counts the chords *without* one; the gender of a section name is guessed in
`briefStructure`.

### D397. A glossary definition was looked up in English, in every language

`segment()` matched terms with the reader's own pattern and then called
`lookup(m[0])` with no locale, so it searched the English book. In es, pt, fr
and ja a term matched, came back with no entry, and rendered as plain text:
no underline, no tooltip, nothing failing. This has been true since the
glossary went multilingual (D277), and it is live in production. It is also
why nobody reported the "casa" definitions in the glossary: nobody could see
them. The pattern also anchored on ASCII `\b`, so a term ending in an
accented letter ("pivô") could never match; it now anchors on Unicode
letters. `glossary-locale.test.ts` fails on the old code for every language.

### D398. Donations through a Stripe Payment Link, set at build time (2026-09-26)

The owner, 2026-09-26: "please add the donation link to distonic.app".
Distonic has no ads and keeps its privacy claim (owner, the same day), so
donations are how it is supported. The link is a Stripe Payment Link on a
US account in USD; the owner is creating it, a `test_` link first.

**One URL, one place: `VITE_DONATE_URL` in `harmony/.env.production`,**
baked into the bundle by `vite build`, which `make cf-deploy` (and the
mini's `npm run build`) run. A Worker variable exposed by the server was
the alternative and was declined: the page would learn it either by a
request, which is a new path the disclosure and guardrail tests would have
to admit, or by the handler rewriting `index.html` at serve time on both
adapters, which is new code on the hot path for a value that changes about
once. Build time is how `VITE_SYNC` already works, the value is public (it
is a link on the page), and the deploy that ships it is the one that runs
every gate. The cost: changing the link is a commit and a deploy, not a
dashboard edit.

**Validated, and anything else is unset** (`src/lib/donate.ts`): https,
host exactly `buy.stripe.com` or `donate.stripe.com` (no port, no
credentials, no fragment), one path segment, `test_` links included. A typo
can hide the link but never point it somewhere else. **Unset shows
nothing**: no menu item, no section, no sentence. The production build with
the empty value contains no Stripe link, and the rendered page is what it
was before this decision.

**Set:** a section "Free, and staying that way" on the About page with a
"Support Distonic" link, and the same link as the last item of the ≡ menu,
after About. No nag, no modal, nothing on the song view's working surface,
no amount and no currency (Stripe's page states those). A plain outbound
link: `target="_blank" rel="noopener noreferrer"`. The CSP needs no change:
following a link is a navigation, and `connect-src` governs only
connections the page opens. Nothing is preconnected or prefetched, and
Playwright against the node adapter recorded zero requests to Stripe before
the click. Privacy gains one sentence, only when the link is set:
donations happen on Stripe's own page and Distonic never receives card
details. Every other sentence stays as it was and stays true; the page
still connects to distonic.app only.

Copy in five languages, each in its own register (D396): ES neutral tú
("Apoya a Distonic"), PT-BR você ("Apoie o Distonic", "sem cadastro"), FR
vous ("Soutenir Distonic"), JA polite and warm ("Distonic を応援する").

## Phase 79 — the YouTube radar (2026-09-26)

Plan `docs/plans/phase-79-yt-radar.md`, run in zero-to-one mode: every choice
below was made without a stop, the most conservative option the spec allowed.
The module is `harmony/radar/`; its README is the manual.

### D399. Plain node, not tsx; the radar keeps its own build

The spec says "TypeScript on Node (tsx), same toolchain as the rest of
harmony". The rest of harmony's server already runs `.ts` under plain node 25
(type stripping — `server/learn.mjs` imports `src/lib/learn/analyse.ts`), and
tsx is not installed, so the radar does the same and adds **no dependency**:
`node radar/cli.ts`. It has its own `tsconfig.json` and `vitest.config.ts`
(`make radar-test`); harmony's root tsconfig, vite config and suite are
untouched. That separation is deliberate: a Kirk mission (K16) was revising
the chord analyser in parallel, and the radar should never share a build graph,
a lockfile change or a test run with it. The only shared-file edits are a
Makefile section, one `package.json` script (`radar:analyze`), this file and the
handoff.

### D400. Branch and worktree

The session already ran in its own worktree (`claude/distonic-yt-radar-7736ca`).
The spec's `yt-radar` branch and `~/projects/life-os.worktrees/yt-radar`
worktree are created from it at the end, because launchd needs a path that
outlives the session's worktree (D409).

### D401. Columns beyond the four tables the plan names

The plan's four tables, plus what a stage needs to hand the next one:
`videos.run_id, source, rank_score, song_key, song_title, song_artist,
claims_json, showcase_score, showcase_reason, language`;
`songs.ug_votes, tuning_flag, key_stated, facts_json, gallery_url, status,
test_data`; `verdicts.flags_json, staged_path`; `runs.collected_at, in_tokens,
out_tokens`. `videos.stage` is the last stage completed; `status` is
active / skipped / error. A video that errors gets one more try in the next
invocation, then is skipped with the reason — nothing can hold a run open for
ever.

### D402. Transcripts are never stored — hard rule 1 wins over rule 6

Rule 6 lists transcripts among the gitignored data; rule 1 says no lyrics in
any file. A breakdown video's captions contain the song being sung, so a stored
transcript is a lyrics file. Captions are downloaded to `data/tmp/<id>/`,
parsed in memory, and the directory is deleted in a `finally` before the model
is called. What is stored is the model's claims, after `scrubQuotes` cuts any
quotation longer than three words (the song's own title excepted). The same
applies to comparison evidence and comment drafts.

### D403. One file imports the engine

`radar/lib/engine.ts` is the radar's only import from `src/`. Stage 5 calls
`analyseSheet` (the Worker's gallery entry point, phase 75 option A) with no
key override — the engine decides, independently of the video — and reads the
home key and section keys from `detectKeys`, cadences from `tagsOf`. Nothing
under `src/` was changed. Every calibration entry records
`git log -1 -- src/lib` so an engine_error can be re-checked against a revised
engine.

### D404. Sonnet by plain fetch; key from config/.env; prices from pricing.py

The liner-notes cron (phase 78 branch) calls the Messages API with `fetch` and
`ANTHROPIC_API_KEY` from the env; the radar does the same, with the key read
from the shared `config/.env` (every life-os module's source), then
`harmony/radar/.env`. The key exists on the mini, so no radar `.env` was
needed. The price per token is parsed from `core/llm/pricing.py` at run time —
the dated table the LLM page uses — never typed into the radar. Calls are not
written to `data/llm.db` (that ledger is Python-only); each run stores its own
tokens and estimated cost instead.

### D405. Channels resolved, and pinned by id

Resolved with yt-dlp on 2026-09-26: `@RickBeato`, `@AdamNeely`,
`@DavidBennettPiano` (whose channel is named "David Bennett Music Theory"),
`@12tone` (found through a search, as `@12tonevideos` does not resolve),
`@CharlesCornellStudios`, `@SignalsMusicStudio`. `@CharlesCornell` *also*
resolves to a channel named "Charles Cornell" — 8 subscribers, two home videos.
A name check would have accepted it, so `channels.txt` pins each channel id and
a mismatch drops the channel with a log line.

### D406. A `mode` claim is a key claim

Verdict rules, in code: agree = ≥2 confirmed and no contradicted key or
modulation claim; disagree = any contradicted key or modulation claim; partial
otherwise. "The song is in Dorian" is a claim about the key centre, so a
contradicted `mode` claim also makes a disagree. The conservative reading:
fewer false agrees.

### D407. Staged gallery entries: concert pitch, no capo line, no key

The parser does not act on a `Capo` line, so a sheet at shapes plus "Capo 2"
would be analysed in the wrong key unless a key override is stored. Staged
entries are the concert-pitch chords the engine read, and carry no key
override: the gallery shows exactly what the radar checked. Each is run
through the gallery's own `strictChords` and `cleanLine` before it is written;
one the gallery would refuse becomes a flag in the review, not a file.

### D408. Publishing goes to a dev database through the seed path

`make radar-publish` runs `publish` → `setEntryKey` → `tagEntry` from
`server/gallery.mjs` and `server/learn.mjs`, the sequence
`codes.mjs gallery-seed` runs, one entry at a time so each id comes back. The
target is `radar/data/dev-gallery.db` (the node adapter's SQLite, opened
through `HARMONY_ACCESS_DB`) rather than wrangler's local D1, because the node
path is the one the seed command uses and it needs no build. A dev URL is
written `[dev] /g/<id>/<slug>`, not a distonic.app link that would 404.
Production takes `RADAR_PUBLISH_TARGET=d1` **and** `RADAR_ALLOW_PROD=1`;
neither was set in this phase. `RADAR_AUTO_PUBLISH=1` makes `radar-finish`
publish `agree` entries to whichever target is armed.

### D409. The schedule

`com.lifeos.harmony.radar`, Mondays 07:00 local (the mini is on
Australia/Melbourne), running `radar/sync/run_weekly.sh` from the `yt-radar`
worktree while phase 79 is unmerged; repoint to `life-os-prod` when it ships.
It upgrades yt-dlp (pip, in the life-os venv it lives in — there is no brew
yt-dlp on the mini), then stands aside with exit 0 while a backlog process
holds `data/backlog.lock` **or** a backlog run has not finished Stages 1–3.
Weekly searches use `ytsearchdate30:` (newest first), since a relevance search
rarely surfaces last week's videos; backlog uses the spec's `ytsearch30:`.
A throttled metadata call takes ~26 s, so the weekly run caps them at 120
(`RADAR_MAX_META`), about 50 minutes at worst. Titles are triaged up to 4× the
video cap (minimum 100) before the cut.

### D410. Handoff lines replace, never append

Each run rewrites one `- Radar:` line in `harmony/HANDOFF.md`'s Current state
and the `- Last run:` line in `harmony/radar/HANDOFF.md`, which is registered
in `docs/handoff/projects.txt` so the dashboard has a radar row, then
regenerates the dashboard with its own script. Appending would break the
40-line limit within a season.

### D411. Stage 4: `claude -p --chrome`, manual fallback

`claude --help` (2.1.160) lists `--chrome` ("Enable Claude in Chrome
integration"), so Chrome mode runs the mini-written prompt with
`claude -p --chrome --permission-mode acceptEdits --add-dir ~/distonic-radar/sheets`.
The Air script needs only bash, ssh/scp and `open`; the mini writes the prompt
and a TSV of the queue, so the Air needs no node and no copy of the radar. The
phase-73 `make demo` target the spec points to has no ssh host (it records
locally), so the default host is the tailnet IP used everywhere else,
overridable with `RADAR_MINI`. Chrome mode could not be exercised from the
mini (no Chrome extension there); whichever mode runs is written to
`~/distonic-radar/last-mode`.

### D412. The showcase score measures harmonic substance, anchored by level

The first live backlog (Beato, LIMIT=10) scored every video 0–2 —
Wichita Lineman with 9 of 10 claims checkable, Now and Then 8 of 8 — because
the rubric asked how much *of the video* was about harmony, and those videos
also spend time on production and performance. The spec's intent is how good a
showcase the video is, so the rubric now scores the harmonic substance explained,
with anchored levels (3 = one specific move beyond the diatonic basics, clearly
explained; 4 = two; 5 = several, placed in sections). The threshold stays at 3.
Re-run: Wichita Lineman 4, Now and Then 3, Running Up That Hill 3; the guitar
technique and production videos stayed at 1–2. The model also wrote "Glen
Campbell (written by Jimmy Webb)" as an artist; parenthetical asides are now
dropped from artists before the song key is made.

### D413. The live smoke test, 2026-09-26

The three ids in the spec, whose titles were unverified: `6bU4R04fH4U` is Rick
Beato, "What Makes This Song Great? "Everybody Wants to Rule the World" TEARS
FOR FEARS"; `6AI6PG7oj7E` is Charles Cornell, "Hans Zimmer Only Used 3 Chords
To Make Interstellar Legendary"; `S05K4VT-2b4` is Jalock, "Why is this new
Japanese chord progression everywhere now?" — a progression, not a song, which
triage dropped. Beato's last 14 days held four videos, none a song breakdown.
Stages 5–8 ran on hand-written, `# test: yes` sheets for Interstellar,
Wichita Lineman, Running Up That Hill and Now and Then: four agree verdicts, one
comment draft (weekly only), one dev-DB publish, no engine_error. The sheets and
their staged entries were deleted afterwards; the smoke state stays under
`radar/data/smoke*`, apart from the real state. In one claim the model placed a
bridge by quoting its words; `scrubQuotes` cut it to "…" before it was stored.

### D414. Released: the radar runs from life-os-prod (2026-09-27)

After the merge to main and deploy (e724f6f7), `com.lifeos.harmony.radar`, the
Air script's default and the hub page all point at
`~/projects/life-os-prod/harmony` — the same tree every other job runs from —
and the yt-radar worktree is no longer in the path. One consequence handled
here: the run's handoff line used to be written into the checkout it ran from,
which in prod would leave `harmony/HANDOFF.md` modified, and deploy.sh refuses
a dirty prod tree. It now goes to the dev checkout's handoffs
(`RADAR_HANDOFF_ROOT`, default ~/projects/life-os), the files the dashboard
reads. The smoke runs were copied into prod's `radar/data/` so the hub keeps
showing them.

### D415. The backlog reads every title once; what the model says is kept (2026-09-27)

Owner: lower-view videos are fine, as long as the backlog is a one-off and its
raw data can be re-explored later without paying again. So, in backlog mode
triage reads **every** discovered title (`RADAR_TRIAGE_MAX`, default 5000), not
the top 4×LIMIT by views; views only order the single-song videos that fill
the LIMIT. Weekly keeps its cap of 100. A rerun skips every id already in the
DB, so no title is paid for twice.

Kept per video, in full: the triage answer (`triage_json`), the cleaned
claims reply with song confidence and showcase score (`claims_reply_json`)
and yt-dlp's metadata (`meta_json`) — transcripts still never (D402).
`make radar-rescreen SHOWCASE=2 …` re-applies Stage 3's bar to stored claims
with no model call and puts newly admitted songs in the sheet queue;
`make radar-export` writes a CSV row per video plus JSONL of every stored
reply and verdict. The state DB moves to life-os `data/radar.db`, the path
that earns a nightly verified backup, so the paid-for data survives the disk.

### D416. The radar yields to the rest of the box (2026-09-27)

Owner, testing Berceuse and reels while the backlog runs: it must progress
without taking the RAM or CPU they need. Three levers. **Priority**: the weekly
plist sets `ProcessType Background`, `LowPriorityIO` and `Nice 10` (phase
system-1's lever: on the M1, Background puts the job on the efficiency cores);
`make radar-backlog-bg` starts the backlog detached under `taskpolicy -b` and
`nice`, logging to `logs/radar-backlog.log`, so it also survives the ssh
session. **Pacing**: before every metadata call, triage batch, video and
comparison, `pace()` waits in one-minute steps while free memory
(`kern.memorystatus_level`) is under 20% or the 1-minute load is over 3× the
cores, logs the pause, and resumes by itself. Memory is the real gate; load is
only a backstop because other sessions keep it high. **Resumability** (already
there): a run killed anyway resumes where it stopped. `RADAR_MIN_FREE_MEM`,
`RADAR_MAX_LOAD` and `RADAR_PACE=0` tune or disable it.

### D417. The radar's valid songs join the calibration corpus, as video evidence (2026-09-27)

Owner: add the analyses from the radar's valid videos to the corpus Distonic
is calibrated against. They go into `bench/books/` — the corpus K-17 built
the scorer and the control-page chart for — as ordinary fixtures, with three
schema additions: `sources[].kind` (book | web | video; absent = book), an
optional per-fact `src`, and a `radar` block (song_key, video_ids,
generated, dropped counts) so a rerun rewrites a file instead of adding one.

**Kept apart.** A fixture is video evidence when all its sources are videos.
Every existing calibration number stays books-only; the videos get their own
block in `server/calibration.mjs` and their own section on the control page.
Claims a model pulled from captions are weaker than a book, and must never
move the books' numbers.

**Which songs.** Every video that passed Stage 3 and was compared against an
analysed UG sheet — agree, partial and disagree alike. Keeping only the
agreements would make a test set of what the engine already gets right.
Test-data sheets are never exported. Within a video a claim is left out when
the comparison blamed the sheet (the input cannot support it), when it is
about voicing (chord_quality — UG simplifies those), when the schema has no
field for it (cadences, patterns), or when its key or chord cannot be read
with confidence; every drop is counted in the fixture.

**Parsing.** Claims collected so far are free text, so keys, numerals and
chords are read conservatively (a lone "A" or "I" is a word; a chord must be
in the sheet, and is re-spelled the way the sheet spells it). From now on the
claims prompt also asks for structured `key`, `to_key`, `chord` and
`numeral` fields, which win when present. No model call: `make
radar-to-corpus` reads what is stored. It writes tracked files, so it refuses
to run in life-os-prod; run it from a checkout of main, then `make
calibrate`, review the diff, commit. The book validator's rule that a chord's
section must be declared is waived for video fixtures: a video names the
section without its key, and the scorer pins those chords to the song key.

### D418. The backlog runs under launchd, not nohup (2026-09-27)

The first real backlog (started 12:55 with `nohup taskpolicy -b nice …`) died
at 13:5x when the Claude Code session that launched it was restarted: nohup
survives a hangup, not the process group being killed. `make radar-backlog-bg`
now writes a one-shot plist (`com.lifeos.harmony.radar-backlog`, RunAtLoad,
no KeepAlive, ProcessType Background, LowPriorityIO, Nice 10) under
`radar/data/` and bootstraps it, so launchd owns the process. It refuses to
start a second while one runs. The run resumed where it stopped; nothing was
paid for twice.

### D419. Sonnet 5 thinks by default; the radar says how much (2026-09-28)

The backlog's comparisons ran ~2 min each, cost more than estimated, and 35
failed as "not JSON": Sonnet 5 runs adaptive thinking unless told otherwise,
thinking tokens count against `max_tokens`, and whole 4,000- and 12,000-token
budgets went to thinking with no text left. Extraction calls (triage, claims,
comment) now send `thinking: {type: "disabled"}`; the comparison keeps
adaptive thinking at `output_config.effort: "low"` (a real judgement), with
12,000 tokens of room. A reply stopped at `max_tokens` now fails at once
instead of being retried twice at full price. Measured on one of the failures:
24 s, 2,368 output tokens (1,476 thinking), complete JSON.

### D420. The corpus follows the radar by itself (2026-09-28)

Owner: new videos that meet the bar must reach the calibration corpus without
anyone running a command. When `radar-finish` compares anything new, it starts
`radar/sync/corpus_sync.sh` as a one-shot launchd job
(`com.lifeos.harmony.radar-corpus`, background priority). The script works in
its own worktree (`~/projects/life-os.worktrees/radar-corpus`, detached at
origin/main) because the corpus is tracked and life-os-prod must stay clean:
regenerate every `*-yt` fixture from the stored claims (no model call), `make
calibrate`, and commit only if a fixture or sheet changed (the artifact's date
alone is not a change). The pre-commit hook is the quality gate — build and
the whole harmony suite, including the schema and artifact tests; a refused
commit is not pushed. The commit is pushed to main as a fast-forward, retried
once from a fresh origin/main if another push got there first. Nothing is
deployed; the control page's chart catches up at the next deploy.
"The bar" is the radar's own: passed Stage 3, compared against an analysed UG
sheet, not test data, with a readable key claim. `RADAR_AUTO_CORPUS=0` turns
it off; `make radar-corpus-sync` runs it by hand. Proven: no change → no
commit; a changed song → +1 fixture, gated by 957 tests, committed.

### D421. The hub shows a run at a glance; weekly searches fixed (2026-09-28)

Owner: simplify the radar page on the hub to the relevant information. The
radar now writes `summary.json` beside each review: counts, the model cost,
what needs a person (chord sheets to find, comment drafts to post), the
showcase picks (agree verdicts by showcase score, with their draft comment and
gallery state) and the claims where the engine disagreed. `/hub/radar` opens
on the latest run's summary: five tiles, a "Needs you" box only when something
does, showcase cards, the engine's disagreements as type chips plus the first
eight, then links to the full review and calibration report. Earlier runs are
one line each; smoke-test runs are no longer listed. `node radar/cli.ts review`
rewrites a run's review and summary without a model call.

The first Monday run (2026-09-28 07:00) lost all five searches: yt-dlp
2026.08.19 no longer has the `ytsearchdate` prefix. Weekly searches now load
YouTube's results page filtered to uploads this week (`sp=EgIIAw==`); every
result's date is still checked against the window. Flat listings keep only
11-character video ids, so playlists in search results are dropped.

## Phase 82 — first-run UX, publish lifecycle, inventory, gallery growth, rival readings (2026-09-28)

Plan: `docs/plans/phase-82-first-run-ux.md` (the owner's revision 3, run zero
to one with no Decision STOPs). Numbered 82: DECISIONS runs to phase 79,
phase 80 is the reference books, and this plan absorbs the draft phase 81.
Branch `claude/distonic-first-run-ux-d98729` stands in for `first-run-ux`.

### D422. Flags are one server-side list, written into the page

Every block after P is behind a flag, and a failed block must never hold the
others. The list lives in one place per platform — `FLAGS` in wrangler.toml's
vars, `HARMONY_FLAGS` for the node adapter — read by `server/flags.mjs` to open
routes and written into `<meta name="distonic-flags">` on every page the
server serves. `src/lib/flags.ts` reads the meta tag (`VITE_FLAGS` when no
server wrote one: vite dev, tests). Switching a block off is an edit and a
deploy, never a rebuild, and the page and the server cannot disagree. Unknown
names are dropped. Rules have their own flags (`readings.r1`, `.r2`, `.r3`).
With every flag off the page is what it was before this phase; the old tests
still run that way.

### D423. Identity v2: strict for identity, loose for search; the library keeps "one name, one song"

`identityKey` (NFKC, full case fold, every letter/mark/digit of every script,
whitespace collapsed; articles, "feat." and qualifiers kept) is identity for
ownership, duplicates and gallery groups. `searchAlias` (Latin diacritics off,
leading "the" off artists, "feat." and brackets off) is only for finding
candidates. `NORMALISER_VERSION = 2`. The server imports the same file — that
is the plan's "mirrored in server/": one source, not two copies that drift.

"Unknown artist" (and its four translations, "unknown", "n/a") is stored as no
artist. In the **gallery** an artist-less chart is grouped with nothing
(`groupKeyOf` appends the entry id). In a person's **own library** an
artist-less song still groups by title: the owner's rule for that list was one
name, one song, and nothing in it comes from a stranger. Note keys are never
recomputed.

### D424. Section headings leave the browser as a closed vocabulary

P1: before publishing, each heading becomes one of intro, verse, pre-chorus,
chorus, bridge, solo, interlude, outro — with the number it carried (roman
numerals read), `Middle 8` read as bridge, a few other languages' words
(couplet, estribillo, refrão, サビ…) mapped — or `Section N`, N its place in
the song. The server's grammar check stays as the second wall. The wire test
puts distinctive private words in headings, directives, words and notes and
searches the serialised request.

### D425. The publish lifecycle: edit token, revision, versions, 409, 410

Server: `POST /api/gallery` mints a 32-byte token (SHA-256 stored), answers
201 with it once; the exact chart again is 200 with the existing id and no
token; the same known song as another chart is 409 naming the group's face,
and `mode: 'version'` publishes beside it. Versions are numbered inside the
INSERT under a unique `(song_key, version)` index and retried on conflict.
`PUT` needs the token and the current revision (409 otherwise); `DELETE` hides
with `hidden = 3` (owner-unpublished; 1 stays the takedown, 2 merged). A chart
that is hidden, merged or unpublished answers 410 to a new publish or a new
version. The legacy `POST /g` keeps phase 72's behaviour for old clients.
Client: `src/lib/publishing.ts` is the plan's table; an edited sheet inherits
the published sibling's entry and token and is marked `stale`, so Save updates
the page instead of making a second one. A duplicate answer stores nothing.
A timeout after the server stored the chart leaves this browser without the
token — the retry then reads "already in the gallery"; accepted and documented
(docs/publishing.md).

### D426. Library files carry edit tokens

Export writes the token with the song; import brings the edit rights with it.
It is the user's own file and the only recovery besides "publish another
version". docs/publishing.md says to treat the file as private.

### D427. Dynamic imports of the app's own modules are allowed

The plan wants the autocomplete lazy-loaded and no bundle growth; the
guardrail banned `import(` everywhere. It now allows `import(` with a relative
literal only — a chunk from this origin — and still fails on anything else.
The combobox, the move finder and the 118 KB progression index are split off;
the main bundle is 358.8 KB gzip against the 361.8 KB baseline.

### D428. Admin token for the inventory swap

The swap route (`POST /admin/inventory/swap`) answers to the control page's
Access owner, or to `x-admin-token` equal to the Worker secret `ADMIN_TOKEN`
(constant-time, ≥ 32 chars, absent = off). A script cannot pass Access's
owner-email check, and the load must be scriptable. The key lives in
`config/harmony.admin.key` (gitignored).

### D429. Songs like this: key tags, one song once

`tagEntry` also stores the home key as a pseudo-concept `key:<pitch class>
<mode>` (ordinal −1), so "songs like this" can match same key and mode without
a schema change. Up to six when `growth` is on, three otherwise; never a
version of the song on screen; one row per group.

### D430. The worked example is bundled, chords only

Block 6 moves the front page's example off the pinned share link: "You and Me"
(the owner's song) as chords and section names in `src/lib/examples.ts`, with
Hotel California, Creep and Yesterday as cards. No request, works offline.
The share link and both share decoders stay (old links keep working); only the
UI that created share links is gone under `ui.share`.

### D431. Staging is a workers.dev Worker with its own D1

`wrangler.toml [env.staging]`: `distonic-staging` on workers.dev, D1
`distonic-staging`, every flag on (R1 and R2 included, for acceptance), no
route to distonic.app, no Access (so no control page there).

### D432. Deployed, with these flags (2026-09-28)

Production Worker `f09797ef` (rollback: `npx wrangler rollback a868f542-f273-4e18-888b-90ba808d0fa3`),
D1 at schema v10, backfilled to identity v2, key tags added, inventory loaded.
Staging `distonic-staging.ncn6dhrwjj.workers.dev` (Worker `fd74a4f2`) ran
first on a copy of production's D1; every check passed there before
production was touched.

| Flag | Production | Why |
|---|---|---|
| ui.toolbar, ui.save-dialog, ui.share | on | acceptance passed on staging and production |
| inventory | on | 183,201 artists, 75,863 songs; all sample queries hit |
| votes, growth, home | on | acceptance passed |
| readings, readings.r3 | on | R3 held-out false alarms 0/256, combined displayed 0/253 |
| readings.r1 | off | held-out false alarms 123/258 (47.7%) — the "opens or closes two sections" clause admits IV and V in most songs |
| readings.r2 | off | 3 held-out negatives, under the 20 the gate needs; 2/17 (11.8%) on tuning |

Normaliser v2 collisions on production: none (39 rows re-keyed, 0 merged,
0 split, 0 joined; `bench/reports/normaliser-v2-collisions.md`). No source is
dead. The liner-notes branch has not landed, so no regeneration was run. The
production smoke's throwaway song and its second version were unpublished by
the script, and its request was deleted.

### D433. Owner's answers to phase 82's open questions (2026-09-28)

- Library files keep the edit tokens on export (D426 stands): the file is the
  way to take edit rights to another device.
- In a person's own library an artist-less song keeps grouping by title
  (D423 stands); in the gallery it never groups.
- The mini's fallback serves the same blocks as Cloudflare — see D434.

### D434. The node fallback reads the Worker's flag list

`server/app.mjs` takes `HARMONY_FLAGS` when set, otherwise the top-level
`FLAGS` line of `wrangler.toml` (never an `[env.*]` block's). One list for
both platforms: if distonic.app ever falls back to the mini's tunnel, the
visitor gets the same site, and switching a block off is still one edit. The
mini's `data/harmony.db` is rebuilt from D1 nightly by the mirror job, so the
phase 82 tables, including the inventory, arrive there by themselves. server/
app.test.mjs pins `HARMONY_FLAGS=''` because it tests the pages as they were;
lifecycle.test.mjs tests them on.

### D435. Cloudflare Workers Paid (2026-09-28)

The owner moved the account to the $5/month Workers Paid plan after hitting the
free tier's daily D1 row limit (100k). Headroom now: D1 up to 10 GB per database
with 25 billion rows read and 50 million written a month included, and a
10 MB compressed Worker. Nothing was changed to use it. `make cf-size` still
holds the Worker to 3 MiB, and the inventory keeps its ≥ 2 sitelink floor,
because the plan's 80 MB peak target, not the plan limit, set both.
Dropping the floor to 1 would bring back ~95k artists (81 MB peak) if
suggestions ever feel thin.

### D436. After publishing, the link and Undo; Share on a published song is only the share options (2026-09-28)

Owner: after Save with "Add to the gallery", the dialog is the link (copy,
X / Reddit / WhatsApp / Facebook) and an **Undo** button — no heading, no
"Your song is live", no OK; a click outside or Escape closes it. Undo takes
the page down (hidden = 3, as Unpublish) and the song stays in the library.
An update of an already-published song shows the link without Undo (undoing
an update would mean restoring the old chart, which nothing stores).
Share on a song already published — yours, or a gallery page — opens only the
share options. Share on a saved song that has a title and an artist publishes
at once with no form; the form appears only when something is missing.
Every page also has a way home now: the wordmark or "← Distonic" top left on
/g and /g/requests, and "← Learn by ear" on a concept page (the /learn pages
already had the wordmark).
Unpublished by its own publisher (hidden = 3, Undo or Unpublish) is not a
takedown: publishing the same chart again revives the same page — same id,
a new edit key. A takedown (hidden = 1) and a merge (2) still answer 410.

## Phase 83 — gallery + song-view polish (2026-09-28)

Plan record: `docs/plans/phase-83-gallery-polish.md`. Taken without a STOP,
smallest option that keeps the tests green, as the brief asked.

### D437. The overview sits above the piano, and the map's name moves onto the map

"Between the key pill row and the first section of the chord map" admits two
places; above the piano is the one visible without scrolling on a phone. The
"Chord map" caption, which sat at the stage's top left, now heads the map
itself, since the stage's top is the overview. The sheet view shows the same
block above the sheet.

### D438. The key line's reason is computed from the chords, not from `evidence[]`

The detector's evidence strings are English debug text with scores in them.
The reason clause is chosen from what a reader can check: a modal key names
the chord that makes it that mode; otherwise the tonic chord as where the
sections rest (half or more of section ends) or as the chord it keeps
returning to. The competence ladder is one register since the level control
went (loadPrefs pins explainLevel to 2), so there is one wording.

### D439. Links go only to pages about exactly that chord

The brief lists modal mixture, phrygian/neapolitan and chromatic lines; /learn
has no pages for those. Outside chords link where a page is about exactly
them — secondary dominants, borrowed iv, ♭VII — and are plain text otherwise,
rather than pointing at the nearest page and teaching the wrong idea.

### D440. The front page's example cards close on their tonic

Hotel California and Creep (phase 82, D430) ended every section on the V
chord and on Cm, which the songs themselves do not; the engine read them as
F# Phrygian and C major. A closing Bm and G bar fixes both (B minor; G major
with the borrowed iv as its move) — the charts were wrong, not the engine.

### D441. Block 3 has no flag

The brief asks for the strip's components and strings to be deleted, not
hidden; a flag would keep the dead code alive to switch back to. The Remix
library function (`src/lib/publishing.ts remix`) stays: it is a row of the
phase 82 lifecycle table, tested, and costs nothing; only its button went.
The server still answers `like` and `versions` with an entry; the app no
longer draws them, the crawler page still lists other versions.
`pasteYourOwnHint` was already unused before this phase and is left alone.

### D442. The accent is Save's green; no new token

The app has one accent green (`#7ad898`), written as a literal, and one
theme; there is no token system to add an orange token to. New song and Save
share one class string (`ACCENT` in SongBar.tsx), focus ring included.

### D443. Flags

`overview`, `stage.compact`, `ui.accent-new-song`, all on in production and
staging (wrangler.toml), following D422. Block 3 is unflagged (D441).

### D444. Thumbs are small and under the overview; a thumbs down asks for one line (2026-09-28)

Owner: the 👍/👎 buttons were at the foot of the chord map. They are now
smaller (32px) and sit right after the overview, before the piano. A thumbs
down opens one box and Send; the comment goes to `POST /api/feedback` (flag
`feedback`) with the page's id, and the server stores it beside what the page
said then — title, artist, key — and the same opaque voter hash as a vote
(table `feedback`, migration v11). Nothing is published. The control page
lists them, unread first, with "mark read". Limits: 1,000 characters, ten a
day per browser, thirty per address, 500 a day in all. The About page's
privacy text names the route in all five languages. The comment is the
person's own words, typed on purpose, so it is stored as typed (control
characters stripped) and shown escaped; it is not encrypted like a /report
sheet, which can carry someone else's lyrics.

## Gallery polish 2 (2026-09-28)

Branch `gallery-polish-2`. The owner's answers: Toxic stays C Phrygian (no
engine retuning); the ~95k extra artists go in.

### D445. The inventory takes artists with one Wikipedia article

`inventory/sources.json` floor 2 → 1 sitelinks, rebuilt from this morning's
cached raw files: 183,201 → 277,992 artists (+94,791), songs 75,863 → 75,861
(the rebuild's dedupe, not a loss). Loaded to staging and production through
the admin swap; production D1 43.3 MB after the swap, 74 MB peak on staging
with both generations present.

### D446. Outside-the-key chords live in the key row (A)

Every non-diatonic chord in the song, in playing order, sits right of the
key's own pills behind a thin divider and an "Outside the key" label, in the
existing outside colour (NON_KEY), numeral always shown; a click sounds it and
selects where the song first plays it, like a diatonic pill. Under 640px the
group takes its own line. The overview's outside line is dropped while the
strip carries them (flag `strip.outside`).

### D447. Thumbs sit on the overview's title line (B)

32px buttons at the right of the "Overview" heading row, no block of their
own (flag `thumbs.inline`); the thumbs-down box opens as a small panel under
them rather than pushing the page down.

### D448. Liner notes: written offline, validated, served only while live (C)

`liner/` generates on the mini (`npx vite-node liner/cli.ts generate <id>`),
never in the Worker, so no model key lives on Cloudflare and nothing is
generated per visitor. Model `claude-opus-5` through the official SDK
(dev dependency only), adaptive thinking at high effort, structured output
against a JSON schema, server-side refusal fallbacks on. The payload is the
engine's reading — sections in order with each chord's numeral, role,
position, tones, outside notes and the voice-leading into the next chord,
computed in `liner/payload.ts` so the prose names real semitones.

The validator refuses: a section with an outside chord or a detected move and
no paragraph; paragraphs out of the song's order; a diatonic-only section
without its "stays inside" clause; a paragraph naming fewer than two concrete
facts of this song (at least one chord); banned words ("suddenly", "magic",
marketing adjectives, the prompt's own example phrase) and exclamation marks;
any quotation of more than three words (lyrics); a chord note that defines a
chord type; an opening (first six words) or a sentence that another song's
notes already use, or two openings alike within the song. One repair attempt
with the reasons; if it still fails, nothing is stored and the page keeps the
template text unchanged. The English is translated into fr/es/pt/ja one
language per call (four schemas in one call exceeded the structured-output
grammar limit).

The /learn links are the engine's, not the model's (`withEngineConcepts`):
the model once linked F in Toxic to the borrowed-iv page and the verse to
"three chords", both wrong. Table `liner_notes` (migration v12) holds all five
languages; a row is served with the entry only while `live` and while the
chart's fingerprint is the one it was written for (flag `liner`). Toxic is
the only live row until the owner approves the tone; cost for Toxic ≈ $0.80
(six calls, two English attempts).

## Phase 85 — song notes at $0, pilot (2026-09-29)

Plan and results: `docs/plans/phase-85-song-notes-pilot.md` (§10).

### D449. theory/ is the one implementation of musical arithmetic; tonal is its oracle

`src/lib/theory/` (exact: pitch classes, directed/shortest distances,
spelling, named intervals, nearest-tone voice-leading; conventions: 55 chord
families, modes, brightness, degrees) imports no tonal. Every table entry and
13,000 random intervals are cross-checked against tonal; a disagreement fails
the build and is settled by a fixture plus a line in `CONVENTIONS.md`, never
by deferring to either library. Four deliberate differences (m7♯5 spelling,
m9♭5 order, enharmonic and extension slash basses) and the ambiguous suffixes
(`2`, `alt`) are pinned. The engine reads BRIGHTNESS, the circle of fifths and
scale degrees from theory/ (outputs unchanged). tonal is still shipped: the
engine parses chords with `Chord.get`, and making tonal dev-only means porting
that to `readChord` — the cross-check is what makes that port safe.

### D450. The song notes are written from a ledger, never from a model

Payload → rank (interest.ts scores, plus chord-tone paths and cadences) →
plan (a `Slot[]` ledger; required = every chord outside the song's key and
every detected move, in order) → pool frames with holes → checks. Every note
name, interval word and count is a value computed with theory/ and inserted;
a frame containing one as text is refused. Output is a pure function of
(chart, language, pool version). Runs in the browser for every song; gallery
songs may be cached as writer `notes-v1`.

### D451. "Outside the key" means the song's key; section keys are never written

A chord the engine read against a section's own centre is described only by
its notes outside the song's home key (`outsideHome`, computed with theory/),
without its section-relative numeral or relationship. A key lift is written as
motion — "plays the verse's chords again, moved up a semitone" — never as a
new key.

### D452. Chord-tone paths only lead when they touch an outside note or respell a pitch

A path through the key's own notes is a scale fragment; letting it lead
dressed up the plain four-chord song. Paths are bounded (three per section,
three pitches at least, no tone revisited, loops closed once) and carry the
basis "chord tones; voicing unknown": prose says "a voice through the chord
tones", never "the top note".

### D453. Candidate readings: only primary tests count, plus three named cases

`relationshipCandidates` returns the engine's primary relationship tests that
fire; the fallbacks `classify` reaches only when all else declined are a
reading only when nothing else is. Added: III / V/vi in a major key (with the
leaning tone and whether vi follows), ♭II / subV only when a dominant ♭II
resolves to I, ♭VII / backdoor only with iv before it.

### D454. The liner switch and the writer live in D1 settings, set from the control page

`settings.liner` (on/off) and `settings.writer` (`model` | `notes-v1`) override
the `liner` flag in the vars when set; writer `notes-v1` turns the page's
`notes` flag on. Unset, everything behaves as before the pilot. `/g` serves
only the active writer's live row. Approve on the Notes tab writes the
proposed notes live as `notes-v1`, refused if the chart changed since the run.

### D455. The offline loop runs through a file queue when `claude -p` cannot

`calib/lib/model.ts`: backend `claude` (`claude -p --setting-sources local`)
or `queue` (prompt files answered by any Claude session). On 2026-09-29 the
mini's CLI login had expired (401), so every model step of the pilot — 39
claim extractions, 11 pool drafts, 38 judge calls, 3 proposals — was answered
by Claude Code subagents through the queue. Answers are cached by prompt, so
reruns are free.

### D456. Pool drafts pass mechanical filters before a person reads them; nothing is reviewed yet

Holes the variant binds, no literal note name / interval word / count, banned
phrases, voicing words, definitions, number agreement a hole cannot promise,
claims no fact carries ("only", "each time"), a doubled article, a path frame
without `{path}`, near-duplicates, eight words shared with any reference
source, and a real rendering through the checks. The same rules lint the seed.
Pool en-3: 148 seed + 56 drafts, every entry `reviewed: false` until the
owner reads `calib/pools-review-en.md`.

### D457. Distonic has its own repository; the radar runs from the live checkout (2026-09-29)

Supersedes the location in D414. The code moved from life-os `harmony/` to
github.com/1K9M/distonic with the `harmony/` nesting kept, so every
`../config`, `../data` and `../logs` still resolves (in the live checkout
those three are links into life-os, which keeps the secrets, the databases and
their nightly backup). Cloudflare stays production (ADR-014); the mini
fallback and its jobs, the radar included, run from
`~/projects/distonic.worktrees/live`. Plists live in `harmony/ops/launchd/`
and keep their `com.lifeos.` labels so life-os's watchdog still monitors them.

The leftovers found afterwards (Kirk K-30, 2026-09-30) were in scripts, a
plist and docs, which the standalone guard does not scan by design: `make
inventory` ran life-os's venv (the build is standard library only, so it is
now plain `python3`), and traffic-recap logged into life-os-prod (now the live
checkout's `harmony/logs/`, like its siblings). The code layer was already
clean.

## Phase 80 — the owner's books (2026-09-27, ported 2026-09-30)

Written on life-os branch `claude/distonic-music-theory-model-25f0c3` before
the repository split (D457) and never merged; carried over here as it stood,
with its decisions renumbered from D419–D421, whose numbers main had since
used. Only `bench/readings/books-keys.json` had reached this repository.

### D458. The books are the owner's reference, and the engine should know them

Owner: "please take the books into account as i also bought them separately
and it's part of my knowledge now." Seven books — Pedler, Doll, Nobile,
Rooksby, Hodge, Vogl, *Fretboard Logic* — live as text outside the repo at
`~/projects/life-os/data/music-theory/`. Until now they had been used once,
for the D320 cross-check that was abandoned; no fixture cites them and no
weight came from them.

They are to be read in full and used: as a second analyst beside Pollack, as
the source of the harmonic devices the engine cannot yet name, and as the
check on the glossary's definitions. Plan: `docs/plans/phase-80-books.md`.

What is committed stays what the fixture rule already allows — a key, a
numeral, a device name, a chapter and a page. No book prose and no lyric
enters the repository, and none reaches the site. Book evidence is scored
apart from web and video evidence, the same separation D417 made for videos.

### D459. Three of the six book texts had lost their accidentals

The first conversion (pandoc for EPUB, pdftotext for PDF) produced text that
read cleanly and was wrong wherever a flat or sharp mattered, which in a
harmony book is everywhere. Each book lost them differently:

- **Pedler (EPUB):** the flat is a 5×14 px inline image, used 1,534 times.
  pandoc wrote `[]`, so "E♭" read as "E[]".
- **Hodge (EPUB):** flat and sharp are two images each (`cflats`, `csharp`
  and their `1` variants), 97 and 59 uses. Identified by looking at them, not
  by their filenames.
- **Nobile (PDF):** the music font maps ♭ ♯ ♮ and ′ to control bytes
  0x02–0x05, which print as nothing. "♭VII–I" read as "VII–I". Mapped from
  context; Nobile writes a major II as "II♯".

All three texts were regenerated in place with line numbers unchanged, and
every reader that had used them rechecked its records against the fixed text.
Pedler's readers had read the `[]` as flats and changed no keys; Nobile's had
guessed, and about 46 records changed ("Respect" F♯m–B, not Fm–B♭; "Jump"'s
solo in ♭II, not II).

The lesson generalises: check a converted music text for accidentals, by
count, before reading it. A clean-looking conversion is not evidence.

### D460. Section 3 was re-aimed at the engine, and the books agree with the annotators

The owner approved section 3 "as long as … this is enrichment of the current
engine". As first planned it added book truth to fixtures, 39 of 43 with no
sheet, which improves the ruler and not the engine. It was re-aimed (plan
amended first) at the 159 songs a book and Billboard or RS200 both cover,
where the engine can be run on real chord data.

What came back (`bench/reports/books-vs-engine.md`):

- **Wherever a book and an annotator both state a key, they agree** — once
  seven book keys that were a section's, a transcription's or a final
  chord's were moved out of `key` (§3c). The earlier "10 disagreements" were
  mostly that category error, the one D320 warned about.
- **The engine is wrong on 27 of the 159**, and a book has something to say
  about every one. Nearly all are one error: it crowns the fourth or fifth
  (F Lydian for C, G Mixolydian for C, C Dorian for F). The books' accounts
  of those songs are Nobile's half cadences and section-boundary cadences
  and Doll's rogue dominants and centric ambiguity — the evidence section 4
  ranks.
- The four scored fixtures all miss: two by the fourth/fifth, two with the
  tonic right and the mode called Lydian (Yesterday, Africa).
- Four fixtures now carry `truth.disputed` (Eleanor Rigby, I'll Be Back,
  Happiness Is a Warm Gun, Lucy); two catalogue songs stay genuinely
  disputed between books (Tomorrow Never Knows C/G, Sweet Home Alabama D/G).
  Scoring is unchanged: `run.ts` scores `song_key` only.

Nothing here tunes anything. Each engine-wrong row carries its split, and
section 5 may tune only on `tuning` rows.

### D461. Six more books join the library (2026-09-30)

Owner: add these for model training. Aldwell, Schachter & Cadwallader,
*Harmony and Voice Leading*; Levine, *The Jazz Theory Book*; Temperley, *The
Musical Language of Rock*; Stephenson, *What to Listen For in Rock*; Spicer &
Covach (eds.), *Sounding Out Pop*; Moore, *Song Means*. Same terms as D458:
text outside the repository, facts and citations in. Temperley and Levine
were on the corpus plan's "not held" list.

D459's lesson held: five of the six lost their accidentals, each a new way.
Aldwell's music font came through as ∫ ∏ π (♭ ♯ ♮, confirmed by "the exotic
key of B♯ major"); Levine's .mobi used inline images (♭ 1,256, ♯ 462);
Stephenson's PDF put ♭/♯ in control bytes, which pdftotext drops and PyMuPDF
decodes by font (so Stephenson, Temperley and Sounding Out Pop were
extracted with PyMuPDF); Moore's scale-degree carets were a stray glyph.
*Sounding Out Pop* is an OCR scan — prose keys survive as words, charts do
not. Eight readers, one per book and two each for Aldwell and Levine.

The catalogue goes from 1,459 to 2,382 songs, and the songs with real chord
data from 63 to 96 in Billboard and 119 to 156 in RS200 — the set section 3
can score the engine on. Concepts with no engine equivalent go from 319 to
627. The strongest new claims against the engine, for section 4 to weigh:
Temperley counts ♯4 as evidence *against* a tonic where `key.ts` rewards the
Lydian ♯IV; his chorus-cadence counts put IV–I (31%) far above ♭VII–I (6%),
the opposite of the engine's weights; Aldwell's and Levine's German sixth is a
predominant the engine would call a tritone substitution; Stephenson and
Levine both say secondary dominants in their repertoires often do not
resolve, so `tonicises_target` is often the wrong reason.

### D462. Section 4: what the books say that the engine cannot, checked against the code (2026-09-30)

The 1,390 concepts group into 71 themes (`bench/library/themes.json`): 31
gaps, 28 refinements, 11 claimed conflicts, and 188 concepts out of scope
(notation, technique, lyrics, production). `gaps.ts` ranks them by books,
songs, corpus songs and engine-wrong songs → `bench/reports/books-gaps.md`.

The readers' "no engine equivalent" was a lead, and the code check proved
why: of the 39 themes checked (the top 30 by score and every conflict), none
is fully covered, but 21 are **partial** — the engine has half of it — 9 are
real gaps and 9 are **conflicts** confirmed in the code, with numbers from
Billboard and RS200:

- **Secondary dominants that do not resolve.** 1,839 chords labelled
  secondary dominant; the target follows 742 times (40%); every one is still
  told "tonicises". The most common false sentence the app writes.
- **Cadence weights.** `key.ts` scores ♭VII→I (1.6) above IV→I (1.4). RS200
  section ends put IV before I as often as V (dt 40% / tdc 41%), ♭VII 9–17%.
  Temperley's order holds, his exact shares do not. V–IV–I is scored as
  plain plagal; chained plagal (♭VII–IV–I) is cancelled by the vamp filter.
- **Where key evidence comes from.** 186 of the 227 wrong homes are the first
  chord's root. Removing the first-chord rule costs 7 points; it needs a
  condition, not deletion. ♯4 never counts against a tonic: 35 Lydian homes
  sit a fourth above the annotator's key, and a scratch Lydian penalty
  without the ♯IV bonus cut them to 13 at no gain overall — so ♯4 is a check
  on the first-chord rule, not a fix alone.
- **Flat-side triads** called "borrowed" in 207 songs whose key is right;
  **blues** I7/IV7 read as V/IV and borrowed (20 twelve-bar songs);
  **augmented sixths** heard as tritone subs (rare: 2 songs); **apparent
  tonic** (I6/4 counted as tonic, 22 songs).
- Not a conflict after all: nothing penalises rock's V→IV root motion.

The glossary (`glossary-check.json`): 16 of 25 entries agree, 5 imprecise,
4 differ (the alias "borrowed", suspension, modulation vs tonicisation, the
case of Roman numerals); the books treat perfect, plagal, deceptive and half
cadence, relative and parallel as basic words the glossary lacks although
the app uses them.

Nothing here changes `src/`. **Decision STOP** — which rules section 5
builds; the report's "rule it would take" and "how to measure it" per theme
are the menu.

### D463. Phase 86: the books' rules, built in one unattended run with a gate per block (2026-10-01)

`claude/books-gaps` (phase 80 §4, report-only) was fast-forwarded into
`main` locally — main is not pushed; `books-rules` carries it. Blocks 0–8 of
`docs/plans/phase-86-books-rules.md` ran without decision stops. Each block
kept or reverted by GATE: tests green, smoke failures not up, tuning not down
by more than 0.5 pt, held-out not down, main bundle ≤ 362 KB. Parameters
chosen on tuning only; held-out opened once per block, for the gate.

BENCH is the recap's number, made a script (`bench/keybench.ts`): engine
home tonic against the first annotated key, songs with ≥4 chords, tuning
883 / held-out 404 — it reproduces 81.3% / 84.7%. Wrong homes are sorted
into five exclusive classes (Lydian a fourth up, other fourth, fifth,
relative ±m3, other) plus a cross-cutting count of wrong homes equal to the
first chord's root (186 at baseline, as phase 80 found). SMOKE is
`make smoke-books` (library songs where a book states the recording key — 59,
not 58, because temperley2013 adds one — plus the 65 frozen books-keys rows;
37 failures at baseline) and the full suite. Report: `bench/reports/books-rules.md`.

### D464. Four corpus papers join the library as numbers, not prose (2026-10-01)

declercq2011 (Popular Music 30/1), temperley2013 (JNMR 42/3), declercq2017
(JMT 61/2), temperley2011 (MTO 17/1). PyMuPDF rawdict; accidentals checked
first — Temperley 2011's flats were inline images and are re-inserted by
position (59), its scale-degree carets marked `⟨glyph⟩`. A new `fact`
record carries a paper's numbers exactly as printed with page and
table/figure (`facts.json`, 81 facts); readers wrote everything else in their
own words (no 12- or 8-word run shared with the text after two fields were
rewritten). 55 new concepts went into existing themes; no theme was added.
`data/music-theory/SOURCES.md` lists all 17 sources with SHA-256;
`make library` = build → crosscheck → gaps. Papers' tables that exist only
online (Temperley 2011 Tables 1–6) and figures that are images
(Temperley 2013 profiles) are not in the library.

### D465. The benchmark carries the corpora's form; scoring stays one section (2026-10-01)

Billboard's line labels and RS200's `.har` form travel on `BenchEvent.section`
/ `BenchSong.sectionNames` into `ChordOccurrence.sectionName` and a new
optional `formSection`. Scoring sections stay one per song, so every number
stays comparable with earlier phases; `bench/keybench.test.ts` proves the
plumbing key-neutral with the form-reading rules switched off. The RS200
form reader moved from `bench/readings/sources.ts` to `bench/adapters/form.ts`
unchanged (readings eval identical). Key rules read the form through
`formSection ?? sectionIndex`, so in the app — no `formSection` — they read
the sheet's own sections.

### D466. "Tonicises X" only when X comes next; otherwise dominant colour (2026-10-01)

A secondary dominant whose next chord with a different root is not the root a
fourth above keeps its numeral V/x and relationship, but is explained as
dominant colour ("A7 is shaped like a lead-in to D, but it goes to G instead
— the pull of a dominant without the landing."); ending the song on it is not
a landing. `AnalysedChord.landing`. Billboard + RS200 DT: 1,839 secondary-
dominant changes, 1,069 false "tonicises" claims in 246 songs → 0 (phase 80's
1,097 used the next chord change; a held A7 A D now lands). Stephenson,
Levine; Doll's "rogue dominant".

### D467. bIII, bVI, bVII in a major key are rock's own chords first (2026-10-01)

Explained as a native rock chord, then "also described as borrowed from the
parallel minor"; the relationship stays `modal-interchange`. 573 of 609 such
chords (118 of 121 songs) change wording; the other 36 never carried a
borrowing line. Stephenson, Temperley; declercq2011 Table 9 (bVII, bVI, bIII
co-occur, r .37–.48).

### D468. Glossary: four entries corrected, six cadence and key terms added (2026-10-01)

Fixed per `glossary-check.json`: modal interchange (some books also call
secondary dominants "borrowed"), suspension (older sense: any held-over note
that steps down), modulation (a two-chord detour is tonicisation), Roman
numeral (some books write all capitals). Added perfect, plagal, deceptive and
half cadence, relative key, parallel key — terms, not bare "relative", so
"relative to" is not underlined. English in own words; FR/ES/PT/JA
machine-translated, marked by a REVIEW comment per locale (a runtime flag cost
bundle bytes). Japanese already had 同主調/平行調 and Portuguese homônimo, so
those were not duplicated. Level-3 wording for the new phrases was folded into
level 2 and the translations tightened to stay under 362 KB.

### D469. Cadence weights: bVII→I 1.6 → 0.4, V→IV→I 2.2, chained plagal kept (2026-10-01)

`TUNING.cadencePlagal` 1.4 (unchanged), `cadenceBVII` 0.4, `cadenceVIVI`
2.2; a bVII→IV→I landing is exempt from the vamp gate. References:
declercq2011 Table 4 p.16 (pre-tonic IV .396, V .269, bVII .132), Table 7
p.17 (V–IV–I 292, bVII–IV–I 146), temperley2011 Table 4 p.5 (V–I 32%, IV–I
18.5% of songs, bVII under 5%). BENCH was flat over the grid — one scoring
section means one landing per song — so ties went to the app-like measure on
tuning songs (65.2 → 66.1%). Letting BENCH see cadences at the form's section
ends was tried: 81.3 → 79.4 with the old weights, 80.1 at best; rejected.

### D470. A section ending on V before I, IV or vi is evidence for home (2026-10-01)

`TUNING.halfCadence` 4, `halfDiatonic` 0.75: closing root V of the candidate,
next section opening on I/IV/vi, at least 75% of the closing section's chords
diatonic to it. Whole-song scoring only, so ambiguity windows still see a
pivot. Tuning 718 → 735 (weights 0.5–8 × shares 0.6/0.75/0.9). BENCH 81.3/84.7
→ 83.2/86.6; smoke failures 37 → 29. declercq2017 Table 15 p.22,
temperley2011 §8.3, Nobile, Doll. R1 held-out false alarms 47.7% → 47.3%: the
rule changes the key, not R1's own logic, which still reads a V ending as a
vote for a rival.

### D471. A first chord that opens another section decides up to 0.95 (2026-10-01)

`TUNING.openerRepeat` 0.05 raises the first-chord threshold (0.90) when the
first chord's root opens another section. Tuning 735 → 739; BENCH 83.7/87.1;
smoke 26. Reading the first verse or chorus instead tied on tuning and lost
on the app-like measure — until the ♯4 check (D472).

### D472. The first verse or chorus opens the key, checked by ♯4 against a tonic (2026-10-01)

`settleHome` reads the first verse/chorus/refrain opener; `TUNING.sharpFour`
0.25 charges a candidate for every chord carrying its raised fourth, in every
mode (Temperley's supermode; recap §4 rule 4). Tuning chose 1.5 (751); above
0.25 Toxic's key, the pinned misdetection fixture and the liner payload
regress, so 0.25 (745) ships. BENCH 84.4/87.1, smoke 21, first-chord errors
123 → 61 on tuning — but Lydian-a-fourth-up rises 22 → 34 on tuning, app-like
held-out 70.0 → 68.8, books calibration 30 → 28. Kept by the gate; the
trade-off is the first thing to revisit.

### D473. The weight fit was not worth shipping (2026-10-01)

Block 7's coordinate search on tuning (section- and song-edge weights, the
first-chord threshold and repeat bonus, the three cadence weights, an Ionian
prior over 1.0–1.8 against temperley2013 Table 5) moved one constant
(section edge 2 → 1.5) for one song, 745 → 746. The bar was +0.5 pt, so
nothing was written back and held-out was not opened. The hand-set weights
are at a local optimum; the gains came from new evidence, not re-weighting.
`bench/reports/rejected/07-weight-fit.md`.

### D474. The 362 KB bundle budget was spent on words, then clawed back (2026-10-01)

The phase started at 359.7 KB. Block 3's text in five languages first
measured 364.5; one sentence per level, level 3 folded into level 2, two
glossary entries beyond the brief dropped, runtime review flags replaced by
comments, three optional aliases dropped and the translations tightened
brought the kept state to 361,990 bytes with every rule shipped. There is
no room left: the next rule with code needs the budget raised or something
moved to a lazy chunk (`song-index.json`, 244 KB raw, is eager in
`identify.ts`).

### D475. The benchmark's path is not the app's path for a sectioned sheet (2026-10-01)

`bench/applike.ts` scores the same songs with their annotated sections as
real sections — per-section passes, section-edge weights, cadences at every
section end — which is what the app does with [Verse]/[Chorus] headers. It
reads 65.2% on tuning at baseline and 66.3% / 68.8% after this phase, against
BENCH's 84.4% / 87.1%. BENCH stays the gate (its numbers are comparable back
to phase 65), but a user who types section headers gets a worse key than the
benchmark says, and most of this phase's gains do not reach them: the half
cadence and first-chord rules act on the whole-song reading, while the app
picks home by a per-section vote. That vote is the next thing to measure.

### D476. Section confidence is inflated; using the whole song's was rejected twice (2026-10-01)

`homeConfidence` is the maximum confidence of the second-pass section
readings, each primed with SECTION_PRIOR (+7) for home, so it measures the
head start: ≥ 0.9 in 848 of 883 tuning songs, and the first-chord rule
almost never runs on a sheet with sections. Replacing it with the whole
song's confidence was gated twice and failed both times: alone (smoke 21 → 22,
Dream On) and after D477 with the opener taken from the root that opens most
sections (BENCH held-out 87.1 → 85.6, while app-like held-out rose 77.7 →
83.2). The inflation stays, documented; whether the flat benchmark or the
app-like measure should gate this trade is the owner's call.
`bench/reports/rejected/p87-1*.md`.

### D477. Home is the whole song's reading unless the sections know better (2026-10-01)

The plurality vote of sections (each scored alone, the whole-song reading
worth 1.25 of a vote) overruled a right whole-song reading in 133 of 883
tuning songs, mostly with the fourth/fifth rotation error. Home is now the
whole-song reading, with the vote kept in three shapes the unit tests pin:
every voting section agrees (a short tag drags the lump); the vote keeps the
whole song's tonic and corrects only the mode (a modulating bridge); the lump
matches no section while one section reading covers half the song (a key
lift). App-like 66.3 / 68.8 → 76.3 / 77.7; BENCH 84.4 / 87.1 and smoke 21
unchanged (one scoring section, no vote); books calibration 28 → 32; R1
held-out false alarms 47.3% → 46.5%. "Never vote" reached 695 on tuning
(vs 674) but broke six behaviour tests on modulating songs. Bundle room
came from folding the native-rock sentence and its "also described as
borrowed" sentence into one point.

### D478. Key changes are gated on the app's path, not the one-section benchmark (2026-10-01)

Owner's decision after phase 87. BENCH scores every corpus song as one
section; the app scores a sheet with headers section by section, and the two
had drifted 18 points apart (D475). From phase 88 the accuracy half of the
gate is APP-LIKE (`bench/applike.ts`): tuning not down more than 0.5 pt,
held-out not down. Tests, smoke and the bundle budget are unchanged. BENCH
is still reported every block so the history stays comparable.

### D479. The first-chord rule reads the whole song's confidence; the opener is the root that opens most sections (2026-10-01)

Phase 87's rejected Block 1b, kept under D478's gate. `homeConfidence` is the
whole song's confidence, so the first-chord rule runs on sheets with sections
(D476); the opening chord it reads is the root that opens the most sections,
the first verse/chorus opener breaking ties (chosen on tuning: Dream On's
verse opens Bb7 while eight sections open Fm). App-like 76.3 / 77.7 → 82.9 /
83.2, smoke failures 21 → 17; BENCH 84.4 / 87.1 → 84.3 / 85.6, reported. The
R1 fixture that assumed a D C G G loop is in G now opens on G.

### D480. The phase 86–87 translations were reviewed by a model, not yet by a person (2026-10-01)

One reviewer per language (FR, ES, PT, JA), instructed to read as a
native-speaking musician, given the English and the surrounding entries,
and held to corrections no longer than the original (bundle). 23 corrections
applied (`bench/reports/books-rules/p88-2-translations.md`): idiom ("la
tension sans la résolution", "tensión sin resolver"), Brazilian usage
("menor homônimo", no «»), Japanese punctuation and 「ロック定番の和音」,
and two glossary aliases replaced by the words the prose actually bolds. The
REVIEW comments now record that; a human native reader is still owed.

### D481. The song index loads as its own chunk (2026-10-01)

`identify.ts` and its 240 KB index (92 KB gzip) were in the main bundle,
which had 31 bytes left under the 362 KB budget. `identifyLazy.ts` loads them
after start-up, the moves index's pattern; until the chunk lands a sheet is
unnamed (a miss's outcome), and opening a shared link waits for it. Main
bundle 362.0 → 268.8 KB gzip. The budget stays 362: the room is for the next
engine work and the stack view.

### D482. Stack view, step 1, behind `stack_view` (2026-10-01)

A third display (Map | Sheet | Stack): a keyboard as the pitch axis, a row
per chord with its voiced notes, the gaps in tones, and where the key expected
something else; a row plays its notes, a square its note. Off in production,
on in staging. +5.2 KB gzip. Departures from the owner's spec, each in
`docs/plans/phase-89-stack-view-recap.md`: close position is a hard rule
(rules 3 and 5 conflict on the spec's own Fm fixture), window 52–81 by its
MIDI numbers, a foreign note's dashed neighbour falls back to the key's own
semitone neighbour, diatonic sevenths are not foreign, labels are the
engine's numeral and function plus a numeric ordinal, "outside the key" is
the app's cyan, new colour tokens for voices and markers.

### D483. A role sentence must be true of its chord; "inside the tonic" stops at the seventh (2026-10-01)

Function names come from the major key's table (iii and vi tonic, vii
dominant) and colour chords everywhere, so they stay; the sentences under them
were written for the I and the V. Now: a tonic-function chord that is not the
I is "a stand-in for home: it shares two notes with the tonic chord" (930
explanations in Billboard + RS200 DT had called iii/vi/bIII/bVI "the chord
the key is measured from"); a dominant-function chord without the leading
tone (bVII, a minor v) "leads back gently" instead of "the strongest pull the
key has" (463 of 1,270). And "every note of it sits inside the tonic,
extended" was true of half of all chords (3,681 of 7,298), because stacked
to the 13th the tonic holds the whole key: a chord with a third now counts
only within the tonic's seventh (D inside Bm7), a sus or power chord up to the
11th (Dsus4 inside Am11), never the 13th — 495 left. Translations written by
a model, reviewed by a model, not yet by a person. No key or numeral changes.

### D484. Phase 90: one piano, one selection, a panel; compact Map and Stack (flag ui.map-views) (2026-10-01)

Built from the owner's spec and mocks, zero to one. Where the spec was
silent, the smaller change: the flag-off app is untouched (so the slide-over
drawer still exists in code and is never shown under the flag); Sheet gets the
same piano and panel; the stack is voiced inside the piano's two octaves
(C3–B4) so squares sit under their keys; key width follows the column
(22–40px) rather than the mock's fixed 36; on a phone the compact map loses
its gutter and its chips share the width; the borrowed source mode keeps its
tonic ("B Dorian"). Root / third / fifth colours, 7ths grey. +3.9 KB gzip.
Worktree in the Distonic repository: the spec named a life-os path from
before the move. Recap: docs/plans/phase-90-chord-map-views-recap.md.

### D485. The home is settled before the sections are read against it (2026-10-01)

`detectKeys` read each section against the voted home and only then let the
first-chord rule change the home. Since D479 that rule runs on most sheets
with sections, and 217 of 1,287 corpus songs (17%) — Hotel California among
them once its seeded key was cleared — showed a home key in the pill while
non-modulating sections were read in the old one (Bm labelled iv of F#
Phrygian under "B Aeolian"). Now the home is settled first and the sections
are primed with it: 0 such songs. Home accuracy, smoke and the bundle are
unchanged; the readings pin and calibration artifact were regenerated.

### D486. The overview sits above the piano; the piano is 128px (2026-10-02)

Owner's call after phase 90 went live: the overview moves from the top of the
right panel to above the piano, and the piano drops from the spec's 220px to
128px (100px on a phone) so a song fits on one screen. The panel keeps the
Chord / Scale / Guitar tabs.

### D487. notes-v1 proofread: no positional frames, one frame per idea, glosses after render (2026-10-02)

Phase 85b, the owner's 23-item proofread of notes-v1 over the gallery. A
chord's place is said by order (lists, closes, lifts), never "the Nth chord
of"; sections never open with their chord count; one frame per idea (path
intro, repeat, smallest step), marked `reuse` so it may recur in a song;
stacked repeats are said once (`covers`); numerals are glossed by a pass over
the rendered sentence, not per binding; odd spellings say the common name
first; a lift names the chords it moves and lands on, spelled in the key it
lands in (the one exception to chart spelling). The tag rule lives in the
payload: "three-chords" and "four-chord-loop" attach only to sections of
that shape; the engine's detection is untouched. Each rule is a check (E7).
Gallery: 467 checker failures before, 0 after. Not deployed; `notes` stays
off. Recap: docs/plans/phase-85b-notes-proof-recap.md.

### D488. Phase 91: a phone layout under 640px, a sheet under 1024px (flag ui.mobile) (2026-10-02)

The owner's mobile brief, zero to one. Under 640px the song page is a
two-row header, one insight line ("Why it works" on demand), the chords in
rows of four and a play bar; the scale strip and the chord's detail open on
demand, the latter as a bottom sheet with the only piano (one octave from
the root). 640–1023 keeps the desktop layout with that sheet in place of
the right panel and a gutterless piano. ≥1024 is pixel-identical to main.
Where the brief was open, the simpler option, all listed in
docs/plans/phase-91-mobile-layout.md (notably: the loop button is the
existing repeat; a tap through the sheet's backdrop onto a chord swaps it;
the phone's stack folds to C3–B3 with 8va/8vb marks). The sheet is its own
4 KB chunk; main bundle 283.5 KB. Not merged, not deployed.

### D489. In a minor key, Lydian and Mixolydian are the last place a chord is borrowed from (2026-10-03)

Owner, on Toxic: "D fits C Lydian" is wrong — in C minor, D–F♯–A is a major
chord a fifth above v, not Lydian colour. `classify` read any parallel mode
containing the chord as its source, nearest in brightness first. Now, in a
minor-family centre, the minor-side modes and the parallel major (Ionian:
the Picardy third, the major key's vi and iii) are tried first, then the
chromatic mediant and "V of a degree", and Lydian and Mixolydian last.
The minor key's own V still lists every mode. Gate: app-like 82.9 / 83.2,
BENCH 84.3 / 85.6, smoke 17 — all unchanged; books calibration unchanged
(relationship 23/25). Readings: 229 of 8,554 out-of-key chords in 64 of 719
songs change — 213 keep their reading and name the parallel major instead
of Mixolydian as the source, 15 move from "Lydian" to V/v (Toxic's D among
them), 1 to chromatic mediant. bench/relationships.ts lists them;
bench/reports/engine-minor-sources/p1.changes.md is the list.

### D490. A /learn concept for the ♭II, shown in a minor key (2026-10-04)

From Toxic (D, D♭, Cm): the Phrygian ♭II — a major chord one fret above
home that falls onto it — gets its own concept, "The dark neighbour"
(`flat-two`, engine tag `borrowed:bII`, any key). Ranked second for a
song's badge, after the bittersweet iv; the others keep their order. It is
the first concept shown in a minor key, so the /learn key box now knows the
natural minor (`minorKey`, `minorScale`, "Key of C minor"). EN text is in
docs/learn-pages-redo.md §8b; FR/ES/PT/JA written by a model, not yet read
by a person. Toxic's chorus and outro now link it.

### D491. Song notes in French, Spanish, Portuguese and Japanese (2026-10-04)

Phase 92. The notes writer speaks five languages from one plan: the ledger,
the facts and the frame choice are shared; only the words differ. Each
language has a pool (`pools/<lang>.json`, fr-1/es-1/pt-1/ja-1) holding the
82 active en-7 frames under the same ids, requirements and certainty, and a
realiser (`realise/<lang>.ts`) that prints notes, intervals, sections, keys
and glosses. French, Spanish and Portuguese share one realiser over a table;
Japanese has its own (Aメロ/Bメロ/サビ, bracketed glosses, no space between
sentences). English output is byte-identical to before on the 39 gallery
charts.

Chords follow the page: in French, Spanish and Portuguese the page names
chord roots in solfège by default (Lam, Fa#), so the notes do too, and use
letters when the visitor switches that off. Notes are always solfège.

The checker reads the language: structural checks and re-derived values run
for every language (interval, direction and count words compared to what
that realiser prints for theory's answer); the English prose rules (E4
literals and prose arithmetic, the 85b proofread) stay English-only, and
other languages get a leftovers check instead. 0 failures in all five
languages, and in solfège mode for the three that use it.

On the page behind `notes.i18n` (on): a served set is English, so another
language is written in the browser from its own pool, a ~37 KB chunk
fetched only by a visitor reading in it. Main bundle unchanged (290.9 KB
gzip). Every frame was written by a model; the native proofread sheet
(docs/plans/native-proofread-2026-10-04.md) now carries them. Turning
`notes.i18n` off returns non-English visitors to the template text.

### D492. Chord flight, and the gallery as covers drawn from the chords (2026-10-06)

Two blocks behind two flags, both on in wrangler.toml. **`flight`**: a fourth
display after Map, Stack and Sheet — the song as a first-person flight
through glass chord gates, with a fixed note clock (C at twelve, semitones
clockwise, hue `pc·30+8`, 78 %, 68 %). Solid stars are the sounding chord;
hollow vertices travel to the next chord, common tones held, the rest the
short way round, and land on it exactly at the boundary, when its gate
reaches the clock and its name rises large and fades (1.65 s, shorter for a
short chord). No "arrived", no countdown, no "now → next" line. Portrait
9:16 or square 1:1, remembered with the choice of display (`flight`,
`flightFormat` in prefs). **`gallery.cards`**: /g is a grid of cards whose
covers are stills of each song's own flight; one card at a time flies, on
hover or focus where there is a hover, and on its play button anywhere.

Timing is honest. A chord sheet has none, so the song is one bar per chord
at the section loop's tempo — the app's one tempo — and the panel says it is
a demonstration pace, not synchronised with any recording. The timeline
contract (`src/lib/flight/timeline.ts`) takes seconds, or beats with a tempo
map, when a source has them, and never mixes the two kinds. Pitch classes
come from theory/'s chord table; a symbol it cannot read, or reads two ways,
is named and drawn with no notes.

Everything is drawn on the visitor's device. three.js (137 KB gzip) is its
own chunk, fetched when the view or the gallery first needs it; the main
bundle is unchanged (290.3 KB). A page holds one WebGL context: the world
renders offscreen and is copied into 2D canvases, where the clock is drawn —
so the gallery's covers and its one preview share it, and the 2D tunnel
stands in where WebGL is missing or lost. The gallery's chords come from the
same one listing query (one join, no request per card); covers paint lazily,
in idle time, because the copy back from the GPU stalls whatever frame it
lands in. The server builds no image and the page makes no request to draw.

The prototype was the reference, not the code: its four-chord loop, its
anticipatory HUD and its "current → next" text are gone; gates sit in camera
space so the camera's bank cannot turn a gate against the clock; one
`arrivalDepth` serves both worlds so a gate lands on the clock's radius.
Not in scope, by the brief: audio, MIDI import, video export.

*Amended 2026-10-07, PR 4 review.* The section loop drives the flight
explicitly: each step publishes `{run, step, index, next}`; a new run takes
the clock, every step (the same chord again included) puts it at that bar's
start and plays, the preview morphs to the loop's next chord (back to the top,
or nothing on the last bar), the flight never runs past the bar or selects
while the loop owns it, and Stop or the loop's own end stops it. The reader's
Pause or seek takes the clock back until Play starts the loop again. A frame
already queued reads current settings, so reduced motion or a new language
reaches the next frame. A chord landed on while paused shows its title in
full. Gallery: previews stop at the screen's edge (the 300 px margin is for
stills only), stills are restored in idle time, never in the event that
stopped a preview, covers wait for scrolling to settle, a preview holds its
picture while the page scrolls, reduced motion is read live, and the loading
shimmer shows only when the cover script runs.

### D493. A shared song opens on its flight, and can go as a reel with sound (2026-10-07)

Asked for: "when sharing a song I want the flight view reel embedded", with
sound. Two parts, both behind flag `flight`; the video also behind its own
flag `flight.video` (on in staging, off in production until it has been tried
on real phones).

**The link opens on the flight.** A private link's payload carries
`flight: {format, bpm}` — the sender's frame and pace — and a gallery link
carries the same in its query, `/g/<id>?flight=square&bpm=120` (the gallery
page is public chords already; the server routes by path and ignores it).
Opening either shows the flight in that frame at that pace *for that visit*:
the visitor's remembered display is theirs, not rewritten by someone else's
link. Choosing a display ends the override and is remembered as usual;
changing the frame keeps it. Old links carry nothing and open as before.
Validation: a frame that is not portrait/square drops the flight; a pace
outside the loop's 60–160 drops it from a payload and falls back to 90 in a
query.

**Video + link.** A line in the share dialog (private path) and under the
gallery share panel (the path Share takes on the live site, D436). First tap:
the reel is made on the device — every frame drawn by the view's own
`drawFlight` at a fixed song time (30 fps, not recorded off the screen, so a
slow phone makes the same file as a fast one, only later), the chords
strummed by audio.ts's Karplus-Strong at the flight's pace, mixed to one
level with a one-second fade, encoded by WebCodecs through Mediabunny (H.264
+ AAC in MP4 where the browser has them). Second tap: shared through the
share sheet with the link as its text — a share sheet needs a fresh tap, and
making a reel outlasts one. Where files cannot be shared, the video downloads
and the link goes to the clipboard. On the private path the link is made only
once the reel is, so a cancelled reel leaves no row in `shares`.

The reel: the first minute of song, cut at a chord's end, then 2.5 s where
the last chord rings and the frame closes on the title and distonic.app;
720 × 1280 portrait or 960 × 960 square; 2 Mbit/s video, 128 kbit/s audio —
a full minute is about 16 MB, which messengers take as a video. A browser's
"high quality" setting was 10 Mbit/s (24 MB for 18 s). Like the view, it is
a demonstration pace, not a recording. Nothing about the song leaves the
device to make it; no lyrics are in it (the flight draws chords only).

Cost: Mediabunny's MP4 writer is a 55 KB gzip chunk fetched on the first
"video + link" (imported by name through `flight/mux.ts`; the whole library
was 173 KB); the reel code 2 KB. Main bundle unchanged (289.4 KB). Measured
in headless Chromium with software WebGL: 18 s of reel in about 4 minutes;
a phone's GPU should be far faster — unmeasured, which is why production
waits. Strings in five languages, the four non-English model-written.

### D494. Findable: crawlers are not refused, the front door says what it is (2026-10-12)

An audit of how a search engine or an assistant's search sees the site
(`docs/discoverability.md`). One real fault: the per-address mint limit
answered a cookieless *page* request 429 after ten an hour, and a crawler
never keeps a cookie — a crawler on a busy address was refused nearly every
public page. A request whose user agent names a known crawler or
user-requested fetcher is now served without being minted a code; browsers
meet the limit as before, and the 429 says `Retry-After`. Saying "Googlebot"
earns nothing but going uncounted.

The rest is the site describing itself where it already speaks. The front
door's `#root` holds, until the app boots, what the home band says at more
length — the same move the gallery and /learn pages made in phase 71/75 —
with `WebSite` and `WebApplication` structured data that claims nothing the
page does not. In the app, the home band gains a heading and, for someone who
has not analysed a song yet, one line: chord symbols in, the key and every
chord's job out, chords and not recordings. On a phone it sits above the
worked example for newcomers only (phase 91 kept the band off the phone; this
is two lines, not the band). The song's name becomes the page's h1, unseen.
/about is a page of its own: how the analysis works and what it cannot do.
Song pages link the ideas tagged in them to their lessons and lessons list
their songs in the first paint, so the two point at each other without
JavaScript. A product event `arrive` says, in one word from a closed list,
whether a visit came from a search engine, ChatGPT, Claude, Perplexity or
elsewhere — never the address it came from.

Not done: robots.txt is unchanged (it admits the search agents; GPTBot and
ClaudeBot stay refused at Cloudflare, the existing training choice); no
`llms.txt`; no text addressed to assistants; no Cloudflare change — its AI bot
policy already allows search and agents and refuses training, and a week of
security events shows no search crawler challenged.

### D495. The corpus sync pins the sheets it adds, and nothing else (2026-10-12)

The 7D guardrail (readings-guardrails.test.ts) pins the engine's reading of
every committed sheet, `bench/books/input` included. The radar's corpus sync
(D420) predates it, so the first sync after the repo split wrote 5 new
`*-yt` sheets and the gate refused the commit: 78 readings against a pin of 73.

The sync now regenerates the pin (`UPDATE_READINGS_PIN=1`, that one test) and
runs `node radar/cli.ts pin-check` against the pin at HEAD. Entries may appear
or change only for input files the commit added or changed; any other entry
that moved, vanished or appeared, or a change to another pin section, refuses
the commit. Moving the engine's reading of an existing sheet stays a person's
decision, made with `UPDATE_READINGS_PIN=1` on purpose, as before.

### D496. A sheet the owner reviewed cannot be blamed (2026-10-12)

The compare step gives each failed claim a cause, and the corpus (D417) drops
every claim marked `sheet_error`, since a simplified UG sheet cannot test the
engine. For Avenged Sevenfold's "Beast and the Harlot" the owner pasted a full
sheet with every modulation the video describes; the model still blamed the
sheet for six of them, so the song's most useful claims would never have
reached calibration.

A sheet header may now say `# reviewed: yes`, stored as `songs.reviewed`. The
compare prompt then states that the sheet is complete and forbids
`sheet_error`, and in code any `sheet_error` that comes back anyway becomes
`unclear` (`trustReviewedSheet`), not `engine_error`, because the video can be
wrong too. The review shows the sheet as reviewed, and the low-votes flag is
not raised for it. Only the owner adds the line; the Chrome prompt never
writes it.

### D497. The corpus sync's gate: a longer timeout, and one retry after the load settles (2026-10-12)

The sync (D420) commits through the full pre-commit suite and runs as a
background-priority job, and the mini sat at load 13–18 all of 2026-10-12. The
guardrail that reads every committed sheet hit the 60 s test timeout and the
jsdom flight-link test timed out, so a correct corpus commit was refused.

`vite.config.ts` takes `HARMONY_TEST_TIMEOUT` (default unchanged, 60 s); the
sync sets 300 s. A refused commit is tried once more after the 1-minute load
falls under 1.5× the cores (waiting at most an hour). The job stays at
background priority: a real failure still fails twice, just later.

### D498. The corpus sync runs at Nice 10, not as a Background process (2026-10-12)

With D497's longer timeout and retry, the sync's gate still failed twice: the
jsdom flight-link and notes tests and the tall-sheet resilience test carry
their own time limits, which no test timeout raises. As a launchd
`ProcessType Background` job the suite gets throttled CPU, and those tests
lose; the same suite passed on interactive commits at the same load. The job
now runs as `Standard` with `Nice 10` and `LowPriorityIO` kept: it yields to
everything else on the box, but is not starved. It is a few minutes of tests,
once per finished radar run.

## Integration I0–I2 — Distonic for ChatGPT and Claude (MCP)

### D514. The integration branch starts from eval-quality, without E1 (2026-10-05)

`mcp-integration` is cut from `eval-quality` at a12fc4b (unchanged since
phase 96; 34 commits ahead of origin/main f2db795, 0 behind). `e1-candidate`
(3e956e4) is not an ancestor and is not merged. The phase-96 correction
mode re-ran clean at a12fc4b in a detached checkout with the corpora
linked: all required steps pass, engine tree 02ff7d958d7c, decision record
byte-identical (`bench/reports/integration-i1/baseline-verify-a12fc4b.*`).
Nothing is merged to main or deployed.

### D515. The facade lives outside src/, and reads a chart as the app does (2026-10-05)

`harmony/integration/` sits beside `liner/`, not in `src/lib/`. That way the
engine tree the evaluators fingerprint (`HEAD:harmony/src`) stays
02ff7d958d7c, and anyone can check that the integration changed no engine
byte. It composes the engine exactly as App.tsx does. With a user's key,
that key is home, and a section the detector hears in another key keeps it
(R06). `learn/analyse.ts` and the liner payload instead pin every chord to
the user's key. The plan described that rule, but "Open in Distonic" lands
in the app. The difference is recorded and tested, not resolved: unifying
the two is an engine-side decision for the owner.

### D516. Schema 1.0 says how sure in words, and never gives a number (2026-10-05)

A detected home is `tentative`; a user's key is `assumed`; no readable
chord gives `insufficient`. There is no `strong`, because nothing is
calibrated (D496). The app's own hedges become typed doubts. `CHOSEN_BY_RULE`
is the key picker's "Low · Chosen from…" row (D496). `CLOSE_ALTERNATIVE` and
an alternative are given exactly when the app says "Possible alternative
reading" (D497, `existingAlt`). The app's "in two keys here" spans are
`ambiguous_span` facts. No fractional number, score or margin is
published. Parity: 951/951 parser-fed records of the accepted decision
record, 0 differences (`bench/reports/integration-i2/`); the rendered app
agrees card for card.

### D517. Limits, measured: 64 KiB, 512 chords, 32 sections; 32 per detail page (2026-10-05)

Charts above a limit are refused with an error, never truncated. The plan
proposed a 64-chord detail window; it does not fit the 24,000-character
budget next to a large summary. So a page holds up to 32 readings, fewer
when the budget is reached, and states its range. Repeats became a field of
the section, not a fact, and passages in two keys are one fact per pair of
readings: no corpus chart is now refused. A pathological chart can still be
(512 random chromatic chords → `RESULT_TOO_LARGE`).

### D518. MCP: @modelcontextprotocol/server 2.3.0, stateless, both eras (2026-10-05)

`@modelcontextprotocol/sdk` 1.32 stops at 2025-11-25 and has no
`server/discover`. claude.ai was observed opening with `server/discover` at
2026-07-28 (`bench/reports/integration-i1/claude-protocol.log`). So the
endpoint uses the v2 `createMcpHandler` with `legacy: 'stateless'`: 2026
envelopes and 2025 `initialize` both work, with no session and no
compatibility flag. ext-apps 2.0.3 provides the view. The facade, not the
SDK, validates arguments, so recoverable errors keep their code and retry
hint. The spike is a separate Worker with no routes or bindings, and it is
not deployed.

## Integration I3/I4 — contract and Worker boundary

### D519. A manual key: the facade keeps the app's rule, and says so (2026-10-06)

A user's key is the home and applies to every section *without a key of its
own*. A section the detector hears in another key keeps it, exactly as
App.tsx does (R06). The result carries `certainty: assumed`,
`override_scope: home_and_sections_without_own_key`, `ASSUMED_KEY`, and the
detector's reading apart (`detected_reading`), never as evidence.
`learn/analyse.ts` and the notes payload pin every chord to the user's key.
That difference is documented (`integration/CONTRACT.md`) and tested, and
not resolved: neither existing consumer was changed.

### D520. Every chord-level statement leads with its place (2026-10-06)

Claude placed a deceptive cadence (chorus line 1) in the verse. The
structured result had the right address. The statement and the text
fallback had no place at all, and D → Em also occurs mid-verse, so the host
guessed. Statements now begin "Chorus (section 2), chords 3–4: …", counted
from 1, with up to three places named; `where` keeps the 0-based addresses.
The tool description asks hosts to quote places, never infer them. The
musical facts are unchanged.

### D521. Discovery advertises compact output schemas; the full ones are enforced (2026-10-06)

`tools/list` was 25,855 characters (2025) / 25,969 (2026-07-28); 21,400 of
those were the two output schemas. The advertised schemas are now open
objects: the fields a host acts on are typed, and the uncertainty vocabulary
is typed in full. JSON Schema is sent without serialisation noise, and the
descriptions are shorter. Result: 7,739 / 7,853 characters. Every answer is
still checked against the full schema before it is sent. The 8,000 budget is
ours; no host documents such a limit.

### D522. The Worker boundary: origins, rate, logs; no in-request timeout (2026-10-06)

No Origin header → served (cloud hosts send none). An Origin naming an
unlisted hostname → 403. CORS headers go to listed browser origins only.
None of this is authentication. A Workers Rate Limiting binding (120 per
minute per client address) answers 429 with Retry-After and a typed
RATE_LIMITED. Hosts share egress addresses, so this is abuse control, not
per-person fairness. Logs hold one line per request: id, method, tool,
outcome code, status, coarse sizes and time; tests check that no chart,
words, title or result appear. ANALYSIS_TIMEOUT is reserved, not emitted:
the analysis is synchronous, a timer cannot interrupt it, and local workerd
was measured *not* to enforce `limits.cpu_ms`. Work is bounded by the input
limits and the platform's CPU limit (`cpu_ms = 5000`), whose enforcement at
the edge is unverified until a deployed check.

### D523. The result budget is 26,000 characters (2026-10-06)

Once statements named their places (D520), three corpus charts went over the
24,000-character summary budget, each by under 500 characters (mcgill:0071,
mcgill:0205, books:yoasobi-idol-yt; `bench/reports/integration-i3/parity/`).
Naming two places instead of three saved too little, and most of the size is
structured fields that schema 1.0 fixes. The budget is now 26,000 characters:
about 6,500 tokens, an estimate at four characters a token, not a tokenizer
count. The 951-chart rerun is in `integration-i3/parity-d523/`. A
pathological 512-chord chart is still refused, as RESULT_TOO_LARGE.

## Integration I5/I6 — the interactive view and "Open in Distonic"

### D524. The view's bridge loses zod's namespace object, not its validation (2026-10-06)

The view was 605,313 bytes; 453 KB of it was zod. ext-apps 2.0.3 imports
zod's `z` namespace *object* (`import {z} from "zod/v4"`), so every locale
and both JSON Schema converters were bundled and nothing could be pruned. The
build now points those imports, and only those, at `mcp/ui/zod-shim.ts`. The
shim re-exports the thirteen members the bridge uses, from the same zod. The
build refuses to run if the bundled ext-apps uses a member the shim lacks.
Result: 257,686 bytes before the I5 features, and **269,404** with them
(gzip 72.6 KB, brotli 62.8 KB). The target was about 150 KB, and **it is not
met**. What remains is the supported bridge itself: the SDK's `Protocol`,
with its two protocol-era codecs and validation ladder (~89 KB minified), the
zod core its schemas need (~115 KB), ext-apps (30 KB) and the view (~12 KB).
Going lower means patching SDK internals or writing our own bridge, and both
were ruled out. The view does not validate results; the server does.

### D525. The view asks the server for everything, and drops stale answers (2026-10-06)

Every musical statement in the view comes from a tool result: an assumed key
is a new `analyse_chord_chart` call, a chord is `inspect_chord_occurrence`,
and a page is `detail: full` with an explicit `occurrence_offset`. The view
formats fields and reads nothing itself. The first result is the host's, so
the view makes no call to render it. Every request carries a generation
(a new input, a new key, teardown) and a sequence number. An answer from an
older one is dropped, so the result, the inspected chord, the page and the
link always share one chart and one key. A failed re-reading leaves the
previous result and the key picker as they were, and says so. The picker
stays usable while a reading is in flight; the newest choice wins. The view
does not tell the model about a key chosen in the view
(`updateModelContext`). That is a known limitation, left for I8.

### D526. "Open in Distonic" is the app's long share link, under 8 KiB, only on request (2026-10-06)

The fragment codec moved unchanged from `src/lib/share/index.ts` to
`fragment.ts`, which has no `location`, storage or network, and the app
re-exports it. The handoff therefore writes the bytes the Share button writes,
and the app's decoder reads them. The link carries the exact chart, a
non-blank title and the assumed key. It is made only by an explicit request
(the view's button, or a request in words), and points only at the
allow-listed `https://distonic.app`. The tool and the view say "This link
contains your chart. Anyone with it can open it." The link is compressed,
not encrypted. The ceiling is 8,192 bytes of the complete URL, counted as
UTF-8 bytes, inclusive: a proposed compatibility budget, verified in three
browser engines (Chromium 153, WebKit 26.6, Firefox 155) at 8,192 and at
14,106 bytes, and on both hosts. Above it there is no link and nothing is
cut. The caller gets the plain destination, ChordPro header lines and
steps; the view adds copy and download. No short link, no storage, no query
string, and no history writes in the app.

### D527. `prepare_chart_handoff` is its own tool; the discovery budget is 9,000 for three tools (2026-10-06)

The handoff is a separate stateless tool with its own version
(`integration/OPEN-IN-DISTONIC.md`). Analysis schema 1.0 and its frozen JSON
Schema are untouched, and analysis results stay link-free (tested). To keep
discovery small, its input schema carries no field descriptions and no
output schema is advertised; every answer is still checked against
`HandoffResultSchema`. `tools/list` grew from 7,739/7,853 to **8,707/8,838**
characters (2025/2026-07-28), which is over D521's 8,000. The budget is
recorded here as 9,000 for three tools rather than raised silently. The two
analysis tools' entries are unchanged from I3/I4, except that the view URI
is now `ui://distonic/analysis-v2.html`: a changed view gets a new URI. The boundary now reads
each POST answer whole before logging it, so an async tool's outcome is in
its log line. The answers themselves are unchanged.

### D528. The MCP endpoint is its own Worker on mcp.distonic.app, behind OAuth, the owner authorizing by passphrase (2026-10-14)

Until now the endpoint ran as `wrangler dev` on the mini behind an anonymous
`cloudflared` quick tunnel, with no authentication (D522: the origin policy
is not auth). The tunnel was meant to last one host test; it ran for days,
and Claude's connector pointed at its random hostname. The owner chose to
deploy it to Cloudflare, with OAuth.

- **Own Worker, own host.** `mcp/wrangler.production.toml`: `distonic-mcp`
  on `mcp.distonic.app` (custom domain). Nothing of the app's Worker — no
  D1, R2, DO or app secrets — so the isolation of I4 holds; the dev
  `wrangler.toml` still names no host and deploys nowhere.
- **OAuth 2.1 by `@cloudflare/workers-oauth-provider` 1.2.1** (exact; 1.2.2
  and 1.2.3 were days old). It serves the 401 challenge, RFC 9728 / 8414
  metadata, DCR (`/oauth/register`) and CIMD, PKCE, tokens and refresh;
  tokens, codes and secrets are stored as hashes in `OAUTH_KV`, the one
  store this Worker has. One scope, `mcp:read` — every tool is read-only.
  Access tokens last an hour; a grant slides for 60 days of use.
- **Who may connect: the owner.** `/authorize` (`mcp/auth.ts`) shows the
  client's name, the redirect host and the scope, escaped, and asks for the
  passphrase in the Worker secret `MCP_OWNER_PASSPHRASE` (compared in
  constant time; under 20 characters or unset means closed, not open). One
  account, `owner`. Opening it to other people is a later decision — the
  app's invite codes are the obvious source, which would mean a D1 binding.
- **Origins still first.** An unlisted browser Origin is refused before the
  provider runs, so the refusal carries no CORS header (the provider's
  would otherwise be added). The boundary, rate limit and content-free
  logs are unchanged behind auth.
- **`global_fetch_strictly_public`** is added (both configs): the provider
  needs it before it will fetch a CIMD document. The Worker makes no other
  outbound fetch.
- **Main module exports only `default`**: workerd takes every named export
  for an entrypoint (found when `export const SCOPE` failed to start).

Tests: `mcp/__tests__/oauth.test.ts` (the whole flow in-process over an
in-memory KV, then every protocol check through a token; the production
config's shape); `mcp/harness/oauth-flow.ts` runs the same flow against a
real server — local workerd 46/46 through the token.

### D529. The MCP work lands on main without the eval stack; the facade adapts to main's engine (2026-10-17)

The MCP integration (I0–I6, D514–D528) was built on top of the
eval-truth/eval-quality stack (35 commits, `1d90b2a..a12fc4b`), which is not
on main and is not merged with it: those commits stay on their branches,
untouched. The integration commits (`b1e8ce0..6fdb7ca`) were rebased onto
main on their own; the one that changed only HANDOFF.md (`1d02b10`) became
empty and was dropped, and every HANDOFF.md hunk kept main's text. Where
they touched files the eval stack had also changed, main's content was kept
with only the MCP additions: the Makefile gains `mcp-build`, `mcp-typecheck`,
`mcp-dev`, `mcp-check`, `mcp-deploy`, `mcp-flow` and none of the eval
targets; the decision entries are appended after main's D498. The share
codec moved to `src/lib/share/fragment.ts` (I6) as main has it, chord-flight
field included. The lock keeps the MCP packages at the versions the branch
tested (`@modelcontextprotocol/{server,client,core}` 2.3.0, ext-apps 2.0.3,
workers-oauth-provider 1.2.1, zod 4.6.5); left alone, npm resolved client
and core to 2.3.1 beside the server's 2.3.0.

**Numbering.** D514–D528 keep their numbers, because the MCP code and the
live endpoint cite them. D499–D513 are the eval stack's and exist only on its
branches; the eval stack's own D492–D498 are different decisions from main's
D492–D498 (flight, findability, radar). Where the MCP code and D514–D528 cite
"D496" and "D497" they mean the eval branch's (the strength shown is the
home's own; a rule choosing the home does not by itself open an alternative),
not main's radar entries. Whoever merges the eval stack
renumbers its entries then.

**The facade on main's engine.** The facade read two phase-93 diagnostics
that only the eval engine has: `SongKeys.homeDiagnostics` (how the home was
chosen, its evidence) and `SectionKey.inherited`. The engine was not changed
to serve the facade. `integration/home-reading.ts` rebuilds the four values
the facade uses (selection rule, differs-from-raw-winner, the chosen home's
evidence, readable) and `inherited` from what main's `SongKeys` already
carries, copying the section-vote rule of `detectKeys` (D477) so that the
opening-chord fallback can be told from the vote. Measured against the eval
engine at `6fdb7ca`: identical on all 974 charts (the decision record's 890
McGill + book inputs + the facade's test charts) and all 9,338 sections.
`integration/__tests__/home-reading.test.ts` pins the test charts' values.
Engine behaviour (home, section centres, modulations) is the same on both
engines: the eval diff to `key.ts` adds diagnostics only, and nothing decides
from them. So the public schema 1.0 results are unchanged.

What does differ is the app around it: main's key picker has no
"Low · chosen from…" row and shows the raw winner's evidence. The facade
keeps its `CHOSEN_BY_RULE` doubt and reports the evidence of the home it
selected; on main those are the facade's own honesty, no longer a mirror of
a row in the picker.

**A fresh checkout's tests.** `mcp/worker.ts` imports `ui/view.generated.ts`
and `version.generated.ts`, which git does not hold; on the branch every
worktree had built them, so `vitest run` in a fresh checkout (CI on main, the
pre-commit hook in a new worktree) failed on `mcp/__tests__/oauth.test.ts`
before it ran. `mcp/__tests__/global-setup.ts` runs `mcp/build.mjs` when
either file is missing and leaves an existing build alone.

**The round trip on main's app.** `mcp/harness/roundtrip.ts` opened a
person's key and looked for the eval branch's separate automatic-reading
block in the key picker (phase 94). Main's picker has none; it offers "Back
to detected", which the check now reads. 135/135 again, three browsers,
against main's build; the view harness 60/60.

**Left on the branch.** `bench/integration/parity.ts` reads the eval-truth
decision record (`bench/truth/*`, `bench/quality/destination.ts`) and does
not run on main. The evidence under `bench/reports/integration-*` is kept as
history: it was measured on the eval engine, not on main.

**`-dirty`.** Production `/healthz` reported engine `15140af0338a-dirty`.
`mcp/build.mjs` stamps `git rev-parse --short=12 HEAD` plus `-dirty` whenever
`git status --porcelain` (the whole worktree, untracked files included,
`.gitignore` respected; `*.generated.ts` are ignored) is non-empty. `6fdb7ca`,
26 minutes after `15140af`, changes only `mcp/wrangler.production.toml` (the
KV id placeholder → the real id) and HANDOFF.md: the deploy ran with the KV
id edited and not yet committed. Redeployed from a clean worktree at the
main commit. Rule: `make mcp-deploy` only from a tree whose
`git status --porcelain` is empty.

### D530. The radar runs without the Air: UG sheets on the mini, agreeing songs published, drafts for every agreeing video (2026-10-23)

Owner's go on the 2026-10-23 review. The radar stopped at two manual steps —
`make radar-sheets` on the Air, and production publishing that was never
armed — so 26 agreeing videos had 2 comment drafts and no link.

**Stage 4 on the mini** (`radar/lib/ugfetch.ts`, `make radar-sheets-mini`).
Ultimate Guitar answers a plain HTTPS request from the mini with its page
JSON. The search keeps public "Chords" versions whose song and artist fold to
the requested ones; the version is the most-voted among those rated ≥ 4.5
(the most-voted is the canonical transcription; a better-rated runner-up is
often a transposed shape — We Are the Champions 949 votes in Cm vs 452 in
Bm). Only `[ch]` chords and gallery-vocabulary section labels are kept; the
lyric text never leaves memory, and ingest strips again. Weak sheets (< 20
votes, rating < 4.0, or only found under another artist via a title-only
search) wait in `data/queue/weak/` for the owner on `:8443/hub/distonic`
(accept, paste a better one — marked reviewed, D496 — or skip). One request
every 3 s. The weekly job runs `sheets` after `weekly`; the hub's buttons
start the one-shot `com.lifeos.harmony.radar-sheets`.

**Publishing armed** (`radar/sync/publish.sh`): `RADAR_AUTO_PUBLISH=1`,
target D1. Agreeing songs go to the production gallery at finish.

**Drafts in every mode.** Backlog videos are often the high-view ones; the
draft rule is now agree + showcase ≥ 3 in any mode, varied against the last
12 drafts, and may end on a short question to viewers. `make radar-drafts`
backfills. Nothing is posted; `comment_actions` records the owner's
posted/skipped from the hub.

**What the misses teach** (`radar/lib/learning.ts` → `data/learning.json`):
misses by cause, sheet errors by vote bucket, engine errors by claim type
with a proposed fix and examples. Proposals only — engine work stays a human
decision.

### D531. A song in one key gets its main progression; "from the key" is said once; slash chords read root and third by identity (2026-11-06)

Owner, on Running Up That Hill: the main explanation was eleven variations of
"every chord is from the key". The writer only explained what leaves the key,
so a section with no outside chord and no detected move said that and stopped.
On the gallery (70 songs): 17 songs were nothing else, 46% of all sections.

**The song line** (`notes/song.ts`, `Notes.song`, `Words.songLine`, above the
sections). The loop of two to four steps covering the most of the chart, chords
compared by numeral without colour, at least three plays and 40% of the steps
(two chords: 60%), then what its in-key chords do, from the same role words as
the drawer. Applies to every song, not only in-key ones; 56 of 70 have one. No
line is said where no loop carries the song (Hallelujah, Yesterday), or where
the numeral would print a double flat from the chart's spelling (Peaches).

**The fold.** Two or more sections that would each say "from the key" take one
line (pool variants `diatonic.fold`, `diatonic.fold-all`); a lone one keeps its
sentence with its chords named. This sets aside phase 85b item 12's named lists
for those sections: the sheet is right below, and the list is what made it long.

**Held:** `diatonic.section.j01/j02`, `diatonic.named.j01` ("the interest is all
in the order"): they promise something and say nothing. Removed from the four
mirror pools, as held entries are. Pool versions stay en-7 / fr-1 / es-1 / pt-1
/ ja-1 on purpose: the version seeds every frame choice, so a bump would
reshuffle the wording of every song while the owner's read of en-7 is pending.

**Slash chords.** `c.tones` starts from the bass, so `tones[1]` was not the third
and `tones[0]` not the root: E/G♯ said "B, a whole tone under A". `rootTone` and
`thirdTone` read by what the tone is in the chord; every index use in plan.ts
moved. Live: Deliver Us, Peaches, Love Reign O'er Me. Checker failures on the
gallery 57 → 54, the five gone being these. The rest are older and not touched.

New wording in FR/ES/PT/JA is model-written; no native reader has checked it.
Still open from `docs/audits/explanation-system-2026-10-27.md`: `checkNotes`
does not run in the browser path, and silent required slots. Not deployed here.

### D532. The radar's model calls run on the Claude subscription, not the API key (2026-11-14)

The weekly radar was the one Distonic job billing the Anthropic API: `radar/lib/llm.ts`
sent `fetch` requests with the key from life-os `config/.env`. Owner asked that agent
and model work go against the subscription. `claudeLlm` now runs each call through
`claude -p` (system prompt as a flag, user turn on stdin, no tools, no MCP, `local`
settings only, neutral cwd, no saved session), with every API variable removed from the
child's env and the `claude setup-token` token passed, exactly as Kirk does since
2026-10-23. Extraction calls run with `MAX_THINKING_TOKENS=0`; the comparison runs at
`--effort low` (D419's split). A CLI failure fails the run: no retry on login or limit
errors, and no fallback to the API. `RADAR_LLM_BACKEND=api` keeps the old path for an
explicit choice. Subscription calls are not written to life-os's per-call API ledger
(`llm_external.db`), which `core/llm/spend.py` counts as API money; the run's stored
`est_cost_usd` is 0. Live check: two calls with an invalid API key in the env and
launchd's PATH both answered (~6 s).

### D533. Week-1 monitoring: a content-free error beacon and an uptime check, both in the Daily Pulse (2026-11-14)

Phase 94 week-1 item 4. Two signals, one digest (the Daily Pulse email, extended
rather than replaced).

**Client errors carry no content.** The old crash report (`reportCrash` on
`/telemetry`, kind `crash`) sent the error's message and the top of its stack.
A message is exactly where pasted text lands when code throws over it (`Cannot
read "Am7" of undefined`, a lyric line in a parse error), and a stack frame's URL
can carry a gallery id or a query. It is replaced by `src/lib/telemetry/errors.ts`
posting to a new `POST /errors` with six keys and nothing else: `kind` ('error'),
`source` ('error' | 'rejection'), `name` (the class name, identifier form only,
else `Error`; `ScriptError` / `Thrown<Type>` when nothing was an Error object),
`frames` (at most five `basename.js:line:col` — last path segment only, query cut,
the message cut out of the stack before it is read, no function names), `build`
(the commit, baked in by vite.config.ts) and `route` (a template from a closed
list: `/g/:id`, never the id). The browser family is read server-side from the
request's User-Agent (`uaFamily`, as for profiles), so the page sends no UA. The
same file holds `shapeClientError`, which the server uses: any other key, a URL, a
free-text name or a raw route refuses the whole body. At most three reports per
page load, each (name, first frame) once. No cookie is required (a page whose mint
was refused can still break); 30 per address per hour (durable `take`), 20 000 a
day (`withinBudget.errors`), bodies over 1 KB refused unread. The server still
accepts kind `crash` on `/telemetry` from tabs loaded before the deploy; no
shipped page sends it.

D1 migration 14, `client_errors`: one row per (day, fingerprint, build, route,
browser family) with a count, kept 90 days (nightly prune). The fingerprint is a
hash of source, name and frames with the bundler's content hash taken out of the
file names, so the same error on a rebuild of unchanged code is "seen before"; a
change to the chunk moves line:col and makes it new, which is the honest answer.
Traffic classifies `/errors` as its own kind, so error posts never count as
analyses or app loads. The About privacy text names `/errors` in all five
languages (FR/ES/PT/JA model-written). Tests: a chord-sheet-like message, ids and
query strings never reach the payload; the server refuses each kind of leak;
workerd stores counts only.

**Uptime is checked from the mini**, because the Worker cannot report its own
outage. `scripts/uptime_check.mjs` (launchd `com.lifeos.harmony.uptime`, every
300 s) loads `/`, one song page (`/g/r7pNGKKk`, redirect followed), `/learn` and
`mcp.distonic.app/healthz`, and stores status and latency in `data/pulse.db`
(`uptime_checks`, 90 days). Two failures in a row for one target record a life-os
system alert through its own CLI (`core.system.inbox record --source
distonic.uptime --key distonic.uptime:<target>`, run from life-os-prod); the first
success after that `resolve-key`s it. Inbox only: `distonic.uptime` is not in
life-os's critical (paging) rules, which are life-os's to change. The checker's
user agent, `Distonic-Uptime`, is on `isCrawler`, so it is minted no browser code
and is never a person in the Pulse.

**Daily Pulse, Health.** Per target: uptime %, checks, incidents (two or more
failures in a row, with times) and median latency; client errors: total reports,
distinct fingerprints, how many are new (first seen that day), and the top five.
Either half failing is a note in the email, never a failed run.

### D534. One scoreboard for the phase-94 loop; the books corpus gets a held-out fifth (2026-11-14)

`make scoreboard` writes `bench/reports/scoreboard.json` from the scorers that
already existed, not new ones: keybench (RS200 + Billboard home tonic, bench/split.ts,
30% held out), the Billboard eval (tonic, song-level modulation precision/recall,
ids ending 8/9 held out; its logic moved unchanged from eval/run.ts to eval/score.ts
so both read one implementation, output byte-identical), and the books calibration
(published and video apart). Cadence is reported as not measured: no corpus here
labels cadences, and a number is not invented for it.

The default reads only the working sets; `--held-out` is the weekly report, printed
and refused under bench/reports/, so held-out numbers never sit in the tree agents
read. A test checks `working()` opens no held-out loader.

The books were a never-tuned test set; from phase 94 the nightly loop reads them, so
`bench/books/split.ts` holds out 20% of SONGS (seed `books-phase94-2026-11-14`,
normalised artist + title, so a book and a video of one song share a side).

`make scoreboard-gate BASE=…` is the nightly rule: pass when key accuracy or Billboard
modulation precision rises and no metric falls by more than 0.5 points; under 50
items, where one song outweighs 0.5 points, "no fewer hits".

First board (engine 7f81669, working): key 84.3% (744/883), Billboard tonic 80.2%,
modulation precision 20.2% / recall 100%, books 3 scored of 34 published (2/3 key),
video key 53.6% (30/56). Held out: key 85.6%, Billboard modulation precision 18.9%.
The phase-94 "88.0% on RS200" baseline is D312's whole-corpus capability number;
capabilities.ts now reads 86.7% (130/150). Only 4 of 43 published book analyses carry
a chord-sheet input, so growing the books corpus is first a matter of writing
chords-only input sheets for the 39 pending, not new analyses.
