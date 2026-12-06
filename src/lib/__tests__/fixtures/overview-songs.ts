/**
 * Chords and section names only — no words — for the overview tests. Hotel
 * California and Creep are the front page's example cards; Toxic is the chart
 * published at distonic.app/g/pepw2hik, as the gallery holds it.
 */
import { EXAMPLES } from '../../examples'

const byId = (id: string) => EXAMPLES.find((e) => e.id === id)!.sheet

export const HOTEL_CALIFORNIA = byId('hotel-california')
export const CREEP = byId('creep')
export const TOXIC = [
  '[Intro]', 'Cm', '',
  '[Verse]', 'Cm', 'Ebm  G', 'Cm', 'Cm', 'Ebm  G', 'Cm', '',
  '[Bridge]', 'Cm', 'Ebm  G', 'Cm', '',
  '[Chorus]', 'Cm', 'Ebm  D', 'Dbm', 'Cm  Ebm', 'Ab', 'Abm7  F  Cm  Ebm', 'D', 'Db  Cm  Ebm  Ab  Ab7  F', '',
  '[Verse]', 'Cm', 'Ebm', 'G', '',
  '[Bridge]', 'Cm', 'Ebm', 'G  Cm', '',
  '[Chorus]', 'Cm', 'Ebm  D', 'Dbm', 'Cm  Ebm', 'Ab', 'Abm7  F  Cm  Ebm', 'D', 'Db  Cm  Ebm  Ab  Ab7  F',
].join('\n')
