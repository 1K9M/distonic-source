# "Open in Distonic": the handoff contract, version 1

A separate tool and a separate version from the analysis contract (`CONTRACT.md`, schema 1.0, which this
does not change). Code: `handoff.ts`; tool `prepare_chart_handoff` (`../mcp/tools.ts`); decisions D526, D527.

## When

Only when the user asks to open their chart in Distonic, or for a link to it: a click on "Open in Distonic"
in the view, or the request in words in a host without the view. An analysis never carries a link
(tested), and no link is made while analysing.

## Arguments

| argument | rule |
|---|---|
| `chart` (required) | Exactly the chart that was analysed. The analysis limits apply (64 KiB of UTF-8, 512 chords, 32 sections), and so does `NO_READABLE_CHORDS`: no link is made to a chart Distonic would refuse. |
| `title` | At most 200 characters; carried as the song's title. A blank title is not carried (the app drops it). |
| `artist` | Accepted, so a host can pass what it passed to the analysis. **Not carried**: the share format has no artist. Listed in `carries.not_carried`. |
| `key_override` | The same shape and spellings as the analysis (`major`/`minor` become `ionian`/`aeolian`). Omit it for automatic detection. |

Unknown arguments are refused (`INVALID_INPUT`). Errors use the analysis contract's error shape and codes.

## The link

`https://distonic.app/#s=1.<payload>`: the app's own long share link (`src/lib/share/fragment.ts`), the same
bytes its Share button writes for the same song. `<payload>` is base64url of the raw-deflated JSON
`{sheet, title?, centre?}`.

- **Compressed and encoded, not encrypted.** Anyone with the link can read the chart, and the host sees it.
  The tool's text and the view say: *"This link contains your chart. Anyone with it can open it."*
- **Not stored anywhere.** There is no short link, no upload and no database. The chart is never put in a
  query string. A browser does not send the fragment to distonic.app's server; the app decodes it in the page.
- **Destination:** `ServerConfig.handoffOrigin`, which must be in `HANDOFF_ORIGINS`
  (`https://distonic.app` only). Anything else, including `http:`, is refused, so a misconfigured server
  cannot write a link elsewhere.
- **What arrives:** the app analyses the chart again on its own, with the title and the assumed key. Its
  address bar is left as it was (D32): the app writes no history and no hash.
- **What does not travel:** the host's prose, the conversation, the artist, the per-chord page being viewed,
  and the inspected chord.

## The ceiling

**8,192 bytes for the complete URL**, inclusive (`MAX_URL_BYTES`). Counted as the UTF-8 bytes of the
serialised URL string (`new TextEncoder().encode(url).length`, `byte_counting: utf8_bytes_of_complete_url`).
The URL is ASCII, so bytes equal characters. This is a **proposed compatibility budget** (D526), not a
measured platform limit. Measured in its support:

- Chromium 153, WebKit 26.6 and Firefox 155 open links of exactly 8,192 bytes, and a 14,106-byte one,
  and the app decodes them exactly.
- ChatGPT and Claude open them through their link bridges (see the host reports).

Above the ceiling there is **no link**, and nothing is shortened. `status: too_long` comes with:

- `url_bytes` (measured), `limit_bytes`;
- `destination` (`https://distonic.app/`, no chart);
- `fallback.header_lines`: ChordPro lines to put above the pasted chart. `{title: …}` is read by the app.
  `{key: …}` is ignored by the app and is there for the reader. Braces and line breaks in a title become
  spaces in that line only;
- `fallback.steps`: open the destination, paste the chart unchanged, set the key with the key picker.

The tool does not echo the chart back: the host already has it, and echoing it would exceed the result
budget. The view offers the export itself: **Copy the chart** (header lines, then the chart exactly) and,
where the host supports downloads, **Download the chart**. Refusals are stated.

Real charts above the ceiling are the ones with many lines of words. A chord-only chart at the 512-chord
limit deflates to well under it.

## Result (`structuredContent`)

| field | |
|---|---|
| `handoff_version` | `"1"` |
| `engine_version`, `request_id` | as in the analysis |
| `status` | `link` or `too_long` |
| `url` | the link, or null |
| `url_bytes`, `limit_bytes`, `byte_counting` | as above |
| `disclosure` | the sentence above with a link; null without |
| `carries` | `{chart: "exact", title, key_override (centre or null), not_carried}` |
| `fallback` | null with a link; `{header_lines, steps}` without |
| `note` | what travels and what does not |

Every answer is checked against `HandoffResultSchema` before it is sent. The schema is not advertised in
`tools/list`, to keep discovery small (D527).

## Logs and privacy

The boundary logs the tool name and outcome code, never the link, its fragment, the chart or the title
(tested). The service and the host receive the chart. This integration does **not** make the browser
app's claim that a song never leaves the device.

## Round trip (tested)

`../mcp/harness/roundtrip.ts` opens the tool's own links in the built app, in three browser engines. It
compares what the app keeps and shows with the facade's analysis: the exact sheet (Unicode included), the
title, a manual or automatic key with the automatic reading apart, every section and its own key, and every
chord's numeral in playing order. It also covers 8,192 and 8,193 bytes, and malformed and unsupported
fragments.
