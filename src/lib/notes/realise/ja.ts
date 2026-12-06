/**
 * Japanese realiser (phase 92). Note names stay letters, as the app writes
 * them in Japanese; sections use the pop terms (Aメロ, Bメロ, サビ); a gloss
 * sits in brackets after its numeral. Written by a model; no Japanese reader
 * has checked it yet.
 */
import { keyLabel } from '../../i18n/notes.ts'
import { pc, pretty, signed } from '../../theory/pitch.ts'
import type { TheoryValue } from '../types.ts'
import type { KeyLineFacts, PathValue, Words } from '../words.ts'
import { makeGlosser } from './gloss.ts'

const NATURAL = ['C', null, 'D', null, 'E', 'F', null, 'G', null, 'A', null, 'B']
const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
const SECTION_RE = /^(intro|verse|pre-?chorus|chorus|bridge|outro|solo|interlude|refrain|hook|coda|tag|ending|breakdown|riff|instrumental|middle eight|post-?chorus)(\s+\d+)?$/i
const SECTIONS: Record<string, string> = {
  intro: 'イントロ', verse: 'Aメロ', 'pre-chorus': 'Bメロ', chorus: 'サビ', bridge: 'ブリッジ', outro: 'アウトロ', solo: 'ソロ', interlude: '間奏',
  refrain: 'サビ', hook: 'フック', coda: 'コーダ', tag: 'タグ', ending: 'エンディング', breakdown: 'ブレイク', riff: 'リフ', instrumental: 'インスト',
  'middle eight': 'ブリッジ', 'post-chorus': 'ポストサビ',
}
const MODES: Record<string, string> = { ionian: 'メジャー', aeolian: 'マイナー' }

function oddCommon(n: string): string | null {
  const m = /^([A-G])(##|bb|#|b)?$/.exec(n.replace(/♯/g, '#').replace(/♭/g, 'b'))
  if (!m) return null
  const [, letter, acc = ''] = m
  if (!(acc.length === 2 || (acc === 'b' && (letter === 'F' || letter === 'C')) || (acc === '#' && (letter === 'E' || letter === 'B')))) return null
  const p = pc(n)
  return p === null ? null : (NATURAL[p] ?? SHARP[p])
}
const named = (n: string, chord?: string) => {
  const common = oddCommon(n)
  return common ? `${common}（${chord ? `${chord}では` : ''}${pretty(n)}と表記）` : pretty(n)
}
const list = (items: string[]) => items.join('、')
const spelledList = (ns: string[], sep: string) => {
  const odd = ns.filter((n) => oddCommon(n))
  return `${ns.map((n) => pretty(n)).join(sep)}${odd.length ? `、${odd.map((n) => `${pretty(n)}は${oddCommon(n)}`).join('、')}` : ''}`
}
const key = (tonic: string, mode: string) => `${pretty(tonic)}${MODES[mode] ?? keyLabel(tonic, mode, 'ja').split(' ').slice(1).join(' ')}`
const section = (name: string) => {
  const n = name.trim()
  if (!n || /^song$/i.test(n)) return '曲'
  const m = SECTION_RE.exec(n)
  if (!m) return `「${n}」の部分`
  const base = m[1].toLowerCase().replace(/^pre-?chorus$/, 'pre-chorus').replace(/^post-?chorus$/, 'post-chorus')
  return `${SECTIONS[base] ?? SECTIONS.verse}${m[2] ? m[2].trim() : ''}`
}

function glossOf(numeral: string, target: string | null): string | null {
  const sec = /^(V7?|subV7?)\/(.+)$/.exec(numeral)
  if (sec) return target ? (sec[1].startsWith('sub') ? `${target}を準備するコードの代理` : `${target}を準備するコード`) : null
  const m = /^([b#]?)(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(maj7|maj9|ø7|°7|°|\+|7|9|6|13)?(?:\/.*)?$/.exec(numeral)
  if (!m) return null
  const [, acc, roman, suffix = ''] = m
  const deg = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'].indexOf(roman.toUpperCase()) + 1
  if (deg === 1 && !acc && !suffix) return 'トニックのコード'
  const minor = roman === roman.toLowerCase()
  const q = suffix === '°' || suffix === '°7' ? 'ディミニッシュ' : suffix === 'ø7' ? 'ハーフディミニッシュ' : suffix === '+' ? 'オーグメント' : suffix === 'maj7' || suffix === 'maj9' ? 'メジャーセブンス' : suffix === '7' || suffix === '9' || suffix === '13' ? (minor ? 'マイナーセブンス' : 'セブンス') : minor ? 'マイナー' : 'メジャー'
  const where = acc === 'b' ? `半音下げた第${deg}音` : acc === '#' ? `半音上げた第${deg}音` : `キーの第${deg}音`
  return `${where}の上にできる${q}コード`
}
const glosser = makeGlosser({
  sep: '、|と|から',
  runs: {
    'ii、V、I': 'トニックへ向かう2つのコードの助走',
    'I、IV、V': 'キーの第1・第4・第5音の上のコード',
    'IVからI': '第4音のコードからトニックへ戻る動き',
    'ivからI': '第4音のマイナーコードからトニックへ戻る動き',
    'ivからi': '第4音のコードからトニックへ戻る動き',
    'IVからi': '第4音のメジャーコードからトニックへ戻る動き',
  },
  members: { 'I、IV、V': ['I', 'IV', 'V'], 'IVからI': ['IV', 'I'], 'ivからI': ['iv', 'I'], 'ivからi': ['iv', 'i'], 'IVからi': ['IV', 'i'] },
  after: /^（/,
  glossOf,
  // Inside brackets already, a gloss follows a colon rather than nesting a second pair.
  wrap: (g, _shut, rest) => (rest.startsWith('）') ? `：${g}` : `（${g}）`),
  wrapRun: (g, _closes, rest) => (rest.startsWith('）') ? `：${g}` : `（${g}）`),
})

function path(v: PathValue, inserted: TheoryValue[]): string {
  const parts: string[] = []
  v.steps.forEach((s, i) => {
    const n = named(s.note)
    inserted.push({ kind: 'note', value: { note: s.note, chord: s.chord }, text: n })
    if (i === 0) {
      parts.push(`${s.chord}の${n}から`)
      return
    }
    const up = signed(v.steps[i - 1].note, s.note) > 0
    const last = i === v.steps.length - 1
    parts.push(last && v.closed ? `${up ? '上がって' : '下がって'}${s.chord}が戻るときの${n}` : `${up ? '上がって' : '下がって'}${s.chord}の${n}`)
  })
  return parts.join('、').replace('から、', 'から')
}

export const ja: Words = {
  lang: 'ja',
  gap: '',
  note: (n, chord) => named(n, chord),
  notes: (ns) => list(ns.map((n) => named(n))),
  interval: (s) => {
    const n = Math.abs(s)
    return n === 1 ? '半音' : n === 2 ? '全音' : n === 6 ? '三全音' : `半音${n}つ分`
  },
  direction: (s) => (s > 0 ? '上' : s < 0 ? '下' : ''),
  count: (n) => String(n),
  ordinal: (n) => `${n}回目の`,
  numeral: (n) => n.replace(/(^|\/)b/g, '$1♭').replace(/(^|\/)#/g, '$1♯'),
  chord: (s) => s,
  chords: (ss) => list(ss),
  section,
  key,
  scale: (name) => {
    const [tonic, ...rest] = name.split(/\s+/)
    return key(tonic, rest.join(' ').toLowerCase())
  },
  position: (_p, s) => s,
  steps: (n) => String(n),
  tones: (ns) => spelledList(ns, '-'),
  scaleNotes: (ns) => spelledList(ns, ' '),
  gloss: (numeral, target) => glossOf(numeral, target ?? null),
  outsideDetail: (items) => `${items.map((x) => `${x.chord}（${spelledList(x.notes, '-')}）が${list(x.outside.map((n) => named(n)))}を`).join('、')}持ち込みます（どれもこのキーにない音）`,
  riseFall: (ups, downs, semis) => (semis ? `半音${ups}つ上がって${downs}つ下がる` : `${ups}段上がって${downs}段下がる`),
  cadence: (k) => k,
  list,
  side: (semitones) => (semitones > 0 ? '下' : '上'),
  theKey: 'このキー',
  sectionAt: (phrase, occurrence, occurrences) => (occurrences > 1 ? `${occurrence}回目の${phrase}` : phrase),
  path,
  agree: (text) => text.replace(/。。/g, '。').replace(/、、/g, '、'),
  capital: (t) => t,
  lowerFirst: (t) => t,
  glossNumerals: glosser.glossNumerals,
  keyLine: (k: KeyLineFacts) => {
    const r = k.reason
    const reason = r.kind === 'colour' ? `${r.symbol}（${ja.numeral(r.numeral)}）がこのモードの色を決めるコードです` : r.kind === 'cadence' ? `ほとんどのセクションが${r.tonic}で落ち着きます` : r.kind === 'tonic' ? `${r.tonic}が何度も戻ってくるコードです` : 'これ以上にコードに合うキーはありません'
    const ru = k.runnerUp
    const dissent = !ru ? '' : k.samePitches ? `${pretty(ru.tonic)}から見れば、同じ音でできた${key(ru.tonic, ru.mode)}とも読めます。` : `${key(ru.tonic, ru.mode)}も僅差の候補です。`
    return `この曲は${key(k.tonic, k.mode)}です。${reason}。${dissent}`
  },
  convention: 'ここでの流れはコードの構成音をたどったものです。譜面にはコードの押さえ方は書かれていません。',
  drawer: (written, text) => `${section(written)}では、${text}`,
  pathLead: (written, text) => `${section(written)}では、${text}`,
  songLine: ({ chords, numerals, times, roles }) => {
    const main = `この曲は同じ進行に何度も戻ってきます：${chords.join('–')}（${numerals.join('–')}）、全部で${times}回。`
    return roles.length ? `${main}${roles.map((r) => `${r.chord}は${r.role}です`).join('。')}。` : main
  },
  role: (fn, deg) => (fn === 'tonic' ? (deg === 1 ? '帰る場所、キーが落ち着くところ' : '帰る場所の代わりになる、そこで休めるほど近いコード') : fn === 'subdominant' ? '家から一歩離れ、フレーズを広げるコード' : fn === 'dominant' ? '家へ引き戻すコード' : null),
}
