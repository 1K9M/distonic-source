/** Spanish realiser (phase 92). Written by a model; no Spanish reader has checked it yet. */
import { makeRomance, type RomanceTable } from './romance.ts'

const ORD = ['', 'primer', 'segundo', 'tercer', 'cuarto', 'quinto', 'sexto', 'séptimo', 'octavo', 'noveno', 'décimo']
const fem = (o: string) => (o === 'primer' ? 'primera' : o === 'tercer' ? 'tercera' : o.replace(/o$/, 'a'))
const m = (the: string, bare: string) => ({ the, bare, nth: (o: string) => `el ${o} ${bare}` })
const f = (the: string, bare: string) => ({ the, bare, nth: (o: string) => `la ${fem(o)} ${bare}` })
const join = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`)

export const ES: RomanceTable = {
  lang: 'es',
  and: 'y',
  size: (n) => (n === 1 ? 'un semitono' : n === 2 ? 'un tono' : n === 6 ? 'un tritono' : `${['cero', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis'][n] ?? n} semitonos`),
  direction: (up) => (up ? 'más arriba' : 'más abajo'),
  side: (below) => (below ? 'por debajo de' : 'por encima de'),
  counts: ['cero', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce'],
  ordinals: ORD,
  sections: {
    intro: f('la intro', 'intro'),
    verse: f('la estrofa', 'estrofa'),
    'pre-chorus': m('el preestribillo', 'preestribillo'),
    chorus: m('el estribillo', 'estribillo'),
    bridge: m('el puente', 'puente'),
    outro: m('el final', 'final'),
    solo: m('el solo', 'solo'),
    interlude: m('el interludio', 'interludio'),
    refrain: m('el estribillo', 'estribillo'),
    hook: m('el gancho', 'gancho'),
    coda: f('la coda', 'coda'),
    tag: m('el tag', 'tag'),
    ending: m('el final', 'final'),
    breakdown: m('el break', 'break'),
    riff: m('el riff', 'riff'),
    instrumental: m('el instrumental', 'instrumental'),
    'middle eight': m('el puente', 'puente'),
    'post-chorus': m('el posestribillo', 'posestribillo'),
  },
  part: (n) => `la parte «${n}»`,
  song: 'la canción',
  theKey: 'la tonalidad',
  modes: { ionian: 'mayor', aeolian: 'menor', dorian: 'dórico', phrygian: 'frigio', lydian: 'lidio', mixolydian: 'mixolidio', locrian: 'locrio' },
  spelled: (c, s, ch) => `${c} (escrito ${s}${ch ? ` en ${ch}` : ''})`,
  being: (s, c) => `${s} suena como ${c}`,
  brings: (notes) => `trae ${notes}`,
  outsideDetail: (parts) => `${join(parts)}, que la tonalidad no tiene`,
  riseFall: (u, d, semis) => (semis ? `${u} semitonos hacia arriba y luego ${d} hacia abajo` : `${u} pasos hacia arriba y luego ${d} hacia abajo`),
  path: {
    on: (n, ch) => `${n} en ${ch}`,
    step: (up, n, ch) => `${up ? 'sube' : 'baja'} a ${n} en ${ch}`,
    back: (up, n, ch) => `${up ? 'sube' : 'baja'} a ${n} cuando vuelve ${ch}`,
    and: ' y ',
  },
  keyLine: (key, reason, dissent) => `La canción está en ${key}: ${reason}${dissent}.`,
  reasons: {
    colour: (c, num) => `${c} (${num}) es el acorde que le da al modo su color`,
    cadence: (t) => `casi todas las secciones terminan en ${t}`,
    tonic: (t) => `${t} es el acorde al que siempre vuelve`,
    other: 'ninguna otra tonalidad encaja mejor con los acordes',
  },
  dissent: { same: (from, key) => `; vista desde ${from}, también es ${key}, con las mismas notas`, close: (key) => `; ${key} queda muy cerca` },
  convention: 'Las líneas siguen las notas de los acordes; el cifrado no dice cómo se tocan los acordes.',
  drawer: (label, text) => `Aquí, en ${label}, ${text}`,
  pathLead: (label, text) => `En ${label}, ${text}`,
  songLine: (p, n, k) => `La canción vuelve una y otra vez a la misma progresión: ${p} (${n}), ${k} veces en total.`,
  is: 'es',
  roles: { home: 'el punto de reposo, donde descansa la tonalidad', standIn: 'un sustituto del reposo, lo bastante cerca para descansar en él', away: 'un paso fuera de casa, el acorde que abre la frase', pull: 'el acorde que tira de vuelta hacia casa' },
  contract: [
    [/\bde el\b/g, 'del'],
    [/\bDe el\b/g, 'Del'],
    [/\ba el\b/g, 'al'],
    [/\bA el\b/g, 'Al'],
    [/\bun semitonos\b/g, 'un semitono'],
    [/\bun pasos\b/g, 'un paso'],
  ],
  gloss: {
    sep: ', y |, | y | a ',
    runs: {
      'ii, V, I': 'el impulso de dos acordes hacia la tónica',
      'I, IV y V': 'los acordes de los grados primero, cuarto y quinto',
      'IV a I': 'el acorde del cuarto grado que vuelve a la tónica',
      'iv a I': 'el acorde menor del cuarto grado que vuelve a la tónica',
      'iv a i': 'el acorde del cuarto grado que vuelve a la tónica',
      'IV a i': 'el acorde mayor del cuarto grado que vuelve a la tónica',
    },
    members: { 'I, IV y V': ['I', 'IV', 'V'], 'IV a I': ['IV', 'I'], 'iv a I': ['iv', 'I'], 'iv a i': ['iv', 'i'], 'IV a i': ['IV', 'i'] },
    after: /^(?:,|:| —)\s+(?:el|la|los|las)\b/,
    home: 'el acorde de tónica',
    secondary: (t) => `el acorde que prepara ${t}`,
    tritone: (t) => `el sustituto del acorde que prepara ${t}`,
    chord: (q, where) => `el acorde ${q} construido sobre ${where}`,
    qualities: { major: 'mayor', minor: 'menor', diminished: 'disminuido', 'half-diminished': 'semidisminuido', augmented: 'aumentado', 'major-seventh': 'de séptima mayor', 'minor-seventh': 'menor con séptima', 'dominant-seventh': 'de séptima de dominante' },
    lowered: (d) => `el ${d} grado rebajado`,
    raised: (d) => `el ${d} grado elevado`,
    keyDegree: (d) => `el ${d} grado de la tonalidad`,
    degrees: ['', 'primer', 'segundo', 'tercer', 'cuarto', 'quinto', 'sexto', 'séptimo'],
  },
}

export const es = makeRomance(ES)
