/**
 * A misdetection report the reader can actually send.
 *
 * The obvious design is a Report button that POSTs to `/feedback`. This app
 * cannot do that, and not by accident: it is served with `connect-src 'none'`,
 * so the browser blocks every network request the page could make. That is the
 * promise the About page makes in as many words — "it cannot send your paste to
 * us, because it cannot send anything anywhere" — and a feedback endpoint would
 * quietly retire it.
 *
 * So the report is built in the page and handed to the person, who sends it if
 * they want to. Slower, and it keeps the only interesting property the app has.
 *
 * Two rules about what goes in it:
 *
 *   - **Chord symbols only.** Lyrics are stripped, not because they would not
 *     help but because this module does not carry words anywhere, and a report
 *     is not the place to make an exception. What is left is exactly what the
 *     engine reasoned about.
 *   - **Shown before it is sent.** The payload is rendered for the reader to
 *     read. A report you cannot inspect is a report you should not be asked to
 *     send.
 */

import type { AnalysedChord } from './analysis'
import type { SongKeys } from './key'

/** Bumped by hand when the analysis changes in a way that would move an answer. */
export const ENGINE_VERSION = '2026-09-06'

export interface Report {
  engine: string
  reportedAt: string
  /** What the engine concluded. */
  detected: { key: string; confidence: number }
  /** What the reader says it should be. Free text — they may not know a name. */
  correction: string
  /** Chord symbols in order, sections marked. Never any words. */
  sheet: string
}

/**
 * Rebuild a chords-only sheet from the analysis.
 *
 * Deliberately reconstructed rather than taking the pasted text, which is what
 * makes "no lyrics" a property of the code instead of a promise about a regex.
 * There is no path from the textarea into this string.
 */
export function chordsOnly(chords: AnalysedChord[]): string {
  const lines: string[] = []
  let section = -1
  let row: string[] = []
  const flush = () => {
    if (row.length) lines.push(row.join('   '))
    row = []
  }
  for (const c of chords) {
    if (c.occurrence.sectionIndex !== section) {
      flush()
      section = c.occurrence.sectionIndex
      lines.push(`[${c.occurrence.sectionName ?? `Section ${section + 1}`}]`)
    }
    row.push(c.symbol)
    if (row.length === 4) flush()
  }
  flush()
  return lines.join('\n')
}

export function buildReport(
  chords: AnalysedChord[],
  keys: SongKeys,
  detectedLabel: string,
  correction: string,
): Report {
  return {
    engine: ENGINE_VERSION,
    reportedAt: new Date().toISOString().slice(0, 10),
    detected: { key: detectedLabel, confidence: Number(keys.homeConfidence.toFixed(2)) },
    correction: correction.trim(),
    sheet: chordsOnly(chords),
  }
}

/**
 * The report as a fixture file, ready to drop into `fixtures/misdetections/`.
 *
 * The same text serves both ends: what a tester sends, and what gets committed.
 * A report that has to be transcribed into a test is a report that mostly does
 * not become one.
 */
export function asFixture(report: Report, id: string): string {
  return JSON.stringify(
    {
      id,
      reported: report.reportedAt,
      note: report.correction || `Reported wrong. Engine said ${report.detected.key}.`,
      source: `reported from the app, engine ${report.engine}`,
      sheet: report.sheet,
      expect: {},
      status: 'known-gap',
    },
    null,
    2,
  )
}
