/**
 * Français.
 *
 * Le vocabulaire vient de l'harmonie francophone, pas d'une traduction de
 * l'anglais. Deux versions ont précédé celle-ci : la première traduisait
 * *home* par « la maison » — « retombant à la maison », « l'accord de
 * maison » — ce qu'aucune méthode française n'écrit ; la seconde corrigeait le
 * mot mais gardait la charpente anglaise.
 *
 * Ce qui manquait n'était pas du lexique, c'était le cadre. L'harmonie
 * française ne raconte pas une distance à une maison : elle décrit un
 * mouvement de **tension** et de **détente** autour d'un **centre de
 * gravité**.
 *
 *   tonique         le centre de gravité, la stabilité, le repos
 *   sous-dominante  ce qui fait sortir de la stabilité ; la jonction entre
 *                   le repos et la dominante
 *   dominante       « le degré de la tension », qui attire vers la tonique
 *   sensible        la note dont l'attraction vers la tonique fait le système
 *   résolution      SD → D → T, la détente qui ramène à la tonique
 *
 * Termes jazz vérifiés dans les mêmes sources : cadence parfaite, cadence
 * plagale, conduite des voix, dominante secondaire, substitution tritonique,
 * emprunt (« en jazz on emprunte les accords aux trois gammes mineures »),
 * les tensions.
 *
 * Sources : Abromont & de Montalembert, *Guide de la théorie de la musique*
 * (Fayard) pour le cadre général ; Poudras, *L'harmonie jazz*, pour le
 * vocabulaire jazz ; cours d'harmonie tonale francophones pour tension /
 * détente et les fonctions.
 */

import type { Phrases, SubstitutionArgs, SuspensionArgs, VoiceLeadingArgs } from './phrases'

const ORDINALS: Record<number, string> = {
  1: '1er', 2: '2e', 3: '3e', 4: '4e', 5: '5e', 6: '6e', 7: '7e',
}
const MODES: Record<string, string> = {
  ionian: 'ionien', dorian: 'dorien', phrygian: 'phrygien', lydian: 'lydien',
  mixolydian: 'mixolydien', aeolian: 'éolien', locrian: 'locrien',
}
const JOBS: Record<string, [string, string]> = {
  tonic: [
    'C’est le centre de gravité. Tout le reste de la tonalité s’entend par rapport à lui.',
    'le degré de stabilité, celui d’où la tonalité se mesure',
  ],
  subdominant: [
    'Il fait sortir de la stabilité sans installer de vraie tension : la jonction entre le repos et la dominante.',
    'la sortie de la stabilité, moins tendue que la dominante',
  ],
  dominant: [
    'C’est le degré de la tension. Il attire vers la tonique et appelle la détente.',
    'le degré de la tension, celui qui attire vers la tonique',
  ],
  tonicStandIn: [
    'Il repose plutôt qu’il n’attire : il partage deux notes avec l’accord de tonique, et peut le remplacer sans être le repos lui-même.',
    'un substitut de la tonique, avec qui il partage deux notes',
  ],
  dominantSoft: [
    'Il ramène vers la tonique, mais en douceur : il lui manque la sensible, la note située un demi-ton sous la tonique qui donne sa force à un V majeur.',
    'un retour vers la tonique, plus doux qu’un V avec la sensible',
  ],
  modal: [
    'C’est lui qui donne à cette tonalité sa couleur, et pas une autre.',
    'ce qui colore ce mode plutôt que le mode voisin',
  ],
  chromatic: [
    'Il emploie des notes absentes de la tonalité : d’où son relief sur tout ce qui l’entoure.',
    'hors tonalité, avec un rôle précis plutôt qu’une appartenance',
  ],
}

const mode = (m: string) => MODES[m] ?? m
const steps = (n: number) => (n === 1 ? 'un cran' : `${n} crans`)
const dir = (d: string) => (d === 'brighter' ? 'plus claire' : 'plus sombre')
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
const list = (xs: string[]) =>
  xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} et ${xs[xs.length - 1]}`

export const fr: Phrases = {
  borrowEffect: (direction, moved, m) =>
    direction === 'darker'
      ? `Ce que vous entendez, c’est le ${moved} abaissé : l’accord garde sa fondamentale et sa quinte, il reste donc sur le même degré, mais prend la couleur du mode ${mode(m.toLowerCase())} — la même harmonie, passée à l’ombre. C’est le procédé classique pour glisser un instant de doute dans un morceau par ailleurs lumineux, d’où sa fréquence.`
      : `Le ${moved} haussé fait sortir l’accord de la couleur propre à la tonalité : même fondamentale, même quinte, tierce plus claire — le même accord, mais éclairé. Le morceau s’ouvre au lieu de s’assombrir.`,

  headlineDegree: (name, numeral) => `${cap(name)} — ${numeral}`,
  headlineRelationship: (numeral, rel) => `${numeral} — ${rel}`,

  ambiguousParallel: (level, a, b) =>
    level === 1
      ? 'Ce passage hésite entre deux versions de la même tonique : la claire et la sombre. Aucune ne l’emporte, et c’est précisément l’effet.'
      : level === 2
        ? `**Emprunt modal**, et non changement de tonalité : ${a} et ${b} partagent une tonique, la musique emprunte donc la couleur du mode parallèle sans aller nulle part.`
        : `Parallèles : ${a} / ${b}. Emprunt, pas modulation.`,
  ambiguousRelative: (level, a, b, ta, tb) =>
    level === 1
      ? `Ce passage peut s’entendre en ${ta} ou en ${tb} : ce sont exactement les mêmes notes, et seul l’accord perçu comme point de repos permet de les distinguer.`
      : level === 2
        ? `${a} et ${b} sont des tonalités **relatives** : mêmes notes, tonique différente. Rien dans le matériau sonore ne les sépare, seulement l’accentuation.`
        : `Relatives : ${a} / ${b}. Même collection, centre différent.`,
  ambiguousOther: (level, a, b, ta, tb, shared) =>
    level === 1
      ? `Ce passage relève de deux tonalités à la fois, ${ta} et ${tb}. L’hésitation n’est pas dans l’analyse : elle est dans la musique elle-même.`
      : level === 2
        ? `Véritablement dans ${a} et dans ${b} ici : aucune des deux lectures ne l’emporte, et ${shared.length} des accords appartiennent aux deux.`
        : `${a} / ${b} — communs ${shared.join(' ')}`,

  distance: (n) => (n === 1 ? 'un demi-ton' : n === 2 ? 'un ton' : `${n} demi-tons`),

  briefHomeOnly: (centre, sure, alt) =>
    sure || !alt ? `Le morceau est en ${centre} d’un bout à l’autre.` : `Le morceau est en ${centre}. Lecture alternative possible : ${alt}.`,
  briefModulates: (centre, dests) =>
    `Il s’installe en ${centre} et n’y reste pas : il passe à ${dests.map((d) => `${d.key} pour ${d.section}`).join(', et ')}.`,
  briefStructure: (order, distinct, alternating, kinds) => {
    const shape = alternating
      ? `${distinct[0]} et ${distinct[1]} en alternance`
      : order.length === 1
        ? `Un seul ${order[0]}`
        : list(distinct)
    return `${cap(shape)}, bâti sur ${kinds} accord${kinds === 1 ? '' : 's'}.`
  },
  improviseHint: (key, tonic, kind, careful, colour) =>
    kind === null
      ? `Pour jouer sur ${key}, toutes les notes allumées conviennent : ce sont les sept dont le morceau est fait.`
      : `Pour jouer sur ${key}, toutes les notes allumées conviennent : ce sont les sept dont le morceau est fait. La pentatonique ${kind === 'minor' ? 'mineure' : 'majeure'} de ${tonic}, c’est cette gamme sans ${careful.join(' ni ')} — pas de fausses notes, mais les deux qui appellent le plus une suite : à poser volontairement plutôt que par hasard.${
          colour
            ? ` À savoir : ${colour} est la note qui fait que c’est ${key} et non un simple ${kind === 'minor' ? 'mineur' : 'majeur'} — la pentatonique est donc l’option sûre, et celle qui perd la couleur.`
            : ''
        }`,
  momentReason: (r) => {
    switch (r.kind) {
      case 'direct-key-change': return `changement de tonalité direct vers ${r.to}`
      case 'pivot': return `pivot — ${r.from} devient ${r.to}`
      case 'secondary-dominant': return `dominante secondaire de ${r.target}`
      case 'tritone-sub': return `substitution tritonique de la dominante de ${r.target}`
      case 'modal-interchange':
        return `${r.numeral} emprunté à ${r.mode ? `${r.tonic} ${mode(r.mode)}` : 'un mode parallèle'}`
      case 'chromatic-mediant': return `médiante chromatique sur ${r.numeral}`
      case 'ambiguous': return 'tient dans deux tonalités à la fois'
      case 'outside-key': return `${r.numeral} — hors de la tonalité`
      case 'uncommon': return `${r.numeral} — rare ici`
    }
  },
  briefMoments: (top) =>
    `Ce qui mérite un second regard : ${top.map((m) => `le ${m.symbol} (${m.reason})`).join(', et ')}.`,
  briefPlain: (device, key) =>
    device
      ? `${device.symbol} est ce qui donne à ${key} sa couleur : ${device.mode === 'ionian' ? 'la dominante, qui attire vers la tonique' : `le ${device.numeral}, qui signe le mode`}. Cliquez sur ${device.symbol} pour l’entendre${device.mode === 'ionian' ? ' se résoudre sur la tonique' : ' face à l’accord de tonique'}.`
      : `Tous les accords restent dans ${key}. Cliquez sur l’accord de tonique, puis sur ses voisins, pour entendre à quel point chacun s’en écarte.`,
  briefOutside: (notes) => `${list(notes)} ${notes.length > 1 ? 'sont étrangers' : 'est étranger'} à la tonalité.`,
  briefNoThirds: (count, total) =>
    `${count >= total ? 'Aucun de ses accords n’a' : `${count} de ses accords ont`} de tierce : c’est donc la mélodie, et non l’harmonie, qui décide si cela sonne majeur ou mineur.`,

  headlinePlain: (fn, isRoot) => {
    if (fn === 'tonic' && isRoot) return 'Le repos'
    switch (fn) {
      case 'tonic': return 'Stable, proche de la tonique'
      case 'dominant': return 'Tendu — il appelle la tonique'
      case 'subdominant': return 'Un pas hors du repos'
      case 'modal': return 'Emprunté à un autre mode'
      default: return 'Un accord hors tonalité'
    }
  },
  relationshipTitle: (rel) => {
    switch (rel) {
      case 'secondary-dominant': return 'une dominante secondaire'
      case 'modal-interchange': return 'un accord emprunté'
      case 'tritone-sub': return 'une substitution tritonique'
      case 'chromatic-mediant': return 'une médiante chromatique'
      default: return 'un accord hors tonalité'
    }
  },
  degreeName: (d) =>
    ['', 'la tonique', 'la sus-tonique', 'la médiante', 'la sous-dominante', 'la dominante', 'la sus-dominante', 'la sensible'][d] ?? '',

  sectionModulates: (level, name, from, to, iv) =>
    level === 1
      ? `Cette section change de tonique : elle passe de ${from} à ${to}, et tout s’y mesure désormais à partir de là.`
      : level === 2
        ? `${name} **module** vers ${to} : la tonalité elle-même change, à un ${iv} de ${from}. Ici les degrés se comptent depuis la nouvelle tonique.`
        : `Module vers ${to} (${iv} depuis ${from}).`,

  brightnessScale:
    'Les modes vont du clair au sombre — lydien, ionien, mixolydien, dorien, éolien, phrygien, locrien — chacun avec une note plus basse que le précédent.',

  pivotDirect: (level, to) =>
    level === 1
      ? 'La tonalité change ici, sans rien de partagé pour la préparer : elle atterrit simplement ailleurs.'
      : `Modulation directe vers ${to} — aucun accord n’est partagé avec l’ancienne tonalité.`,

  pivotShared: (level, fromNumeral, from, toNumeral, to) =>
    level === 1
      ? 'Voici la charnière. Cet accord appartient à la fois à l’ancienne tonalité et à la nouvelle, et c’est ce qui rend le changement préparé plutôt qu’abrupt.'
      : `**Accord pivot** : ${fromNumeral} en ${from}, ${toNumeral} en ${to}.`,

  jobPlain: (fn) => JOBS[fn]?.[0] ?? '',
  jobNamed: (fn) => JOBS[fn]?.[1] ?? '',

  roleWithDegree: (degree, centre, fn, named) =>
    `Le ${ORDINALS[degree]} degré de ${centre}. Fonction : **${fn}** — ${named}.`,

  roleWithoutDegree: (fn, named) => `Fonction ici : **${fn}** — ${named}.`,

  quality: (name, notes) => `L’accord lui-même est ${name} : ${notes.join(' – ')}.`,

  noThird: (level) =>
    level === 1
      ? 'Pas de tierce : seul, il n’est ni clair ni sombre. C’est le reste de la musique qui tranche.'
      : level === 2
        ? 'Pas de tierce : rien dans l’accord n’indique s’il est majeur ou mineur. Le chiffrage ci-dessus vient de la tonalité, pas de ce que vous entendez.'
        : 'Pas de tierce — le chiffrage est celui de la tonalité, pas de l’accord.',

  suspension: (level, a: SuspensionArgs) => {
    const held = `${a.heldNote} (la ${a.heldRole})`
    return level === 1
      ? 'La note qui déciderait de son caractère est remplacée par sa voisine. Rien n’indique majeur ni mineur : l’accord reste en suspens, et c’est précisément l’effet recherché.'
      : level === 2
        ? `Une **suspension** : ${held} occupe la place de la tierce. Sans tierce, l’accord n’est ni majeur ni mineur — il refuse de se prononcer.`
        : `${a.kind} : ${held} à la place de ${a.thirdNote}, la tierce ${a.thirdQuality}. Pas de tierce, aucune affirmation de mode.`
  },

  suspensionResolves: (level, note) =>
    level === 1
      ? 'Elle se pose tout de même : l’accord suivant remet la note manquante, le flottement n’était qu’un retard.'
      : `Se résout — l’accord suivant fournit ${note} : c’est donc une tierce retardée et non une couleur.`,

  suspensionMovesOn: (level, note) =>
    level === 1
      ? 'Elle ne se pose jamais. La musique avance en la gardant, et c’est pourquoi elle reste en suspens au lieu de se résoudre — une couleur, pas une question en attente de réponse.'
      : level === 2
        ? `Elle n’atterrit jamais : la musique avance au lieu de descendre sur ${note}. La quarte est ici une couleur, pas une tension à décharger.`
        : `Non résolue — avance au lieu de descendre sur ${note}. Couleur, pas tension.`,

  substitution: (level, a: SubstitutionArgs) =>
    level === 1
      ? `Normalement la tonalité donnerait ${a.expected} ici. C’est cet accord avec une note changée — ${a.removedNote} remplacé par ${a.addedNote} — et cette seule note fait toute la différence que vous entendez.`
      : level === 2
        ? `${a.centre} prévoit ${a.expected} sur cette fondamentale — le ${a.expectedNumeral}. Celui-ci garde la fondamentale et la quinte et remplace ${a.removedNote}, la ${a.removedRole}, par ${a.addedNote}.`
        : `Face au ${a.expected} diatonique : ${a.removedRole} → ${a.addedRole}.`,

  substitutionAllInKey: (level, a: SubstitutionArgs) =>
    level === 1
      ? 'Et la note qui entre appartient encore à la tonalité : un autre accord, non un accord étranger. D’où son naturel à cet endroit.'
      : level === 2
        ? `Et ${a.added.map((x) => `${x.note} est le ${x.degree}`).join(', ')} de ${a.centre} : toutes les notes restent **diatoniques**, la substitution se fait donc sans emprunt.`
        : `${a.added.map((x) => `${x.note}=${x.degree}`).join(', ')} — tout diatonique, substitue sans emprunt.`,

  modalInterchange: (level, tonic, m, n, direction, centre) =>
    level === 1
      ? `Il n’appartient pas à cette tonalité : c’est un **emprunt** à sa version ${dir(direction)}. Même tonique, une couleur ${dir(direction)} par-dessus.`
      : level === 2
        ? `**Emprunt modal** : emprunté à ${tonic} ${mode(m)}, ${steps(n)} ${dir(direction)} que ${centre}.`
        : `${tonic} ${mode(m)} — ${steps(n)} ${dir(direction)}.`,

  diatonicTo: (scales) => `Diatonique à ${scales.join(', ')}.`,

  // Reviewed 2026-10-01 (phase 88) by a model reading as a native-speaking musician; not yet by a person.
  dominantColour: (level, a) =>
    `${level > 1 ? '**Couleur de dominante**. ' : ''}${a.symbol} appelle ${a.target}, mais ${a.next ? `va vers ${a.next}` : 'le morceau s’y arrête'} : la tension sans la résolution.`,

  nativeRock: (_level, numeral) => `${numeral} est un **accord propre au rock** en majeur. On parle aussi d’**emprunt** au mineur homonyme.`,

  secondaryDominant: (level, target, spoken) =>
    level === 1
      ? 'Le temps d’un accord, il traite un autre degré comme s’il était la tonique, et l’appelle à sa place.'
      : level === 2
        ? `Une **dominante secondaire** : l’accord de cinquième degré de ${spoken}, et non celui de la tonalité. Il emprunte la tension de la dominante et la dirige ailleurs le temps d’une mesure.`
        : `Tonicise ${target}. Substitut : subV/${target} à un triton ; l’altérée est disponible pour la b9/#9.`,

  tritoneSub: (level) =>
    level === 1
      ? 'Il remplit la même fonction que l’accord attendu ici : il en partage le triton, qui est ce qui crée la tension, mais sur une autre basse.'
      : '**Substitution tritonique** — le triton est commun aux deux dominantes, ce qui conserve la fonction ; seule la fondamentale change.',

  chromaticMediant: () =>
    'Une **médiante chromatique** : sa fondamentale est à une tierce de la tonique, elle ne partage guère qu’une note avec elle, et elle n’appartient à aucune gamme de la tonalité. D’où cette impression d’éclairage venu d’ailleurs plutôt que d’emprunt.',

  insideTonic: (level, symbol) =>
    level === 1
      ? 'Toutes ses notes appartiennent aussi à l’accord de tonique. La basse s’est déplacée, l’harmonie non : d’où cette impression de repos plutôt que de départ.'
      : level === 2
        ? `Toutes ses notes sont contenues dans ${symbol} : la tonique enrichie. La basse s’est déplacée, l’harmonie non.`
        : `⊂ ${symbol} — fonction de tonique sous une basse déplacée. Le chiffrage ne reflète que la basse.`,

  voiceLeadingNoMoves: (level, from) =>
    level === 1
      ? `Toutes ses notes se trouvaient déjà dans le ${from} précédent — l’accord ne change presque pas.`
      : `Toutes les notes sont tenues depuis ${from} ; seule l’étiquette change.`,

  voiceLeadingSmooth: (a: VoiceLeadingArgs) =>
    `${a.common.length === 1 ? 'Une note reste exactement où elle était' : `${a.common.length} notes restent exactement où elles étaient`}, et ${
      a.moves.length === 1 ? 'l’autre se déplace' : `les ${a.moves.length} autres se déplacent`
    } de ${fr.distance(a.largest)} au plus. D’où l’impression de glissement plutôt que de saut.`,

  voiceLeadingLeap: (a: VoiceLeadingArgs) =>
    `Peu de choses sont tenues depuis le ${a.from}, et la note qui va le plus loin se déplace de ${fr.distance(a.largest)} — d’où cet effet de rupture.`,

  voiceLeadingNamed: (a: VoiceLeadingArgs) =>
    `**Conduite des voix** depuis ${a.from} : ${
      a.common.length ? `${list(a.common)} tenue${a.common.length > 1 ? 's' : ''}` : 'aucune note commune'
    }${a.moves.length ? `, ${a.moves.map((m) => `${m.from}→${m.to}`).join(', ')} se déplaçant de ${fr.distance(a.largest)} au plus` : ''}.`,

  voiceLeadingTerse: (a: VoiceLeadingArgs) =>
    `Depuis ${a.from} : ${a.common.length} commune(s), ${a.moves.map((m) => `${m.from}→${m.to} ${m.semitones}`).join(', ')}.`,

  outside: (level, notes, centre) =>
    level === 1
      ? `${notes.length > 1 ? 'Les notes' : 'La note'} ${list(notes)} ne ${notes.length > 1 ? 'sont' : 'est'} pas dans la tonalité. C’est ce que vous entendez, et ce qui fait ressortir cet accord.`
      : level === 2
        ? `${list(notes)} n’${notes.length > 1 ? 'appartiennent' : 'appartient'} pas à ${centre}. Une note hors tonalité est une note **chromatique**, et c’est elle qui donne sa couleur à l’accord.`
        : `Hors tonalité : ${notes.join(', ')}.`,

  resolution: (level, note, up, to, into) =>
    level === 1
      ? `${note} glisse d’un demi-ton vers le ${up ? 'haut' : 'bas'} jusqu’à l’accord suivant : c’est l’attraction de la sensible que vous percevez.`
      : `${note} ${up ? 'monte' : 'descend'} d’un demi-ton jusqu’à ${to}${into ? ` (dans ${into})` : ''} — voilà l’attraction qui appelle la détente.`,

  phraseEnd: (level, approach) =>
    level === 1
      ? 'C’est ici que la phrase vient se poser.'
      : approach === 'perfect'
        ? '**Cadence parfaite** — la dominante se résout sur la tonique : la conclusion la plus ferme de la tonalité.'
        : approach === 'plagal'
          ? '**Cadence plagale** — on rejoint la tonique par la sous-dominante. Plus douce : elle se pose au lieu de résoudre.'
          : approach === 'deceptive'
            ? '**Cadence rompue** — la dominante promettait la tonique et se pose sur le VI, l’accord mineur d’à côté.'
            : 'La phrase vient se poser ici.',

  chordTones: (roles) => roles.map((r) => `${r.note} (${r.interval})`).join(', '),

  chordScales: (level, scales, notes) =>
    level === 1
      ? notes.length
        ? `Les notes qui vont dessus sont ${notes.join(' ')} — ce sont celles qui s’allument sur le manche.`
        : ''
      : level === 2
        ? `Une **gamme d’accord** est la gamme qui convient à un accord dans son contexte. Ici : ${scales[0]}.`
        : `Gammes d’accord : ${scales.slice(0, 3).join(' · ')}.`,
}
