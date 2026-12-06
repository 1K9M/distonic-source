/**
 * 日本語。
 *
 * Japanese popular-music theory borrows most of its function vocabulary
 * wholesale — トニック, ドミナント, サブドミナント, セカンダリードミナント — so those stay
 * in katakana rather than being rendered as 主和音/属和音, which belong to a more
 * classical register than a chord sheet asks for. Note names stay as letters,
 * which is what Japanese chord charts use.
 *
 * Sentences are shorter here than in the European books, and deliberately: the
 * English original leans on long subordinate clauses that read as heavy in
 * Japanese. Same content, broken into shorter statements.
 *
 * No spatial metaphor for the tonic (D307): Japanese theory writing works on
 * 安定 / 緊張 / 解決. Level 1 says 中心, levels 2–3 say トニック. English
 * "parallel" (same tonic) is 同主調; "relative" (same notes) is 平行調 — the
 * words cross over between the two languages, so check before editing. The
 * technique is モーダルインターチェンジ, the chord it produces 借用和音. The
 * English images ("better weather", "the numeral is the bass's opinion",
 * "hinge") are replaced by what a Japanese teacher would say, not translated.
 *
 * `spokenTarget` is English words ("two minor") and is deliberately unused.
 */

import type { Phrases, SubstitutionArgs, SuspensionArgs, VoiceLeadingArgs } from './phrases'

const MODES: Record<string, string> = {
  ionian: 'アイオニアン', dorian: 'ドリアン', phrygian: 'フリジアン', lydian: 'リディアン',
  mixolydian: 'ミクソリディアン', aeolian: 'エオリアン', locrian: 'ロクリアン',
}
const JOBS: Record<string, [string, string]> = {
  tonic: ['ここが安定の中心です。ほかの和音の緊張も、ここへ戻ってくる解決も、すべてこの和音を基準に聞こえます。', 'キーの基準となる和音'],
  subdominant: ['トニックから離れて、少し動きが出ます。ただしドミナントほどの強い緊張はありません。展開の始まりを感じさせる和音です。', 'トニックから離れる動き。ドミナントより緊張は弱い'],
  dominant: ['トニックへ強く傾き、そこへ解決しようとします。キーの中で最も強い引力です。', 'キーが持つ、トニックへの最も強い引力'],
  tonicStandIn: ['引っぱるより落ち着く和音です。トニックの和音と2音を共有するので、トニックそのものではなくても代わりを務められます。', 'トニックの代理。トニックの和音と2音を共有する'],
  dominantSoft: ['トニックへ戻ろうとしますが、その力は穏やかです。導音（トニックの半音下の音）がないため、長三和音の V ほど強くは引きません。', 'トニックへの穏やかな引力。導音を持つ V より弱い'],
  modal: ['このモードならではの色を生んでいる和音です。', 'このモード特有の色を決める和音'],
  chromatic: ['キーに含まれない音を使います。だから周囲からはっきり浮き上がります。', 'キーの外の音を含み、特別な役割のために置かれた和音'],
}
/** Mode names arrive lower-case from some callers and capitalised ("Aeolian") from others. */
const mode = (m: string) => MODES[m.toLowerCase()] ?? m
const dir = (d: string) => (d === 'brighter' ? '明るい' : '暗い')
const dirAdv = (d: string) => (d === 'brighter' ? '明るく' : '暗く')
const list = (xs: string[]) => xs.join('・')
const semis = (n: number) => (n === 1 ? '半音' : n === 2 ? '全音' : `半音 ${n} 個分`)

export const ja: Phrases = {
  borrowEffect: (direction, moved, m) =>
    direction === 'darker'
      ? `いま聞こえている変化は、${moved} が下がったことによるものです。ルートと5度はそのままなので和音の土台は変わりませんが、${mode(m)} から借りた、陰りのある響きになります。明るい曲に一瞬だけ切なさを差し込む定番の手法で、だからこそ多くの曲で使われています。`
      : `${moved} を上げると、和音はキー本来の色から一歩抜け出します。ルートも5度もそのままで、3度だけが明るくなるので、同じ和音にぱっと光が差したように響きます。曲を陰らせるのではなく、開放的にする使い方です。`,

  headlineDegree: (name, numeral) => `${name} — ${numeral}`,
  headlineRelationship: (numeral, rel) => `${numeral} — ${rel}`,

  ambiguousParallel: (level, a, b) =>
    level === 1
      ? 'この区間は、同じ中心を持つ明るい響きと暗い響きのあいだを揺れ動いています。どちらかに決まらない揺らぎそのものが、ここの味わいです。'
      : level === 2
        ? `転調ではなく **モーダルインターチェンジ** です。${a} と ${b} はトニックが同じ同主調の関係なので、キーが移ったのではなく、同主調の色を借りています。`
        : `同主調：${a} / ${b}。転調ではなく借用。`,
  ambiguousRelative: (level, a, b, ta, tb) =>
    level === 1
      ? `この区間は ${ta} とも ${tb} とも聞けます。使っている音はまったく同じで、どの和音が中心に聞こえるかだけで決まります。`
      : level === 2
        ? `${a} と ${b} は **平行調** の関係です。使う音は同じで、トニックだけが違います。音だけでは区別できず、どちらの和音に重心が置かれるかで決まります。`
        : `平行調：${a} / ${b}。構成音は同じ、トニックが別。`,
  ambiguousOther: (level, a, b, ta, tb, shared) =>
    level === 1
      ? `この区間は ${ta} と ${tb} のどちらのキーとしても聞けます。判定をぼかしているのではなく、音楽そのものが両方に取れるように書かれています。`
      : level === 2
        ? `ここは ${a} とも ${b} とも解釈できます。どちらが正しいということはなく、${shared.length} 個の和音が両方のキーに共通しています。`
        : `${a} / ${b} — 共通 ${shared.join(' ')}`,

  distance: semis,

  briefHomeOnly: (centre, sure, alt) =>
    sure || !alt ? `全体を通して ${centre} です。` : `${centre} です（${alt} と読むこともできます）。`,
  briefModulates: (centre, dests) =>
    `${centre} が中心ですが、ずっとそこに留まるわけではありません。${dests.map((d) => `${d.section} では ${d.key}`).join('、')} へ転調します。`,
  briefStructure: (order, distinct, alternating, kinds) => {
    const shape = alternating
      ? `${distinct[0]} と ${distinct[1]} の交替`
      : order.length === 1
        ? `${order[0]} のみ`
        : distinct.join('、')
    return `${shape}。使われている和音は ${kinds} 種類です。`
  },
  improviseHint: (key, tonic, kind, careful, colour) =>
    kind === null
      ? `${key} でアドリブするなら、光っている音はすべて使えます。この曲を形づくっている7音です。`
      : `${key} でアドリブするなら、光っている音はすべて使えます。この曲を形づくっている7音です。${tonic} ${kind === 'minor' ? 'マイナー' : 'メジャー'}ペンタトニックは、そこから ${careful.join('と')} を抜いたものです。この2音は間違った音ではなく、いちばん強く次の音へ進みたがる音なので、なんとなくではなく狙って使うと効果的です。${
          colour
            ? `また ${colour} は、ただの${kind === 'minor' ? 'マイナー' : 'メジャー'}ではなく ${key} らしさを生んでいる音です。ペンタトニックに頼れば安全ですが、その色は失われます。`
            : ''
        }`,
  momentReason: (r) => {
    switch (r.kind) {
      case 'direct-key-change': return `${r.to} へいきなり転調`
      case 'pivot': return `ピボットコード：${r.from} が ${r.to} に読み替わる`
      case 'secondary-dominant': return `${r.target} のセカンダリードミナント`
      case 'tritone-sub': return `${r.target} へ向かうドミナントの裏コード`
      case 'modal-interchange':
        return `${r.numeral} — ${r.mode ? `${r.tonic} ${mode(r.mode)}` : '同主調'}からの借用`
      case 'chromatic-mediant': return `${r.numeral} のクロマチックメディアント`
      case 'ambiguous': return '二つのキーのどちらとも取れる'
      case 'outside-key': return `${r.numeral} — キーの外`
      case 'uncommon': return `${r.numeral} — ここでは珍しい`
    }
  },
  briefMoments: (top) =>
    `特に注目したいのは ${top.map((m) => `${m.symbol}（${m.reason}）`).join('、')} です。`,
  briefPlain: (device, key) =>
    device
      ? `${key} らしい響きをつくっているのは ${device.symbol} です — ${device.mode === 'ionian' ? '中心の和音へ強く引き戻すドミナント' : `このモードを特徴づける ${device.numeral}`}。${device.symbol} をクリックして、${device.mode === 'ionian' ? '中心の和音へ解決する感じ' : '中心の和音と比べたときの響きの違い'}を聴いてみてください。`
      : `どの和音も ${key} の中にあります。まず中心の和音をクリックし、続けて隣の和音を鳴らして、それぞれがどれくらい中心から離れて緊張するかを聴いてみてください。`,
  briefOutside: (notes) => `${notes.join('・')} はキーの外の音です。`,
  briefNoThirds: (count, total) =>
    `${count >= total ? 'どの和音にも3度がありません' : `${count} 個の和音に3度がありません`}。長調か短調かを決めているのは和声ではなくメロディです。`,

  headlinePlain: (fn, isRoot) => {
    if (fn === 'tonic' && isRoot) return '安定の中心'
    switch (fn) {
      case 'tonic': return '落ち着いていて、中心に近い'
      case 'dominant': return '緊張 — 中心へ戻りたがっている'
      case 'subdominant': return '中心から少し離れる'
      case 'modal': return 'キーの外からの借用'
      default: return 'キーの外の和音'
    }
  },
  relationshipTitle: (rel) => {
    switch (rel) {
      case 'secondary-dominant': return 'セカンダリードミナント'
      case 'modal-interchange': return '借用和音'
      case 'tritone-sub': return '裏コード'
      case 'chromatic-mediant': return 'クロマチックメディアント'
      default: return 'キー外の和音'
    }
  },
  degreeName: (d) =>
    ['', 'トニック', 'スーパートニック', 'メディアント', 'サブドミナント', 'ドミナント', 'サブメディアント', 'リーディングトーン'][d] ?? '',

  sectionModulates: (level, name, from, to, iv) =>
    level === 1
      ? `このセクションで中心が変わります。${from} から ${to} へ移り、ここからは ${to} が新しい安定の中心になります。`
      : level === 2
        ? `${name} で ${to} へ **転調** します。キーそのものが変わり、${from} から見て ${iv} の移動です。ここからの度数は新しいトニックを基準に数えます。`
        : `${to} へ転調（${from} から ${iv}）。`,

  brightnessScale:
    'モードを明るい順に並べると、リディアン、アイオニアン、ミクソリディアン、ドリアン、エオリアン、フリジアン、ロクリアン。ひとつ暗くなるごとに、音がひとつ半音下がります。',

  pivotDirect: (level, to) =>
    level === 1
      ? 'ここでキーが変わります。橋渡しになる共通の和音はなく、いきなり新しいキーに入ります。'
      : `${to} への直接転調。前のキーと共通する和音はありません。`,

  pivotShared: (level, fromNumeral, from, toNumeral, to) =>
    level === 1
      ? 'この和音が転調の橋渡しです。前のキーにも新しいキーにも共通する和音なので、転調が唐突に聞こえず、自然につながります。'
      : `**ピボットコード**：${from} では ${fromNumeral}、${to} では ${toNumeral}。`,

  jobPlain: (fn) => JOBS[fn]?.[0] ?? '',
  jobNamed: (fn) => JOBS[fn]?.[1] ?? '',

  roleWithDegree: (degree, centre, fn, named) =>
    `${centre} の第${degree}音をルートとする和音で、**${fn}** の役割を担っています（${named}）。`,

  roleWithoutDegree: (fn, named) => `ここでは **${fn}** の役割を担っています（${named}）。`,

  quality: (name, notes) => `コード自体は ${name} です：${notes.join(' – ')}。`,

  noThird: (level) =>
    level === 1
      ? '3度がないため、それだけでは明るくも暗くもありません。決めるのは周りの音楽です。'
      : level === 2
        ? '3度がないため、コード自体は長短を示していません。上の度数表記はキーから決めたもので、鳴っている音から出たものではありません。'
        : '3度なし — 度数表記はコードではなくキーに基づく。',

  suspension: (level, a: SuspensionArgs) => {
    const held = `${a.heldNote}（${a.heldRole}）`
    return level === 1
      ? '長調か短調かを決める音が、隣の音に置き換えられています。明暗がはっきりしないので、響きがふわりと宙に浮きます。それがこの和音の狙いです。'
      : level === 2
        ? `**サスペンション**：3度の位置に ${held} が置かれています。3度がないので、長短どちらでもありません。`
        : `${a.kind}：${a.thirdNote}（${a.thirdQuality}3度）の代わりに ${held}。3度なし、長短の主張なし。`
  },

  suspensionResolves: (level, note) =>
    level === 1
      ? 'ただ、この浮遊感は次のコードで解消されます。置き換えられていた音が戻ってくるので、落ち着くのが少し遅れただけです。'
      : `解決します。次のコードで ${note} が鳴るので、これは響きの色づけではなく、3度の到着を遅らせた掛留です。`,

  suspensionMovesOn: (level, note) =>
    level === 1
      ? '最後まで解決しません。宙に浮いたまま次へ進みます。ここでは解決を待つ緊張ではなく、響きの色として使われています。'
      : level === 2
        ? `解決しません。${note} に下りないまま先へ進むので、ここでの4度は解決すべき緊張ではなく、響きの色です。`
        : `未解決 — ${note} へ下りずに進行。緊張ではなく色。`,

  substitution: (level, a: SubstitutionArgs) =>
    level === 1
      ? `このキーのままなら、ここには ${a.expected} が来るはずです。これはその和音の1音だけを変えたもので、${a.removedNote} が ${a.addedNote} に替わっています。聞こえる違いは、すべてこの1音から生まれています。`
      : level === 2
        ? `${a.centre} のダイアトニックコードなら、このルートの上には ${a.expected}（${a.expectedNumeral}）が来ます。これはルートと5度を保ったまま、${a.removedRole}の ${a.removedNote} を ${a.addedNote} に替えたものです。`
        : `ダイアトニックな ${a.expected} に対して：${a.removedRole} → ${a.addedRole}。`,

  substitutionAllInKey: (level, a: SubstitutionArgs) =>
    level === 1
      ? 'しかも、替わった音もキーの中の音です。キーの外から持ち込んだ和音ではなく、キーの中の別の和音なので、浮くことなく自然に収まっています。'
      : level === 2
        ? `さらに ${a.added.map((x) => `${x.note} は ${a.centre} の ${x.degree}`).join('、')}。すべての音が **ダイアトニック** のままなので、借用せずに置き換わっています。`
        : `${a.added.map((x) => `${x.note}=${x.degree}`).join('、')} — すべてダイアトニック、借用なしの置換。`,

  modalInterchange: (level, tonic, m, n, direction, centre) =>
    level === 1
      ? `これはこのキー本来の和音ではありません。中心の音が同じで、より${dir(direction)}響きを持つキーから借りてきた和音です。中心はそのままに、色合いだけが${dirAdv(direction)}なっています。`
      : level === 2
        ? `**モーダルインターチェンジ**：${tonic} ${mode(m)} からの借用です。${centre} より ${n} 段階${dir(direction)}モードです。`
        : `${tonic} ${mode(m)} — ${n} 段階${dir(direction)}。`,

  diatonicTo: (scales) => `${scales.join('、')} のダイアトニック。`,

  // Reviewed 2026-10-01 (phase 88) by a model reading as a native-speaking musician; not yet by a person.
  dominantColour: (level, a) =>
    `${level > 1 ? '**ドミナントの色合い**。' : ''}${a.symbol} は ${a.target} へ導く形ですが、${a.next ? `${a.next} へ進みます` : '曲はここで終わります'}。着地のない引力です。`,

  nativeRock: (_level, numeral) => `${numeral} は長調で **ロック定番の和音** です。同主短調からの **借用** とも説明されます。`,

  secondaryDominant: (level, target) =>
    level === 1
      ? '一瞬だけ、別の和音を中心のように扱い、そちらへ引っぱります。'
      : level === 2
        ? `**セカンダリードミナント** です。キーのドミナントではなく、${target} に対するドミナントです。ドミナントの引力を借りて、1小節ほど ${target} へ向かわせています。`
        : `${target} をトニック化。トライトーン離れた裏コード（subV/${target}）で代理可。b9/#9 はオルタードで。`,

  tritoneSub: (level) =>
    level === 1
      ? '本来ここに来る和音と同じ働きをします。引力を生む2音を共有したまま、ベース音だけが別になっています。'
      : '**裏コード** — 置き換えるドミナントとトライトーンを共有し、動くのはルートだけです。',

  chromaticMediant: () =>
    '**クロマチックメディアント**：ルートがトニックから3度離れた和音で、トニックの和音と共通する音はほぼ1つだけ。キーから導かれるどのスケールにも属しません。そのため借用和音というより、まったく別の方向から光が当たったように響きます。',

  insideTonic: (level, symbol) =>
    level === 1
      ? 'この和音の音はすべて、中心の和音にも含まれています。ベースは動きましたが、ハーモニーは中心にとどまったままです。先へ進むというより、落ち着いて休んでいるように聞こえるのは、主にこのためです。'
      : level === 2
        ? `構成音はすべて ${symbol} の中に収まります。トニックの延長です。動いたのはベースだけで、ハーモニーは動いていません。`
        : `⊂ ${symbol} — ベースが動いただけのトニック機能。度数表記はベース音を基準にしたもの。`,

  voiceLeadingNoMoves: (level, from) =>
    level === 1
      ? `構成音はすべて直前の ${from} にすでにありました。和音はほとんど変わっていません。`
      : `${from} からすべての音を保持。変わるのはコードネームだけです。`,

  voiceLeadingSmooth: (a: VoiceLeadingArgs) =>
    `${a.common.length} 音はそのまま保たれ、残りの ${a.moves.length} 音も最大で${semis(a.largest)}しか動きません。跳ぶのではなく、滑らかにつながって聞こえるのはそのためです。`,

  voiceLeadingLeap: (a: VoiceLeadingArgs) =>
    `直前の ${a.from} から残る音は少なく、いちばん大きく動く音は${semis(a.largest)}移動します。ここで響きががらりと変わって聞こえるのはそのためです。`,

  voiceLeadingNamed: (a: VoiceLeadingArgs) =>
    `${a.from} からの **ヴォイスリーディング**：${
      a.common.length ? `${list(a.common)} を保持` : '共通音なし'
    }${a.moves.length ? `、${a.moves.map((m) => `${m.from}→${m.to}`).join('、')}（最大${semis(a.largest)}）` : ''}。`,

  voiceLeadingTerse: (a: VoiceLeadingArgs) =>
    `${a.from} から：共通 ${a.common.length}、${a.moves.map((m) => `${m.from}→${m.to} ${m.semitones}`).join('、')}。`,

  outside: (level, notes, centre) =>
    level === 1
      ? `${list(notes)} はキーの外の音です。この和音が周りから浮き立って聞こえるのは、この音のためです。`
      : level === 2
        ? `${list(notes)} は ${centre} に属しません。キーの外の音を **クロマチック** な音と呼び、それがこの和音に色を与えています。`
        : `キー外：${notes.join('、')}。`,

  resolution: (level, note, up, to, into) =>
    level === 1
      ? `${note} が半音${up ? '上' : '下'}へ進んで、次の和音に入ります。引き寄せられるように聞こえるのは、この動きです。`
      : `${note} が半音${up ? '上行' : '下行'}して ${to}${into ? `（${into} の中）` : ''} へ解決。これが引力の正体です。`,

  phraseEnd: (level, approach) =>
    level === 1
      ? 'ここでフレーズが落ち着きます。'
      : approach === 'perfect'
        ? '**完全終止** — ドミナントがトニックに着地する、このキーで最も強い終わり方です。'
        : approach === 'plagal'
          ? '**変格終止** — サブドミナントからトニックに着地します。解決するというより、柔らかく落ち着く終わり方です。'
          : approach === 'deceptive'
            ? '**偽終止** — ドミナントがトニックへの解決を予感させながら、代わりに vi のマイナーコードに着地します。'
            : 'ここでフレーズが落ち着きます。',

  chordTones: (roles) => roles.map((r) => `${r.note}（${r.interval}）`).join('、'),

  chordScales: (level, scales, notes) =>
    level === 1
      ? notes.length
        ? `この上で使える音は ${notes.join(' ')} です。指板で光っているのがそれです。`
        : ''
      : level === 2
        ? `**コードスケール** とは、文脈の中でそのコードに合うスケールのことです。ここでは ${scales[0]}。`
        : `コードスケール：${scales.slice(0, 3).join(' · ')}。`,
}
