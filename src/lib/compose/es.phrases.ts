/**
 * Español.
 *
 * No es una glosa del inglés. La pedagogía es la misma — decir qué hace el
 * acorde antes de nombrarlo — pero el vocabulario es el de la armonía en
 * español, no el de una traducción. Una versión anterior traducía *home* por
 * «casa» («Esto es casa», «vuelve a casa», «el acorde de casa»), cosa que
 * ningún método en español escribe (D301, mismo defecto que D300 en francés y
 * D307 en japonés).
 *
 * La armonía funcional en español no habla de la distancia a una casa, sino de
 * **reposo**, **tensión** y **resolución**:
 *
 *   tónica        reposo, estabilidad, centro tonal
 *   subdominante  alejamiento del reposo; preparación de la dominante
 *   dominante     tensión, que pide resolver y tiende hacia la tónica
 *   sensible      la nota a un semitono de la tónica, que tiende hacia ella
 *   resolución    tensión → reposo
 *
 * Términos: grado, cifrado, cadencia perfecta / plagal / rota, dominante
 * secundaria, tonicalización, sustitución tritonal, intercambio modal,
 * acorde pivote, conducción de voces, notas comunes, escala de acorde.
 * Registro: tú, español neutro, sin regionalismos. Modos en su forma española
 * (jónico, dórico, frigio, lidio, mixolidio, eólico, locrio).
 */

import type { Phrases, SubstitutionArgs, SuspensionArgs, VoiceLeadingArgs } from './phrases'

/** Before «grado»: primer, tercer → 1.er, 3.er. */
const ORDINALS: Record<number, string> = {
  1: '1.er', 2: '2.º', 3: '3.er', 4: '4.º', 5: '5.º', 6: '6.º', 7: '7.º',
}

const MODES: Record<string, string> = {
  ionian: 'jónico', dorian: 'dórico', phrygian: 'frigio', lydian: 'lidio',
  mixolydian: 'mixolidio', aeolian: 'eólico', locrian: 'locrio',
}

const JOBS: Record<string, [string, string]> = {
  tonic: [
    'Es el acorde de reposo, el centro de la tonalidad. Todo lo demás se oye en relación con él.',
    'el centro de reposo, la referencia desde la que se mide la tonalidad',
  ],
  subdominant: [
    'Se aleja del reposo sin crear mucha tensión: suena más a salida que a llegada.',
    'alejamiento del reposo, con menos tensión que la dominante',
  ],
  dominant: [
    'Es el acorde de tensión: pide resolver en la tónica, y ninguna otra atracción de la tonalidad es tan fuerte.',
    'la mayor tensión de la tonalidad, la que tiende con más fuerza hacia la tónica',
  ],
  tonicStandIn: [
    'Da más reposo que tensión: comparte dos notas con el acorde de tónica, así que puede sustituirlo sin ser el reposo mismo.',
    'un sustituto de la tónica, con la que comparte dos notas',
  ],
  dominantSoft: [
    'Lleva de vuelta hacia la tónica, pero con suavidad: le falta la sensible, la nota que está un semitono por debajo de la tónica que da fuerza a un V mayor.',
    'una vuelta hacia la tónica, más suave que un V con sensible',
  ],
  modal: [
    'Es lo que da a esta tonalidad su color propio, y no otro.',
    'lo que distingue el color de este modo del de su vecino',
  ],
  chromatic: [
    'Usa notas que no pertenecen a la tonalidad, y por eso resalta tanto sobre todo lo que lo rodea.',
    'ajeno a la tonalidad, está ahí para cumplir una función concreta',
  ],
}

const mode = (m: string) => MODES[m] ?? MODES[m.toLowerCase()] ?? m
const steps = (n: number) => (n === 1 ? 'un paso' : `${n} pasos`)
/** Feminine, agreeing with «versión». */
const dirF = (d: string) => (d === 'brighter' ? 'más brillante' : 'más oscura')
/** Masculine, agreeing with «color» or «modo». */
const dirM = (d: string) => (d === 'brighter' ? 'más brillante' : 'más oscuro')
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
const list = (xs: string[]) =>
  xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`

export const es: Phrases = {
  borrowEffect: (direction, moved, m) =>
    direction === 'darker'
      ? `Lo que oyes es ${moved} bajado un semitono: el acorde conserva la fundamental y la quinta, así que sigue en el mismo lugar, pero con el color del modo ${mode(m)} — la misma armonía, en penumbra. Es el recurso típico para un momento de duda dentro de una canción por lo demás luminosa, y por eso aparece en tantas.`
      : `Al subir ${moved}, el acorde sale del color propio de la tonalidad: misma fundamental, misma quinta, tercera más brillante — el mismo lugar, pero a plena luz. Abre la canción en vez de ensombrecerla.`,

  headlineDegree: (name, numeral) => `${cap(name)} — ${numeral}`,
  headlineRelationship: (numeral, rel) => `${numeral} — ${rel}`,

  ambiguousParallel: (level, a, b) =>
    level === 1
      ? 'Este pasaje oscila entre dos versiones sobre la misma tónica, una clara y otra oscura. Ninguna se impone, y ese es precisamente el efecto.'
      : level === 2
        ? `**Intercambio modal**, no un cambio de tonalidad: ${a} y ${b} comparten tónica, así que la música toma prestado el color del modo paralelo sin ir a ninguna otra parte.`
        : `Paralelas: ${a} / ${b}. Intercambio modal, no modulación.`,
  ambiguousRelative: (level, a, b, ta, tb) =>
    level === 1
      ? `Este pasaje puede oírse en ${ta} o en ${tb}: usan exactamente las mismas notas, y solo las distingue qué acorde se percibe como reposo.`
      : level === 2
        ? `${a} y ${b} son tonalidades **relativas**: mismas notas, distinta tónica. Las notas no las distinguen; solo el énfasis.`
        : `Relativas: ${a} / ${b}. Mismas notas, distinto centro.`,
  ambiguousOther: (level, a, b, ta, tb, shared) =>
    level === 1
      ? `Este pasaje pertenece a la vez a dos tonalidades, ${ta} y ${tb}. No es que el análisis dude: es lo que hace la música.`
      : level === 2
        ? `Aquí la música está realmente en ${a} y en ${b} a la vez: ninguna lectura es mejor que la otra, y ${shared.length} de los acordes pertenecen a ambas.`
        : `${a} / ${b} — comunes: ${shared.join(' ')}`,

  distance: (n) => (n === 1 ? 'un semitono' : n === 2 ? 'un tono' : `${n} semitonos`),

  briefHomeOnly: (centre, sure, alt) =>
    sure || !alt ? `Está en ${centre} de principio a fin.` : `Está en ${centre}. Posible lectura alternativa: ${alt}.`,
  briefModulates: (centre, dests) =>
    `Parte de ${centre}, pero no se queda ahí: modula a ${dests.map((d) => `${d.key} en ${d.section}`).join(', y ')}.`,
  briefStructure: (order, distinct, alternating, kinds) => {
    const shape = alternating
      ? `alternancia de ${distinct[0]} y ${distinct[1]}`
      : order.length === 1
        ? `Una sola ${order[0]}`
        : list(distinct)
    return `${cap(shape)}, con ${kinds} acorde${kinds === 1 ? '' : 's'}.`
  },
  improviseHint: (key, tonic, kind, careful, colour) =>
    kind === null
      ? `Para improvisar en ${key}, sirve cualquier nota iluminada: son las siete con las que está hecha la canción.`
      : `Para improvisar en ${key}, sirve cualquier nota iluminada: son las siete con las que está hecha la canción. La pentatónica ${kind === 'minor' ? 'menor' : 'mayor'} de ${tonic} es esa misma escala sin ${careful.join(' ni ')}. No son notas equivocadas, sino las dos con más tendencia a moverse, así que conviene caer en ellas a propósito y no por accidente.${
          colour
            ? ` Conviene saber que ${colour} es la nota que hace que esto sea ${key} y no un ${kind === 'minor' ? 'menor' : 'mayor'} a secas: la pentatónica es la opción segura, pero también la que pierde ese color.`
            : ''
        }`,
  momentReason: (r) => {
    switch (r.kind) {
      case 'direct-key-change': return `cambio de tonalidad directo a ${r.to}`
      case 'pivot': return `acorde pivote: el ${r.from} pasa a ser ${r.to}`
      case 'secondary-dominant': return `dominante secundaria de ${r.target}`
      case 'tritone-sub': return `sustitución tritonal de la dominante de ${r.target}`
      case 'modal-interchange':
        return `${r.numeral} tomado de ${r.mode ? `${r.tonic} ${mode(r.mode)}` : 'un modo paralelo'}`
      case 'chromatic-mediant': return `mediante cromática sobre ${r.numeral}`
      case 'ambiguous': return 'está en dos tonalidades a la vez'
      case 'outside-key': return `${r.numeral}, fuera de la tonalidad`
      case 'uncommon': return `${r.numeral}, poco habitual aquí`
    }
  },
  briefMoments: (top) =>
    `Vale la pena fijarse en ${top.map((m) => `el ${m.symbol} (${m.reason})`).join(', y en ')}.`,
  briefPlain: (device, key) =>
    device
      ? `${device.symbol} es lo que da a ${key} su sonido: ${device.mode === 'ionian' ? 'la dominante, que tiende a resolver en la tónica' : `el ${device.numeral}, que es lo que caracteriza al modo`}. Haz clic en ${device.symbol} para oírlo${device.mode === 'ionian' ? ' resolver en la tónica' : ' frente al acorde de tónica'}.`
      : `Todos los acordes pertenecen a ${key}. Haz clic en el acorde de tónica y luego en sus vecinos para oír cuánta tensión tiene cada uno.`,
  briefOutside: (notes) => `${list(notes)} vienen de fuera de la tonalidad.`,
  briefNoThirds: (count, total) =>
    `${count >= total ? 'Ninguno de sus acordes tiene' : `${count} de sus acordes tienen`} tercera, así que si suena mayor o menor lo decide la melodía, no la armonía.`,

  headlinePlain: (fn, isRoot) => {
    if (fn === 'tonic' && isRoot) return 'Reposo'
    switch (fn) {
      case 'tonic': return 'Estable, con función de tónica'
      case 'dominant': return 'Tensión — pide resolver'
      case 'subdominant': return 'Se aleja del reposo'
      case 'modal': return 'Prestado de fuera de la tonalidad'
      default: return 'Un acorde ajeno a la tonalidad'
    }
  },
  relationshipTitle: (rel) => {
    switch (rel) {
      case 'secondary-dominant': return 'una dominante secundaria'
      case 'modal-interchange': return 'un acorde prestado'
      case 'tritone-sub': return 'una sustitución tritonal'
      case 'chromatic-mediant': return 'una mediante cromática'
      default: return 'un acorde ajeno a la tonalidad'
    }
  },
  degreeName: (d) =>
    ['', 'la tónica', 'la supertónica', 'la mediante', 'la subdominante', 'la dominante', 'la superdominante', 'la sensible'][d] ?? '',

  sectionModulates: (level, name, from, to, iv) =>
    level === 1
      ? `En esta sección cambia la tonalidad: pasa de ${from} a ${to}, y a partir de ahí todo se mide desde la nueva tónica.`
      : level === 2
        ? `${name} **modula** a ${to}: cambia la propia tonalidad (${iv} respecto a ${from}). Aquí los grados se cuentan desde la nueva tónica.`
        : `Modula a ${to} (${iv} desde ${from}).`,

  brightnessScale:
    'Los modos van del más brillante al más oscuro — lidio, jónico, mixolidio, dórico, eólico, frigio, locrio —, cada uno con una nota rebajada respecto al anterior.',

  pivotDirect: (level, to) =>
    level === 1
      ? 'Aquí cambia la tonalidad sin ningún acorde común que lo prepare: la música aparece, sin más, en otro lugar.'
      : `Modulación directa a ${to}: no hay ningún acorde común con la tonalidad anterior.`,

  pivotShared: (level, fromNumeral, from, toNumeral, to) =>
    level === 1
      ? 'Este acorde hace de bisagra: pertenece a la vez a la tonalidad anterior y a la nueva, y por eso el cambio suena preparado y no brusco.'
      : `**Acorde pivote**: ${fromNumeral} en ${from}, ${toNumeral} en ${to}.`,

  jobPlain: (fn) => JOBS[fn]?.[0] ?? '',
  jobNamed: (fn) => JOBS[fn]?.[1] ?? '',

  roleWithDegree: (degree, centre, fn, named) =>
    `${ORDINALS[degree]} grado de ${centre}, con función de **${fn}**: ${named}.`,

  roleWithoutDegree: (fn, named) => `Aquí cumple función de **${fn}**: ${named}.`,

  quality: (name, notes) => `El acorde en sí es ${name}: ${notes.join(' – ')}.`,

  noThird: (level) =>
    level === 1
      ? 'No tiene tercera, así que por sí solo no suena alegre ni triste: lo decide el resto de la música.'
      : level === 2
        ? 'No tiene tercera, así que nada en el acorde indica si es mayor o menor. El cifrado de arriba lo da la tonalidad, no lo que se oye.'
        : 'Sin tercera: el cifrado lo da la tonalidad, no el acorde.',

  suspension: (level, a: SuspensionArgs) => {
    const held = `${a.heldNote} (la ${a.heldRole})`
    return level === 1
      ? 'La nota que lo haría alegre o triste se ha cambiado por su vecina. Nada en el acorde dice mayor o menor, así que queda en suspenso, y esa es justamente su gracia.'
      : level === 2
        ? `Una **suspensión**: ${held} ocupa el lugar de la tercera. Sin tercera, el acorde no es mayor ni menor: queda sin definir.`
        : `${a.kind}: ${held} en lugar de ${a.thirdNote}, la tercera ${a.thirdQuality}. Sin tercera, sin modo definido.`
  },

  suspensionResolves: (level, note) =>
    level === 1
      ? 'Y sí resuelve: el acorde siguiente recupera la nota que faltaba, así que la suspensión solo era un retardo.'
      : `Resuelve: el acorde siguiente aporta ${note}, así que es un retardo de la tercera y no un color.`,

  suspensionMovesOn: (level, note) =>
    level === 1
      ? 'No llega a resolver. La música sigue adelante sin soltarla, y por eso queda en el aire: es un color, no una pregunta que espera respuesta.'
      : level === 2
        ? `No resuelve: la música sigue adelante en lugar de bajar a ${note}. Aquí la cuarta es un color, no una tensión que tenga que resolverse.`
        : `Sin resolver: sigue adelante en lugar de bajar a ${note}. Color, no tensión.`,

  substitution: (level, a: SubstitutionArgs) =>
    level === 1
      ? `Lo esperable aquí, dentro de la tonalidad, sería ${a.expected}. Este es ese mismo acorde con una nota cambiada — ${a.addedNote} en lugar de ${a.removedNote} —, y esa única nota es toda la diferencia que oyes.`
      : level === 2
        ? `En ${a.centre}, sobre esta fundamental cabría esperar ${a.expected}, el ${a.expectedNumeral}. Este conserva la fundamental y la quinta, y cambia ${a.removedNote}, la ${a.removedRole}, por ${a.addedNote}.`
        : `Frente al ${a.expected} diatónico: ${a.removedRole} → ${a.addedRole}.`,

  substitutionAllInKey: (level, a: SubstitutionArgs) =>
    level === 1
      ? 'Y la nota nueva sigue siendo de la tonalidad. Es otro acorde, pero no uno ajeno: por eso encaja aquí sin sonar a intruso.'
      : level === 2
        ? `Y ${a.added.map((x) => `${x.note} es el ${x.degree}`).join(', ')} de ${a.centre}: todas las notas siguen siendo **diatónicas**, así que sustituye sin tomar nada prestado.`
        : `${a.added.map((x) => `${x.note}=${x.degree}`).join(', ')}: todo diatónico, sustituye sin préstamo.`,

  modalInterchange: (level, tonic, m, n, direction, centre) =>
    level === 1
      ? `No pertenece a esta tonalidad: es el acorde que aparecería en una versión ${dirF(direction)} de ella. La misma tónica, con un color ${dirM(direction)} encima.`
      : level === 2
        ? `**Intercambio modal**: prestado de ${tonic} ${mode(m)}, un modo ${steps(n)} ${dirM(direction)} que ${centre}.`
        : `${tonic} ${mode(m)} — ${steps(n)} ${dirM(direction)}.`,

  diatonicTo: (scales) => `Diatónico en ${scales.join(', ')}.`,

  // Reviewed 2026-10-01 (phase 88) by a model reading as a native-speaking musician; not yet by a person.
  dominantColour: (level, a) =>
    `${level > 1 ? '**Color de dominante**. ' : ''}${a.symbol} parece llevar a ${a.target}, pero ${a.next ? `va a ${a.next}` : 'la canción acaba ahí'}: tensión sin resolver.`,

  nativeRock: (_level, numeral) => `${numeral} es un **acorde propio del rock** en mayor. Se le llama también **prestado** del menor paralelo.`,

  secondaryDominant: (level, target, spoken) =>
    level === 1
      ? 'Por un momento trata a otro acorde como si fuera la tónica, y se dirige hacia él.'
      : level === 2
        ? `Una **dominante secundaria**: es la dominante de ${spoken}, no la de la tonalidad. Toma prestada la atracción de la dominante y la dirige hacia otro acorde durante un compás.`
        : `Tonicaliza ${target}. Sustituto: subV/${target}, a distancia de tritono; admite la escala alterada para la b9/#9.`,

  tritoneSub: (level) =>
    level === 1
      ? 'Cumple la misma función que el acorde que iría normalmente aquí: comparte las dos notas que generan la tensión, pero desde otro bajo.'
      : '**Sustitución tritonal**: comparte el tritono con la dominante a la que sustituye; solo cambia la fundamental.',

  chromaticMediant: () =>
    'Una **mediante cromática**: su fundamental está a distancia de tercera de la tónica, comparte más o menos una nota con el acorde de tónica y no pertenece a ninguna escala de la tonalidad. Por eso suena iluminado desde fuera, y no prestado.',

  insideTonic: (level, symbol) =>
    level === 1
      ? 'Todas sus notas pertenecen también al acorde de tónica. El bajo se ha alejado, pero la armonía no, y por eso suena a reposo y no a salida.'
      : level === 2
        ? `Todas sus notas caben dentro de ${symbol}: es la tónica ampliada. El bajo se ha movido y la armonía no.`
        : `⊂ ${symbol}: función de tónica sobre un bajo desplazado. El cifrado solo refleja el bajo.`,

  voiceLeadingNoMoves: (level, from) =>
    level === 1
      ? `Todas sus notas ya estaban en el ${from} anterior: el acorde apenas cambia.`
      : `Todas las notas se mantienen desde ${from}; solo cambia el nombre.`,

  voiceLeadingSmooth: (a: VoiceLeadingArgs) =>
    `${a.common.length === 1 ? 'Una nota se queda exactamente donde estaba' : `${a.common.length} notas se quedan exactamente donde estaban`}, y ${
      a.moves.length === 1 ? 'la otra se mueve' : `las otras ${a.moves.length} se mueven`
    } como mucho ${es.distance(a.largest)}. Por eso el enlace se desliza en vez de saltar.`,

  voiceLeadingLeap: (a: VoiceLeadingArgs) =>
    `Del ${a.from} se conserva poco, y la nota que más se mueve recorre ${es.distance(a.largest)}: por eso este acorde llega como un cambio brusco.`,

  voiceLeadingNamed: (a: VoiceLeadingArgs) =>
    `**Conducción de voces** desde ${a.from}: ${
      a.common.length ? `${list(a.common)} se mantiene${a.common.length > 1 ? 'n' : ''}` : 'ninguna nota común'
    }${a.moves.length ? `; ${a.moves.map((m) => `${m.from}→${m.to}`).join(', ')} se mueve${a.moves.length > 1 ? 'n' : ''} como mucho ${es.distance(a.largest)}` : ''}.`,

  voiceLeadingTerse: (a: VoiceLeadingArgs) =>
    `Desde ${a.from}: ${a.common.length} comunes, ${a.moves.map((m) => `${m.from}→${m.to} ${m.semitones}`).join(', ')}.`,

  outside: (level, notes, centre) =>
    level === 1
      ? `${notes.length > 1 ? 'Las notas' : 'La nota'} ${list(notes)} no ${notes.length > 1 ? 'están' : 'está'} en la tonalidad. Eso es lo que oyes: lo que hace destacar a este acorde.`
      : level === 2
        ? `${list(notes)} no ${notes.length > 1 ? 'pertenecen' : 'pertenece'} a ${centre}. Una nota ajena a la tonalidad es una nota **cromática**, y es lo que da color al acorde.`
        : `Fuera de la tonalidad: ${notes.join(', ')}.`,

  resolution: (level, note, up, to, into) =>
    level === 1
      ? `${note} se desliza un semitono hacia ${up ? 'arriba' : 'abajo'} hasta el acorde siguiente. Esa es la atracción que se oye.`
      : `${note} ${up ? 'sube' : 'baja'} un semitono hasta ${to}${into ? ` (en ${into})` : ''}: esa es la atracción.`,

  phraseEnd: (level, approach) =>
    level === 1
      ? 'Aquí es donde la frase llega al reposo.'
      : approach === 'perfect'
        ? '**Cadencia perfecta**: la dominante resuelve en la tónica. Es el final más conclusivo de la tonalidad.'
        : approach === 'plagal'
          ? '**Cadencia plagal**: se llega a la tónica desde la subdominante. Más suave; reposa en lugar de resolver una tensión.'
          : approach === 'deceptive'
            ? '**Cadencia rota**: la dominante anunciaba la tónica y en su lugar va al vi, el acorde menor vecino.'
            : 'Aquí la frase llega al reposo.',

  chordTones: (roles) => roles.map((r) => `${r.note} (${r.interval})`).join(', '),

  chordScales: (level, scales, notes) =>
    level === 1
      ? notes.length
        ? `Las notas que encajan sobre él son ${notes.join(' ')}: las que aparecen iluminadas en el mástil.`
        : ''
      : level === 2
        ? `La **escala de acorde** es la escala que encaja con un acorde en su contexto. Aquí: ${scales[0]}.`
        : `Escalas de acorde: ${scales.slice(0, 3).join(' · ')}.`,
}
