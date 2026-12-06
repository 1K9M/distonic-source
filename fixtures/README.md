# Reported misdetections

One file per report. Each is a chord sheet the engine got wrong, the answer a
player gave, and what happened next.

These exist because the corpus benchmark cannot see the failures that matter
most. It scores agreement with an annotation on 150 songs; it cannot tell you
that the app called a ii-V-I by its relative minor on the one song a tester
actually cared about. A fixture is that song, kept.

## The shape

```json
{
  "id": "2026-09-06-relative-minor-g",
  "reported": "2026-09-06",
  "note": "Says E Aeolian. It's G major — it starts and ends on G.",
  "sheet": "G  Bm  Em  C",
  "expect": { "key": "G Ionian" },
  "status": "known-gap"
}
```

`status` is the whole point:

- **`fixed`** — the engine gets this right, and a test fails if that stops
  being true. This is a regression test.
- **`known-gap`** — the engine still gets it wrong. The test does *not* fail;
  it counts them, and it fails if a known gap starts passing without being
  promoted. A backlog you can measure beats a backlog you can remember.

## Adding one

Drop the JSON in `misdetections/`. Nothing to register. `npm test` picks it up.

Sheets here are chords only — no lyrics, ever, same rule as the rest of this
module. A report that arrives with words in it gets its words stripped before
it becomes a fixture.
