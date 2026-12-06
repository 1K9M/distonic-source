/** French realiser (phase 92). Written by a model; no French reader has checked it yet. */
import { makeRomance, type RomanceTable } from './romance.ts'

const ORD = ['', 'premier', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième', 'septième', 'huitième', 'neuvième', 'dixième']
const fem = (o: string) => (o === 'premier' ? 'première' : o)
const m = (the: string, bare: string) => ({ the, bare, nth: (o: string) => `le ${o} ${bare}` })
const f = (the: string, bare: string) => ({ the, bare, nth: (o: string) => `la ${fem(o)} ${bare}` })
const join = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} et ${xs[xs.length - 1]}`)

export const FR: RomanceTable = {
  lang: 'fr',
  // French typography: a no-break space before a colon or a semicolon, as the app's own French text has.
  typeset: (x) => x.replace(/(?<=[^\s\u00a0]):(?=\s|$)/g, '\u00a0:').replace(/(?<=[^\s\u00a0]);(?=\s|$)/g, '\u00a0;'),
  and: 'et',
  size: (n) => (n === 1 ? 'un demi-ton' : n === 2 ? 'un ton' : n === 6 ? 'un triton' : `${['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six'][n] ?? n} demi-tons`),
  direction: (up) => (up ? 'plus haut' : 'plus bas'),
  side: (below) => (below ? 'sous' : 'au-dessus de'),
  counts: ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze'],
  ordinals: ORD,
  sections: {
    intro: f('l’intro', 'intro'),
    verse: m('le couplet', 'couplet'),
    'pre-chorus': m('le pré-refrain', 'pré-refrain'),
    chorus: m('le refrain', 'refrain'),
    bridge: m('le pont', 'pont'),
    outro: m('l’outro', 'outro'),
    solo: m('le solo', 'solo'),
    interlude: m('l’interlude', 'interlude'),
    refrain: m('le refrain', 'refrain'),
    hook: f('l’accroche', 'accroche'),
    coda: f('la coda', 'coda'),
    tag: m('le tag', 'tag'),
    ending: f('la fin', 'fin'),
    breakdown: m('le break', 'break'),
    riff: m('le riff', 'riff'),
    instrumental: m('l’instrumental', 'instrumental'),
    'middle eight': m('le pont', 'pont'),
    'post-chorus': m('le post-refrain', 'post-refrain'),
  },
  part: (n) => `la partie « ${n} »`,
  song: 'le morceau',
  theKey: 'la tonalité',
  modes: { ionian: 'majeur', aeolian: 'mineur', dorian: 'dorien', phrygian: 'phrygien', lydian: 'lydien', mixolydian: 'mixolydien', locrian: 'locrien' },
  spelled: (c, s, ch) => `${c} (écrit ${s}${ch ? ` dans ${ch}` : ''})`,
  being: (s, c) => `${s} sonnant comme ${c}`,
  brings: (notes) => `apporte ${notes}`,
  outsideDetail: (parts) => `${join(parts)}, que la tonalité n’a pas`,
  riseFall: (u, d, semis) => (semis ? `${u} demi-tons vers le haut, puis ${d} vers le bas` : `${u} pas vers le haut, puis ${d} vers le bas`),
  path: {
    on: (n, ch) => `${n} sur ${ch}`,
    step: (up, n, ch) => `${up ? 'monte' : 'descend'} vers ${n} sur ${ch}`,
    back: (up, n, ch) => `${up ? 'remonte' : 'redescend'} vers ${n} quand ${ch} revient`,
    and: ', et ',
  },
  keyLine: (key, reason, dissent) => `Le morceau est en ${key}: ${reason}${dissent}.`,
  reasons: {
    colour: (c, num) => `c’est ${c} (${num}) qui donne au mode sa couleur`,
    cadence: (t) => `la plupart des sections se posent sur ${t}`,
    tonic: (t) => `c’est vers ${t} qu’il revient sans cesse`,
    other: 'aucune autre tonalité ne colle mieux aux accords',
  },
  dissent: { same: (from, key) => `; vu depuis ${from}, c’est aussi ${key}, avec les mêmes notes`, close: (key) => `; ${key} arrive juste derrière` },
  convention: 'Les lignes suivent les notes des accords; la grille ne dit pas comment les accords sont joués.',
  drawer: (label, text) => `Ici, dans ${label}, ${text}`,
  pathLead: (label, text) => `Dans ${label}, ${text}`,
  songLine: (p, n, k) => `Le morceau revient sans cesse à une même suite : ${p} (${n}), ${k} fois en tout.`,
  is: 'est',
  roles: { home: 'le point de repos, là où la tonalité se pose', standIn: 'un substitut du repos, assez proche pour s’y poser', away: 'un pas hors de la tonique, l’accord qui ouvre la phrase', pull: 'l’accord qui ramène vers la tonique' },
  contract: [
    [/\bde le\b/g, 'du'],
    [/\bDe le\b/g, 'Du'],
    [/\bde les\b/g, 'des'],
    [/\bà le\b/g, 'au'],
    [/\bÀ le\b/g, 'Au'],
    [/\bà les\b/g, 'aux'],
    [/\bun demi-tons\b/g, 'un demi-ton'],
    // Elided before words only: chord symbols and numerals keep "de" ("de Em", "de I, IV et V").
    [/\bde ([aeéiouh])/g, 'd’$1'],
    [/\bque ([aeéiou])/g, 'qu’$1'],
  ],
  gloss: {
    sep: ', et |, | et | vers ',
    runs: {
      'ii, V, I': 'l’élan en deux accords vers la tonique',
      'I, IV et V': 'les accords des premier, quatrième et cinquième degrés',
      'IV vers I': 'l’accord du quatrième degré qui rentre à la tonique',
      'iv vers I': 'l’accord mineur du quatrième degré qui rentre à la tonique',
      'iv vers i': 'l’accord du quatrième degré qui rentre à la tonique',
      'IV vers i': 'l’accord majeur du quatrième degré qui rentre à la tonique',
    },
    members: { 'I, IV et V': ['I', 'IV', 'V'], 'IV vers I': ['IV', 'I'], 'iv vers I': ['iv', 'I'], 'iv vers i': ['iv', 'i'], 'IV vers i': ['IV', 'i'] },
    after: /^(?:,|:| —)\s+(?:l’|l'|le\b|la\b|les\b)/,
    home: 'l’accord de la tonique',
    secondary: (t) => `l’accord qui prépare ${t}`,
    tritone: (t) => `le substitut de l’accord qui prépare ${t}`,
    chord: (q, where) => `l’accord ${q} construit sur ${where}`,
    qualities: { major: 'majeur', minor: 'mineur', diminished: 'diminué', 'half-diminished': 'semi-diminué', augmented: 'augmenté', 'major-seventh': 'de septième majeure', 'minor-seventh': 'mineur septième', 'dominant-seventh': 'de septième de dominante' },
    lowered: (d) => `le ${d} degré abaissé`,
    raised: (d) => `le ${d} degré haussé`,
    keyDegree: (d) => `le ${d} degré de la tonalité`,
    degrees: ['', 'premier', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième', 'septième'],
  },
}

export const fr = makeRomance(FR)
