/**
 * The words for "another way to hear it" (phase 82, Block 7), in every
 * language the app speaks, at all three levels.
 *
 * Kept apart from the chord phrasebooks (`compose/*.phrases.ts`) so the
 * readings can ship behind their flag without touching the Phrases contract
 * every locale file implements. Same split as the rest of the teacher layer:
 * `readings.ts` decides what is true, this file says it.
 *
 * Wording rules (tested in readings-guardrails.test.ts): the voice is
 * Distonic's own. No names of people, no coined terms, nothing that frames a
 * hearing as a quarrel ("disputed", "some analysts", "it is often said"),
 * and no "neither is wrong" — the line offers a second hearing, it does not
 * referee one. Level 1 uses no theory words: tonics are notes, keys are "home".
 */
import { keyLabel, noteName } from './i18n/notes.ts'
import { LOCALES, type Locale } from './i18n/locale.ts'
import type { Reading } from './readings.ts'
import type { TonalCentre } from './types.ts'

interface Parts {
  /** Home tonic and rival tonic, as notes. */
  H: string
  R: string
  /** Home and rival keys, named whole. */
  homeKey: string
  rivalKey: string
  /** R2: the home's and the rival's version of the telling degree. */
  hn: string
  rn: string
  /** R2c: the II and V roots. */
  II: string
  V: string
  /** R3: opening and closing, as notes and as keys. */
  O: string
  C: string
  openKey: string
  closeKey: string
}

type Line = (p: Parts) => string
type Table = {
  r1: { fourth: [Line, Line, Line]; fifth: [Line, Line, Line] }
  r2: { between: [Line, Line, Line]; colours: [Line, Line, Line]; lean: [Line, Line, Line] }
  r3: { rival: [Line, Line, Line]; neutral: [Line, Line, Line] }
  /** "C natural", said when the other spelling shares the letter. */
  natural: (note: string) => string
}

const en: Table = {
  r1: {
    fourth: [
      (p) => `Another way to hear it: with ${p.R} as home, ${p.H} becomes the chord that leads back to it.`,
      (p) => `Another way to hear it: ${p.rivalKey}, with ${p.H} as its V — the same chords, heard from ${p.R}.`,
      (p) => `Also hearable as ${p.rivalKey}, ${p.H} = V.`,
    ],
    fifth: [
      (p) => `Another way to hear it: with ${p.R} as home, ${p.H} becomes the chord one step away from it.`,
      (p) => `Another way to hear it: ${p.rivalKey}, with ${p.H} as its IV — the same chords, heard from ${p.R}.`,
      (p) => `Also hearable as ${p.rivalKey}, ${p.H} = IV.`,
    ],
  },
  r2: {
    between: [
      (p) => `Both the ${p.hn} and the ${p.rn} turn up here, so the song sits between two shades of ${p.H}.`,
      (p) => `Both the ${p.hn} and the ${p.rn} are here, so this sits between ${p.homeKey} and ${p.rivalKey}.`,
      (p) => `${p.homeKey} / ${p.rivalKey}: ${p.hn} and ${p.rn} both in play.`,
    ],
    colours: [
      (p) => `Now and then the ${p.rn} gives ${p.H} a different shade.`,
      (p) => `Mostly ${p.homeKey}, and it uses colours from ${p.rivalKey} — the ${p.rn}.`,
      (p) => `Uses colours from ${p.rivalKey} (${p.rn}).`,
    ],
    lean: [
      (p) => `The ${p.II} chord keeps leading to ${p.V}, so the song can also be heard around ${p.H} with an ordinary major scale.`,
      (p) => `The ${p.II} keeps moving to ${p.V}, so this can also be heard in ${p.rivalKey}, with ${p.II} as V of V.`,
      (p) => `Also hearable as ${p.rivalKey}: ${p.II}→${p.V} as V/V.`,
    ],
  },
  r3: {
    rival: [
      (p) => `It opens around ${p.O} and ends around ${p.C}; either could be heard as home.`,
      (p) => `It opens in ${p.openKey} and ends in ${p.closeKey}; either could be heard as home.`,
      (p) => `Opens ${p.openKey}, ends ${p.closeKey} — both are home candidates.`,
    ],
    neutral: [
      (p) => `Ends around ${p.C} after opening around ${p.O}.`,
      (p) => `Ends in ${p.closeKey} after opening in ${p.openKey}.`,
      (p) => `${p.openKey} → ${p.closeKey}.`,
    ],
  },
  natural: (n) => `${n} natural`,
}

const fr: Table = {
  r1: {
    fourth: [
      (p) => `Autre façon de l’entendre : avec ${p.R} comme point de repos, ${p.H} devient l’accord qui y ramène.`,
      (p) => `Autre façon de l’entendre : ${p.rivalKey}, avec ${p.H} comme V — les mêmes accords, entendus depuis ${p.R}.`,
      (p) => `Aussi audible en ${p.rivalKey}, ${p.H} = V.`,
    ],
    fifth: [
      (p) => `Autre façon de l’entendre : avec ${p.R} comme point de repos, ${p.H} devient l’accord qui s’en écarte d’un pas.`,
      (p) => `Autre façon de l’entendre : ${p.rivalKey}, avec ${p.H} comme IV — les mêmes accords, entendus depuis ${p.R}.`,
      (p) => `Aussi audible en ${p.rivalKey}, ${p.H} = IV.`,
    ],
  },
  r2: {
    between: [
      (p) => `On entend à la fois le ${p.hn} et le ${p.rn} : le morceau se tient entre deux couleurs de ${p.H}.`,
      (p) => `Le ${p.hn} et le ${p.rn} sont tous deux présents : on se tient entre ${p.homeKey} et ${p.rivalKey}.`,
      (p) => `${p.homeKey} / ${p.rivalKey} : ${p.hn} et ${p.rn} tous deux présents.`,
    ],
    colours: [
      (p) => `De temps en temps, le ${p.rn} donne à ${p.H} une autre couleur.`,
      (p) => `Surtout ${p.homeKey}, avec des couleurs empruntées à ${p.rivalKey} — le ${p.rn}.`,
      (p) => `Couleurs empruntées à ${p.rivalKey} (${p.rn}).`,
    ],
    lean: [
      (p) => `L’accord de ${p.II} mène sans cesse à ${p.V} : on peut aussi entendre le morceau autour de ${p.H} avec une gamme majeure ordinaire.`,
      (p) => `${p.II} mène sans cesse à ${p.V} : on peut aussi l’entendre en ${p.rivalKey}, avec ${p.II} comme V de V.`,
      (p) => `Aussi audible en ${p.rivalKey} : ${p.II}→${p.V} = V/V.`,
    ],
  },
  r3: {
    rival: [
      (p) => `Le morceau commence autour de ${p.O} et finit autour de ${p.C} ; l’un comme l’autre peut s’entendre comme point de repos.`,
      (p) => `Il commence en ${p.openKey} et finit en ${p.closeKey} ; l’une comme l’autre peut s’entendre comme tonalité principale.`,
      (p) => `Début en ${p.openKey}, fin en ${p.closeKey} — deux centres possibles.`,
    ],
    neutral: [
      (p) => `Finit autour de ${p.C} après avoir commencé autour de ${p.O}.`,
      (p) => `Finit en ${p.closeKey} après avoir commencé en ${p.openKey}.`,
      (p) => `${p.openKey} → ${p.closeKey}.`,
    ],
  },
  natural: (n) => `${n} bécarre`,
}

const es: Table = {
  r1: {
    fourth: [
      (p) => `Otra forma de oírlo: con ${p.R} como reposo, ${p.H} pasa a ser el acorde que lleva de vuelta a él.`,
      (p) => `Otra forma de oírlo: ${p.rivalKey}, con ${p.H} como su V — los mismos acordes, oídos desde ${p.R}.`,
      (p) => `También se oye como ${p.rivalKey}, ${p.H} = V.`,
    ],
    fifth: [
      (p) => `Otra forma de oírlo: con ${p.R} como reposo, ${p.H} pasa a ser el acorde que se aleja un paso de él.`,
      (p) => `Otra forma de oírlo: ${p.rivalKey}, con ${p.H} como su IV — los mismos acordes, oídos desde ${p.R}.`,
      (p) => `También se oye como ${p.rivalKey}, ${p.H} = IV.`,
    ],
  },
  r2: {
    between: [
      (p) => `Suenan tanto el ${p.hn} como el ${p.rn}, así que la canción queda entre dos colores de ${p.H}.`,
      (p) => `Están tanto el ${p.hn} como el ${p.rn}, así que esto queda entre ${p.homeKey} y ${p.rivalKey}.`,
      (p) => `${p.homeKey} / ${p.rivalKey}: ${p.hn} y ${p.rn} presentes.`,
    ],
    colours: [
      (p) => `De vez en cuando el ${p.rn} le da a ${p.H} otro color.`,
      (p) => `Sobre todo ${p.homeKey}, con colores de ${p.rivalKey}: el ${p.rn}.`,
      (p) => `Colores de ${p.rivalKey} (${p.rn}).`,
    ],
    lean: [
      (p) => `El acorde de ${p.II} lleva una y otra vez a ${p.V}, así que la canción también puede oírse en torno a ${p.H} con una escala mayor corriente.`,
      (p) => `${p.II} lleva una y otra vez a ${p.V}, así que también puede oírse en ${p.rivalKey}, con ${p.II} como V de V.`,
      (p) => `También se oye como ${p.rivalKey}: ${p.II}→${p.V} = V/V.`,
    ],
  },
  r3: {
    rival: [
      (p) => `Empieza en torno a ${p.O} y termina en torno a ${p.C}; cualquiera de los dos puede oírse como reposo.`,
      (p) => `Empieza en ${p.openKey} y termina en ${p.closeKey}; cualquiera de las dos puede oírse como tonalidad principal.`,
      (p) => `Empieza en ${p.openKey}, termina en ${p.closeKey}: dos centros posibles.`,
    ],
    neutral: [
      (p) => `Termina en torno a ${p.C} después de empezar en torno a ${p.O}.`,
      (p) => `Termina en ${p.closeKey} después de empezar en ${p.openKey}.`,
      (p) => `${p.openKey} → ${p.closeKey}.`,
    ],
  },
  natural: (n) => `${n} natural`,
}

const pt: Table = {
  r1: {
    fourth: [
      (p) => `Outra forma de ouvir: com ${p.R} como repouso, ${p.H} vira o acorde que leva de volta a ele.`,
      (p) => `Outra forma de ouvir: ${p.rivalKey}, com ${p.H} como seu V — os mesmos acordes, ouvidos a partir de ${p.R}.`,
      (p) => `Também se ouve como ${p.rivalKey}, ${p.H} = V.`,
    ],
    fifth: [
      (p) => `Outra forma de ouvir: com ${p.R} como repouso, ${p.H} vira o acorde que se afasta um passo dele.`,
      (p) => `Outra forma de ouvir: ${p.rivalKey}, com ${p.H} como seu IV — os mesmos acordes, ouvidos a partir de ${p.R}.`,
      (p) => `Também se ouve como ${p.rivalKey}, ${p.H} = IV.`,
    ],
  },
  r2: {
    between: [
      (p) => `Aparecem tanto o ${p.hn} quanto o ${p.rn}, então a música fica entre duas cores de ${p.H}.`,
      (p) => `Estão aqui tanto o ${p.hn} quanto o ${p.rn}, então isto fica entre ${p.homeKey} e ${p.rivalKey}.`,
      (p) => `${p.homeKey} / ${p.rivalKey}: ${p.hn} e ${p.rn} presentes.`,
    ],
    colours: [
      (p) => `De vez em quando o ${p.rn} dá outra cor a ${p.H}.`,
      (p) => `Principalmente ${p.homeKey}, com cores de ${p.rivalKey}: o ${p.rn}.`,
      (p) => `Cores de ${p.rivalKey} (${p.rn}).`,
    ],
    lean: [
      (p) => `O acorde de ${p.II} leva sempre a ${p.V}, então a música também pode ser ouvida em torno de ${p.H} com uma escala maior comum.`,
      (p) => `${p.II} leva sempre a ${p.V}, então também pode ser ouvido em ${p.rivalKey}, com ${p.II} como V do V.`,
      (p) => `Também se ouve como ${p.rivalKey}: ${p.II}→${p.V} = V/V.`,
    ],
  },
  r3: {
    rival: [
      (p) => `Começa em torno de ${p.O} e termina em torno de ${p.C}; qualquer um dos dois pode ser ouvido como repouso.`,
      (p) => `Começa em ${p.openKey} e termina em ${p.closeKey}; qualquer uma das duas pode ser ouvida como tonalidade principal.`,
      (p) => `Começa em ${p.openKey}, termina em ${p.closeKey}: dois centros possíveis.`,
    ],
    neutral: [
      (p) => `Termina em torno de ${p.C} depois de começar em torno de ${p.O}.`,
      (p) => `Termina em ${p.closeKey} depois de começar em ${p.openKey}.`,
      (p) => `${p.openKey} → ${p.closeKey}.`,
    ],
  },
  natural: (n) => `${n} natural`,
}

const ja: Table = {
  r1: {
    fourth: [
      (p) => `別の聴き方：${p.R} を落ち着く場所として聴くと、${p.H} はそこへ戻るためのコードになります。`,
      (p) => `別の聴き方：${p.rivalKey}。${p.H} をその V とみなすと、同じコードが ${p.R} を中心に聞こえます。`,
      (p) => `${p.rivalKey} としても聴ける（${p.H} = V）。`,
    ],
    fifth: [
      (p) => `別の聴き方：${p.R} を落ち着く場所として聴くと、${p.H} はそこから一歩離れるコードになります。`,
      (p) => `別の聴き方：${p.rivalKey}。${p.H} をその IV とみなすと、同じコードが ${p.R} を中心に聞こえます。`,
      (p) => `${p.rivalKey} としても聴ける（${p.H} = IV）。`,
    ],
  },
  r2: {
    between: [
      (p) => `${p.hn} と ${p.rn} の両方が出てくるので、${p.H} を中心にした二つの色合いのあいだにあります。`,
      (p) => `${p.hn} と ${p.rn} の両方があるので、${p.homeKey} と ${p.rivalKey} のあいだにあります。`,
      (p) => `${p.homeKey} / ${p.rivalKey}：${p.hn} と ${p.rn} が共存。`,
    ],
    colours: [
      (p) => `ときどき ${p.rn} が ${p.H} に別の色合いを加えます。`,
      (p) => `基本は ${p.homeKey} で、${p.rivalKey} の色（${p.rn}）を借りています。`,
      (p) => `${p.rivalKey} の色を借用（${p.rn}）。`,
    ],
    lean: [
      (p) => `${p.II} のコードが何度も ${p.V} へ進むので、${p.H} を中心にふつうの長音階で聴くこともできます。`,
      (p) => `${p.II} が何度も ${p.V} へ進むので、${p.rivalKey} として聴くこともできます（${p.II} は V の V）。`,
      (p) => `${p.rivalKey} としても聴ける：${p.II}→${p.V} は V/V。`,
    ],
  },
  r3: {
    rival: [
      (p) => `${p.O} あたりで始まり、${p.C} あたりで終わります。どちらを落ち着く場所と聴くこともできます。`,
      (p) => `${p.openKey} で始まり ${p.closeKey} で終わります。どちらを主調と聴くこともできます。`,
      (p) => `開始 ${p.openKey}、終止 ${p.closeKey}：どちらも中心の候補。`,
    ],
    neutral: [
      (p) => `${p.O} あたりで始まり、${p.C} あたりで終わります。`,
      (p) => `${p.openKey} で始まり、${p.closeKey} で終わります。`,
      (p) => `${p.openKey} → ${p.closeKey}。`,
    ],
  },
  natural: (n) => `${n}（ナチュラル）`,
}

export const READING_WORDS: Record<Locale, Table> = { en, fr, es, pt, ja }

function asLocale(locale: string): Locale {
  const base = locale.toLowerCase().split('-')[0]
  return (LOCALES as readonly string[]).includes(base) ? (base as Locale) : 'en'
}

/**
 * The one line for a reading, in the reader's language, at a theory level.
 * Keys and notes go through the app's own naming (`i18n/notes`), so a French
 * reader sees "Sol ionien" and "Do♯", exactly as on the key pill.
 */
export function readingLine(reading: Reading, locale: string, level: 1 | 2 | 3): string {
  const loc = asLocale(locale)
  const t = READING_WORDS[loc]
  const lvl = (Math.min(3, Math.max(1, level)) - 1) as 0 | 1 | 2
  const note = (n: string) => noteName(n, loc)
  const key = (c: TonalCentre) => keyLabel(c.tonic, c.mode, loc)

  let hn = ''
  let rn = ''
  let II = ''
  let V = ''
  if (reading.rule === 'r2') {
    hn = note(reading.notes.home)
    rn = note(reading.notes.rival)
    // "the C♯ and the C natural": name the natural when the letter is shared.
    const letter = (n: string) => n.charAt(0)
    if (letter(reading.notes.home) === letter(reading.notes.rival)) {
      if (reading.notes.home.length === 1) hn = t.natural(hn)
      if (reading.notes.rival.length === 1) rn = t.natural(rn)
    }
    if (reading.motion) {
      II = note(reading.motion.from)
      V = note(reading.motion.to)
    }
  }
  const opening = reading.rule === 'r3' ? reading.opening : reading.home
  const closing = reading.rule === 'r3' ? reading.closing : reading.rival
  const parts: Parts = {
    H: note(reading.home.tonic),
    R: note(reading.rival.tonic),
    homeKey: key(reading.home),
    rivalKey: key(reading.rival),
    hn,
    rn,
    II,
    V,
    O: note(opening.tonic),
    C: note(closing.tonic),
    openKey: key(opening),
    closeKey: key(closing),
  }
  switch (reading.rule) {
    case 'r1':
      return t.r1[reading.variant][lvl](parts)
    case 'r2':
      return t.r2[reading.variant][lvl](parts)
    case 'r3':
      return t.r3[reading.variant][lvl](parts)
  }
}
