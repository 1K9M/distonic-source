/**
 * The overview block's words (gallery polish, block 1). Fixed frames here;
 * key names, chord names and the concept titles come from the app's
 * existing localised tables. French is written as French, not a frame
 * translation — the owner reviews it.
 */

import type { Locale } from './locale'

export interface OverviewWords {
  heading: string
  /** "{key} — {reason}." */
  keyLine: (key: string, reason: string) => string
  colour: (symbol: string, numeral: string) => string
  cadence: (tonic: string) => string
  tonic: (tonic: string) => string
  fits: string
  /** What follows the defining move's linked title: its hook, and where it happens. */
  moveTail: (hook: string, symbol: string, section: string) => string
  moment: (symbol: string, reason: string) => string
  outside: string
  practise: string
  /** One practise pointer: loop these chords in this section. */
  loop: (chords: string, section: string) => string
  /** When the section has no name of its own. */
  theSong: string
  listen: string
}

const EN: OverviewWords = {
  heading: 'Overview',
  keyLine: (key, reason) => `${key} — ${reason}.`,
  colour: (s, n) => `the ${s} (${n}) is the chord that gives it that sound`,
  cadence: (t) => `its sections come to rest on ${t}`,
  tonic: (t) => `${t} is the chord it keeps coming back to`,
  fits: 'every chord fits its scale',
  moveTail: (hook, s, section) => `: ${hook.replace(/\.$/, '')} — at the ${s}${section ? `, in the ${section}` : ''}.`,
  moment: (s, r) => `Worth a second look: the ${s} (${r}).`,
  outside: 'Outside the key:',
  practise: 'Practise next:',
  loop: (c, section) => `loop ${c}${section ? ` in the ${section}` : ''}`,
  theSong: 'song',
  listen: 'Hear it',
}

const FR: OverviewWords = {
  heading: 'Vue d’ensemble',
  keyLine: (key, reason) => `${key} — ${reason}.`,
  colour: (s, n) => `c’est le ${s} (${n}) qui lui donne cette couleur`,
  cadence: (t) => `ses sections se posent sur ${t}`,
  tonic: (t) => `${t} est l’accord auquel il revient sans cesse`,
  fits: 'tous les accords tiennent dans sa gamme',
  moveTail: (hook, s, section) => ` : ${hook.replace(/\.$/, '')} — sur le ${s}${section ? `, dans ${frSection(section)}` : ''}.`,
  moment: (s, r) => `À regarder de plus près : le ${s} (${r}).`,
  outside: 'Hors de la tonalité :',
  practise: 'À travailler :',
  loop: (c, section) => `enchaîner ${c} en boucle${section ? `, comme dans ${frSection(section)}` : ''}`,
  theSong: 'morceau',
  listen: 'Écouter',
}

/** "le refrain", "le couplet", or the heading as written, with its article. */
function frSection(section: string): string {
  const s = section.toLowerCase()
  const known: Record<string, string> = { chorus: 'le refrain', verse: 'le couplet', bridge: 'le pont', intro: 'l’intro', outro: 'l’outro', solo: 'le solo', 'pre-chorus': 'le pré-refrain', interlude: 'l’interlude' }
  const [word, num] = s.split(/\s+(?=\d)/)
  return known[word] ? `${known[word]}${num ? ` ${num}` : ''}` : `« ${section} »`
}

const ES: OverviewWords = {
  heading: 'Resumen',
  keyLine: (key, reason) => `${key}: ${reason}.`,
  colour: (s, n) => `el ${s} (${n}) es el acorde que le da ese color`,
  cadence: (t) => `sus secciones terminan en ${t}`,
  tonic: (t) => `${t} es el acorde al que siempre vuelve`,
  fits: 'todos los acordes caben en su escala',
  moveTail: (hook, s, section) => `: ${hook.replace(/\.$/, '')}, en el ${s}${section ? ` (${section})` : ''}.`,
  moment: (s, r) => `Merece una segunda mirada: el ${s} (${r}).`,
  outside: 'Fuera de la tonalidad:',
  practise: 'Para practicar:',
  loop: (c, section) => `repetir ${c} en bucle${section ? ` (${section})` : ''}`,
  theSong: 'canción',
  listen: 'Escuchar',
}

const PT: OverviewWords = {
  heading: 'Visão geral',
  keyLine: (key, reason) => `${key}: ${reason}.`,
  colour: (s, n) => `o ${s} (${n}) é o acorde que dá essa cor`,
  cadence: (t) => `as seções terminam em ${t}`,
  tonic: (t) => `${t} é o acorde ao qual ela sempre volta`,
  fits: 'todos os acordes cabem na escala',
  moveTail: (hook, s, section) => `: ${hook.replace(/\.$/, '')}, no ${s}${section ? ` (${section})` : ''}.`,
  moment: (s, r) => `Vale uma segunda olhada: o ${s} (${r}).`,
  outside: 'Fora do tom:',
  practise: 'Para praticar:',
  loop: (c, section) => `tocar ${c} em loop${section ? ` (${section})` : ''}`,
  theSong: 'música',
  listen: 'Ouvir',
}

const JA: OverviewWords = {
  heading: '概要',
  keyLine: (key, reason) => `${key}。${reason}。`,
  colour: (s, n) => `${s}（${n}）がこの響きを決めるコードです`,
  cadence: (t) => `各セクションは ${t} で落ち着きます`,
  tonic: (t) => `${t} が何度も戻ってくるコードです`,
  fits: 'すべてのコードがこのスケールに収まります',
  moveTail: (hook, s, section) => `：${hook.replace(/[。.]$/, '')}（${s}${section ? `、${section}` : ''}）。`,
  moment: (s, r) => `注目：${s}（${r}）。`,
  outside: 'キーの外：',
  practise: '次の練習：',
  loop: (c, section) => `${c} をループ${section ? `（${section}）` : ''}`,
  theSong: '曲',
  listen: '聴く',
}

const ALL: Record<Locale, OverviewWords> = { en: EN, fr: FR, es: ES, pt: PT, ja: JA }
export function overviewWords(locale: Locale): OverviewWords {
  return ALL[locale] ?? EN
}
