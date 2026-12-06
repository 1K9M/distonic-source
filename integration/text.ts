/**
 * The text a host model reads beside the structured result (integration
 * plan §5, "content"): short, intelligible alone, hedged where the result
 * hedges, and never more certain than it. A host with no interactive view
 * shows the person this, or the model's retelling of it.
 *
 * Built from the public result only, so it cannot say anything the
 * structured content does not. The title and artist are not repeated: they
 * are the caller's words, and this is Distonic's.
 */

import type { AnalysisResult, Fact, InspectionResult, ToolError } from './public-schema.ts'

/** How many statements of one kind are written out before "and N more". */
const LISTED = 6

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export function analysisText(r: AnalysisResult): string {
  const out: string[] = []
  const s = r.input_summary
  out.push(`Distonic read ${plural(s.parsed_chord_count, 'chord')} in ${plural(s.section_count, 'section')} of the chart supplied (chord symbols only: no melody, rhythm or voicing).`)

  const h = r.home
  if (!h.selected) out.push('Home key: none proposed — the key detector could not read these chord symbols.')
  else if (h.source === 'user_override') {
    out.push(`Home key: ${h.selected.name}, as the user asked (assumed, not detected).`)
    if (h.detected_reading && h.detected_reading.centre.name !== h.selected.name) out.push(`Without that assumption Distonic would read ${h.detected_reading.centre.name}.`)
  } else {
    out.push(`Home key (tentative): ${h.selected.name}. ${h.selection_reason}`)
    for (const d of h.doubts) out.push(d.text)
  }

  const moving = r.sections.filter((x) => x.centre_relation === 'own_centre')
  for (const x of moving) out.push(`${x.label} (section ${x.index + 1}) reads in ${x.centre!.name}.`)

  const kind = (t: Fact['type']) => r.facts.filter((f) => f.type === t)
  const list = (label: string, facts: Fact[]) => {
    if (!facts.length) return
    const shown = facts.slice(0, LISTED).map((f) => `- ${f.statement}`)
    out.push(`${label}:\n${shown.join('\n')}${facts.length > LISTED ? `\n- …and ${facts.length - LISTED} more in the structured result.` : ''}`)
  }
  list('Passages in two keys', kind('ambiguous_span'))
  list('Outside the key', kind('outside_chord'))
  list('Cadences', kind('cadence'))
  list('Pivot chords', kind('pivot'))
  const repeats = r.sections.filter((x) => x.repeat_of_index !== null)
  if (repeats.length)
    out.push(`Repeats: ${repeats.slice(0, LISTED).map((x) => `${x.label} (section ${x.index + 1}) plays the chords of section ${x.repeat_of_index! + 1}`).join('; ')}${repeats.length > LISTED ? `; and ${repeats.length - LISTED} more` : ''}.`)

  for (const l of r.limitations) if (l.code !== 'CHART_ONLY' && l.code !== 'TITLE_NOT_USED') out.push(l.text)
  out.push('Places above count sections and chords from 1, as a reader does; quote them as given, since the same chords recur with other roles elsewhere.')
  if (!r.detail_window.complete)
    out.push('For one chord in context, inspect it by section_index and chord_index_in_section (both counted from 0); for per-chord readings, ask for detail "full".')
  return out.join('\n')
}

export function inspectionText(r: InspectionResult): string {
  const out: string[] = []
  const role = r.role
  out.push(`${r.symbol}, chord ${r.address.chord_index_in_section + 1} of ${r.section.label}${r.section.label_occurrence > 1 ? ` (its ${ordinal(r.section.label_occurrence)} appearance)` : ''}, section ${r.section.index + 1}.`)
  out.push(`From the symbol: the notes ${r.symbol_facts.tones.join(', ')}${r.symbol_facts.quality_stated ? '' : ' (no third, so neither major nor minor)'}.`)
  const where = role.read_in_basis === 'assumed_key' ? `the assumed key, ${role.read_in.name}` : role.read_in_basis === 'own_centre' ? `${role.read_in.name}, the key this section moves to` : role.read_in.name
  out.push(
    `Read in ${where}: ${role.numeral}, ${role.is_diatonic ? `in the key (${role.function})` : `outside the key (${role.relationship.replace(/-/g, ' ')}${role.borrowed_from.length ? `, borrowed from ${role.borrowed_from.slice(0, 2).join(' or ')}` : ''}${role.target ? `, pointing at ${role.target}` : ''})`}.` +
      (role.resolves_to_target === false ? ' The chord it points at does not come next.' : role.resolves_to_target ? ' The chord it points at comes next.' : ''),
  )
  const c = r.context
  if (c.cadence_here && c.previous) out.push(`With ${c.previous.symbol} before it, it ends a phrase with a ${c.cadence_here} cadence.`)
  if (c.pivot) out.push(`It is ${c.pivot.from_numeral} in ${c.pivot.from.name} and ${c.pivot.to_numeral} in ${c.pivot.to.name}: the chord the change of key turns on.`)
  if (r.voice_leading_options.to_next.length && c.next)
    out.push(
      `Possible voice-leading into ${c.next.symbol} (theory, not what was played): ${r.voice_leading_options.to_next.map((m) => (m.semitones === 0 ? `${m.from} holds` : `${m.from}→${m.to}`)).join(', ')}.`,
    )
  if (r.home.certainty === 'tentative') out.push(`The home key, ${r.home.selected?.name}, is itself a tentative reading.`)
  return out.join('\n')
}

export function errorText(e: ToolError): string {
  return `${e.code}: ${e.message}`
}

const ordinal = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'}`
