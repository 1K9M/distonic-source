/**
 * Português (do Brasil).
 *
 * O vocabulário vem da pedagogia harmônica brasileira (Chediak, Almada,
 * Guest), não de uma tradução do inglês. A versão anterior traduzia *home*
 * por "casa" — "Isto é casa", "voltar para casa", "o acorde de casa" —, o que
 * nenhum método brasileiro escreve. A harmonia funcional aqui não descreve
 * uma distância até uma casa: descreve **repouso**, **afastamento** e
 * **tensão** em torno de um **centro tonal**.
 *
 *   tônica          o repouso, a estabilidade, o centro tonal
 *   subdominante    o afastamento da tônica, a preparação
 *   dominante       a tensão, que pede resolução na tônica
 *   sensível        a nota um semitom abaixo da tônica, que tende a ela
 *   resolução       a tensão que se desfaz na tônica
 *   homônimo        a tonalidade de mesma tônica e outro modo (Dó maior /
 *                   Dó menor); o empréstimo modal vem dela
 *
 * Termos: cadência perfeita, cadência plagal, cadência de engano, dominante
 * secundária, substituição de trítono (SubV), empréstimo modal, acorde pivô,
 * condução de vozes, notas comuns, tonicização, grau, escala de acorde. Cifras
 * em letras; modos em português (jônio, dórico, frígio, lídio, mixolídio,
 * eólio, lócrio). Registro brasileiro: você, tela, clicar.
 */

import type { Phrases, SubstitutionArgs, SuspensionArgs, VoiceLeadingArgs } from './phrases'

const ORDINALS: Record<number, string> = {
  1: '1º', 2: '2º', 3: '3º', 4: '4º', 5: '5º', 6: '6º', 7: '7º',
}
const MODES: Record<string, string> = {
  ionian: 'jônio', dorian: 'dórico', phrygian: 'frígio', lydian: 'lídio',
  mixolydian: 'mixolídio', aeolian: 'eólio', locrian: 'lócrio',
}
const JOBS: Record<string, [string, string]> = {
  tonic: [
    'Este é o acorde de repouso, o centro tonal. Todos os outros acordes da tonalidade são ouvidos em relação a ele.',
    'o acorde que serve de referência para toda a tonalidade',
  ],
  subdominant: [
    'Ele se afasta do repouso sem criar muita tensão: soa como uma partida, não como uma chegada.',
    'o afastamento da tônica, com menos tensão que a dominante',
  ],
  dominant: [
    'É o acorde de tensão: pede resolução e tende com força para a tônica. Nenhum outro acorde da tonalidade puxa tanto.',
    'a tensão que mais pede resolução na tônica',
  ],
  tonicStandIn: [
    'Ele repousa mais do que tensiona: tem duas notas em comum com o acorde de tônica, por isso pode substituí-lo sem ser o repouso em si.',
    'um substituto da tônica, com a qual tem duas notas em comum',
  ],
  dominantSoft: [
    'Ele leva de volta à tônica, mas com suavidade: não tem a sensível, a nota meio tom abaixo da tônica que dá força a um V maior.',
    'uma volta à tônica, mais suave que um V com sensível',
  ],
  modal: [
    'É ele que dá a esta tonalidade a cor que ela tem, e não outra.',
    'a cor característica deste modo, que o distingue do vizinho',
  ],
  chromatic: [
    'Usa notas que não pertencem à tonalidade, e por isso se destaca nitidamente de tudo o que está em volta.',
    'fora da tonalidade, com uma função específica em vez de fazer parte dela',
  ],
}
/* The composer hands some mode names over capitalised and in English. */
const mode = (m: string) => MODES[m.toLowerCase()] ?? m
const steps = (n: number) => (n === 1 ? 'um passo' : `${n} passos`)
/* Feminine agrees with "versão" / "cor"; masculine with "modo". */
const dir = (d: string) => (d === 'brighter' ? 'mais clara' : 'mais escura')
const dirM = (d: string) => (d === 'brighter' ? 'mais claro' : 'mais escuro')
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
const list = (xs: string[]) =>
  xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`

export const pt: Phrases = {
  borrowEffect: (direction, moved, m) =>
    direction === 'darker'
      ? `O que você ouve é ${moved} abaixado: o acorde mantém a fundamental e a quinta, então continua soando como o mesmo acorde, só que na versão ${mode(m)} — a mesma harmonia, mais sombria. É o recurso clássico para um momento de dúvida numa música que, no resto, é luminosa, e por isso aparece em tantas.`
      : `Subir ${moved} tira o acorde da cor própria da tonalidade: mesma fundamental, mesma quinta, terça mais brilhante — o mesmo acorde, só que mais iluminado. Abre a música em vez de escurecê-la.`,

  headlineDegree: (name, numeral) => `${cap(name)} — ${numeral}`,
  headlineRelationship: (numeral, rel) => `${numeral} — ${rel}`,

  ambiguousParallel: (level, a, b) =>
    level === 1
      ? 'Este trecho fica entre duas versões do mesmo centro tonal: a clara e a escura. Nenhuma prevalece, e o efeito está justamente aí.'
      : level === 2
        ? `**Empréstimo modal**, e não modulação: ${a} e ${b} têm a mesma tônica, então a música só toma emprestada a cor do modo homônimo, sem sair do lugar.`
        : `Homônimas: ${a} / ${b}. Empréstimo, não modulação.`,
  ambiguousRelative: (level, a, b, ta, tb) =>
    level === 1
      ? `Este trecho pode ser ouvido em ${ta} ou em ${tb}: as duas usam exatamente as mesmas notas, e só o acorde que soa como repouso distingue uma da outra.`
      : level === 2
        ? `${a} e ${b} são tonalidades **relativas**: mesmas notas, tônica diferente. Nada no material sonoro as separa, só a ênfase.`
        : `Relativas: ${a} / ${b}. Mesmas notas, centro diferente.`,
  ambiguousOther: (level, a, b, ta, tb, shared) =>
    level === 1
      ? `Este trecho pertence a duas tonalidades ao mesmo tempo — ${ta} e ${tb}. Não é indecisão da análise: é a própria música que faz isso.`
      : level === 2
        ? `Aqui a música está de fato em ${a} e em ${b}: nenhuma das leituras é melhor que a outra, e ${shared.length} dos acordes pertencem às duas.`
        : `${a} / ${b} — em comum: ${shared.join(' ')}`,

  distance: (n) => (n === 1 ? 'um semitom' : n === 2 ? 'um tom' : `${n} semitons`),

  briefHomeOnly: (centre, sure, alt) =>
    sure || !alt ? `Está em ${centre} do começo ao fim.` : `Está em ${centre}. Leitura alternativa possível: ${alt}.`,
  briefModulates: (centre, dests) =>
    `Começa em ${centre}, mas não fica lá: passa para ${list(dests.map((d) => `${d.key} na seção ${d.section}`))}.`,
  briefStructure: (order, distinct, alternating, kinds) => {
    const shape = alternating
      ? `${distinct[0]} e ${distinct[1]} se revezando`
      : order.length === 1
        ? `uma só seção (${order[0]})`
        : list(distinct)
    return `${cap(shape)}, com ${kinds} acorde${kinds === 1 ? '' : 's'}.`
  },
  improviseHint: (key, tonic, kind, careful, colour) =>
    kind === null
      ? `Para improvisar sobre ${key}, qualquer nota acesa serve: são as sete notas de que a música é feita.`
      : `Para improvisar sobre ${key}, qualquer nota acesa serve: são as sete notas de que a música é feita. A pentatônica ${kind === 'minor' ? 'menor' : 'maior'} de ${tonic} é essa mesma escala sem ${careful.join(' e ')} — não são notas erradas, são as duas que mais puxam, e por isso vale a pena pousar nelas de propósito, e não por acaso.${
          colour
            ? ` Vale saber que ${colour} é a nota que faz disto ${key}, e não um ${kind === 'minor' ? 'menor' : 'maior'} comum: a pentatônica é a opção segura, mas também a que perde essa cor.`
            : ''
        }`,
  momentReason: (r) => {
    switch (r.kind) {
      case 'direct-key-change': return `mudança direta de tonalidade para ${r.to}`
      case 'pivot': return `acorde pivô — o ${r.from} passa a ser ${r.to}`
      case 'secondary-dominant': return `dominante secundária do ${r.target}`
      case 'tritone-sub': return `substituição de trítono da dominante do ${r.target}`
      case 'modal-interchange':
        return `${r.numeral} emprestado de ${r.mode ? `${r.tonic} ${mode(r.mode)}` : 'um modo homônimo'}`
      case 'chromatic-mediant': return `mediante cromática no ${r.numeral}`
      case 'ambiguous': return 'fica entre duas tonalidades'
      case 'outside-key': return `${r.numeral} — fora da tonalidade`
      case 'uncommon': return `${r.numeral} — incomum aqui`
    }
  },
  briefMoments: (top) =>
    `Vale uma segunda olhada: ${list(top.map((m) => `o ${m.symbol} (${m.reason})`))}.`,
  briefPlain: (device, key) =>
    device
      ? `É o ${device.symbol} que dá a ${key} a sua sonoridade: ${device.mode === 'ionian' ? 'a dominante, que pede resolução na tônica' : `o ${device.numeral} que caracteriza o modo ${mode(device.mode)}`}. Clique em ${device.symbol} para ouvi-lo${device.mode === 'ionian' ? ' resolver na tônica' : ' em contraste com o acorde de tônica'}.`
      : `Todos os acordes estão dentro de ${key}. Clique no acorde de tônica e depois nos vizinhos para ouvir o quanto cada um se afasta dele.`,
  briefOutside: (notes) => `${list(notes)} ${notes.length > 1 ? 'vêm' : 'vem'} de fora da tonalidade.`,
  briefNoThirds: (count, total) =>
    `${count >= total ? 'Nenhum dos acordes tem terça' : `${count} dos acordes não têm terça`}, então quem decide se a música soa maior ou menor é a melodia, não a harmonia.`,

  headlinePlain: (fn, isRoot) => {
    if (fn === 'tonic' && isRoot) return 'O ponto de repouso'
    switch (fn) {
      case 'tonic': return 'Estável, próximo do repouso'
      case 'dominant': return 'Tenso — pede resolução'
      case 'subdominant': return 'Afastando-se do repouso'
      case 'modal': return 'Emprestado de fora da tonalidade'
      default: return 'Um acorde de fora da tonalidade'
    }
  },
  relationshipTitle: (rel) => {
    switch (rel) {
      case 'secondary-dominant': return 'uma dominante secundária'
      case 'modal-interchange': return 'um acorde emprestado'
      case 'tritone-sub': return 'uma substituição de trítono'
      case 'chromatic-mediant': return 'uma mediante cromática'
      default: return 'um acorde de fora da tonalidade'
    }
  },
  degreeName: (d) =>
    ['', 'a tônica', 'a supertônica', 'a mediante', 'a subdominante', 'a dominante', 'a superdominante', 'a sensível'][d] ?? '',

  sectionModulates: (level, name, from, to, iv) =>
    level === 1
      ? `Aqui a música muda de centro tonal: sai de ${from} e vai para ${to}, e daí em diante tudo passa a ser ouvido em relação à nova tônica.`
      : level === 2
        ? `${name} **modula** para ${to}: a própria tonalidade muda, a um ${iv} de ${from}. Aqui os graus são contados a partir da nova tônica.`
        : `Modula para ${to} (${iv} de ${from}).`,

  brightnessScale:
    'Os modos vão do mais claro ao mais escuro — lídio, jônio, mixolídio, dórico, eólio, frígio, lócrio —, cada um com uma nota abaixada em relação ao anterior.',

  pivotDirect: (level, to) =>
    level === 1
      ? 'A tonalidade muda aqui sem nenhum acorde em comum que prepare a mudança: a música simplesmente chega a outro lugar.'
      : `Modulação direta para ${to} — nenhum acorde em comum com a tonalidade anterior.`,

  pivotShared: (level, fromNumeral, from, toNumeral, to) =>
    level === 1
      ? 'Este acorde faz a ponte: pertence tanto à tonalidade antiga quanto à nova, e é por isso que a mudança soa preparada, e não brusca.'
      : `**Acorde pivô**: ${fromNumeral} em ${from}, ${toNumeral} em ${to}.`,

  jobPlain: (fn) => JOBS[fn]?.[0] ?? '',
  jobNamed: (fn) => JOBS[fn]?.[1] ?? '',

  roleWithDegree: (degree, centre, fn, named) =>
    `É o ${ORDINALS[degree]} grau de ${centre}, com função de **${fn}**: ${named}.`,

  roleWithoutDegree: (fn, named) => `Aqui tem função de **${fn}**: ${named}.`,

  quality: (name, notes) => `O acorde em si é ${name}: ${notes.join(' – ')}.`,

  noThird: (level) =>
    level === 1
      ? 'Não tem terça, então sozinho não soa nem alegre nem triste — quem decide é o resto da música.'
      : level === 2
        ? 'Não tem terça, então nada no próprio acorde indica maior ou menor. O grau indicado vem da tonalidade, não do que se ouve.'
        : 'Sem terça — o grau vem da tonalidade, não do acorde.',

  suspension: (level, a: SuspensionArgs) => {
    const held = `${a.heldNote} (a ${a.heldRole})`
    return level === 1
      ? 'A nota que o deixaria alegre ou triste foi trocada pela vizinha. Nada no acorde indica maior ou menor, então ele fica suspenso — e a graça está justamente nisso.'
      : level === 2
        ? `Uma **suspensão**: ${held} ocupa o lugar da terça. Sem terça, o acorde não é maior nem menor — ele simplesmente não se define.`
        : `${a.kind}: ${held} no lugar de ${a.thirdNote}, a terça ${a.thirdQuality}. Sem terça, sem definição de maior ou menor.`
  },

  suspensionResolves: (level, note) =>
    level === 1
      ? 'E ele resolve: o acorde seguinte traz de volta a nota que faltava, então a suspensão era só um retardo.'
      : `Resolve — o acorde seguinte traz ${note}, então é uma terça retardada, e não uma cor.`,

  suspensionMovesOn: (level, note) =>
    level === 1
      ? 'Não resolve. A música segue em frente mantendo a nota, e por isso ela fica suspensa — é cor, não uma pergunta à espera de resposta.'
      : level === 2
        ? `Não resolve: a música segue em frente em vez de descer para ${note}. Aqui a quarta é cor, não uma tensão que precisa ser resolvida.`
        : `Sem resolução — segue em frente em vez de descer para ${note}. Cor, não tensão.`,

  substitution: (level, a: SubstitutionArgs) =>
    level === 1
      ? `Normalmente a tonalidade traria ${a.expected} aqui. Este é o mesmo acorde com uma nota trocada — ${a.removedNote} por ${a.addedNote} — e essa única nota é toda a diferença que você ouve.`
      : level === 2
        ? `Em ${a.centre}, o esperado sobre esta fundamental seria ${a.expected} — o ${a.expectedNumeral}. Este mantém a fundamental e a quinta e troca ${a.removedNote}, a ${a.removedRole}, por ${a.addedNote}.`
        : `Em relação ao ${a.expected} diatônico: ${a.removedRole} → ${a.addedRole}.`,

  substitutionAllInKey: (level, a: SubstitutionArgs) =>
    level === 1
      ? 'E a nota que entrou também é da tonalidade. É outro acorde, mas não um estranho — por isso se encaixa aqui sem soar como intruso.'
      : level === 2
        ? `E ${a.added.map((x) => `${x.note} é o ${x.degree}`).join(', ')} de ${a.centre}: todas as notas continuam **diatônicas**, então há substituição sem empréstimo.`
        : `${a.added.map((x) => `${x.note}=${x.degree}`).join(', ')} — tudo diatônico: substituição sem empréstimo.`,

  modalInterchange: (level, tonic, m, n, direction, centre) =>
    level === 1
      ? `Não pertence a esta tonalidade — é o acorde que apareceria numa versão ${dir(direction)} dela. A mesma tônica, com uma cor ${dir(direction)} por cima.`
      : level === 2
        ? `**Empréstimo modal**: vem de ${tonic} ${mode(m)}, um modo ${steps(n)} ${dirM(direction)} que ${centre}.`
        : `${tonic} ${mode(m)} — ${steps(n)} ${dirM(direction)}.`,

  diatonicTo: (scales) => `Diatônico nas escalas: ${scales.join(', ')}.`,

  // Reviewed 2026-10-01 (phase 88) by a model reading as a native-speaking musician; not yet by a person.
  dominantColour: (level, a) =>
    `${level > 1 ? '**Cor de dominante**. ' : ''}${a.symbol} parece levar a ${a.target}, mas ${a.next ? `vai para ${a.next}` : 'a música para nele'}: a atração sem resolução.`,

  nativeRock: (_level, numeral) => `${numeral} é um **acorde típico do rock** em tom maior. Também descrito como **emprestado** do menor homônimo.`,

  secondaryDominant: (level, target, spoken) =>
    level === 1
      ? 'Por um instante, ele trata outro acorde como se fosse a tônica e puxa em direção a ele.'
      : level === 2
        ? `Uma **dominante secundária**: é a dominante de ${spoken}, e não a da tonalidade — usa a força de atração da dominante para apontar para outro acorde, por um compasso.`
        : `Toniciza ${target}. Substituto: subV/${target}, a um trítono; o acorde alterado serve para b9/#9.`,

  tritoneSub: (level) =>
    level === 1
      ? 'Cumpre a mesma função do acorde que normalmente viria aqui, porque tem as mesmas duas notas que criam a tensão, mas com outro baixo.'
      : '**Substituição de trítono** — tem o mesmo trítono da dominante que substitui; só a fundamental muda.',

  chromaticMediant: () =>
    'Uma **mediante cromática**: a fundamental está a uma terça da tônica, tem mais ou menos uma nota em comum com o acorde de tônica e não pertence a nenhuma escala que a tonalidade sugira. Por isso soa como uma luz vinda de fora, e não como empréstimo.',

  insideTonic: (level, symbol) =>
    level === 1
      ? 'Todas as notas dele também pertencem ao acorde de tônica. O baixo se afastou, mas a harmonia não — e é principalmente por isso que soa como repouso, e não como partida.'
      : level === 2
        ? `Todas as notas cabem dentro de ${symbol} — é a tônica prolongada. O baixo se moveu; a harmonia, não.`
        : `⊂ ${symbol} — função de tônica sobre um baixo deslocado. O grau indicado reflete só o baixo.`,

  voiceLeadingNoMoves: (level, from) =>
    level === 1
      ? `Todas as notas já estavam no ${from} anterior — o acorde quase não muda.`
      : `Todas as notas mantidas em relação a ${from}; só o nome muda.`,

  voiceLeadingSmooth: (a: VoiceLeadingArgs) =>
    `${a.common.length === 1 ? 'Uma nota fica exatamente onde estava' : `${a.common.length} notas ficam exatamente onde estavam`}, e ${
      a.moves.length === 1 ? 'a outra se move' : `as outras ${a.moves.length} se movem`
    } no máximo ${pt.distance(a.largest)}. Por isso a passagem é suave, sem saltos.`,

  voiceLeadingLeap: (a: VoiceLeadingArgs) =>
    `Quase nada se mantém do ${a.from}, e a nota que vai mais longe se move ${pt.distance(a.largest)} — por isso a chegada deste acorde soa como um salto.`,

  voiceLeadingNamed: (a: VoiceLeadingArgs) =>
    `**Condução de vozes** a partir de ${a.from}: ${
      a.common.length ? `${list(a.common)} mantida${a.common.length > 1 ? 's' : ''}` : 'nenhuma nota comum'
    }${a.moves.length ? `; ${a.moves.map((m) => `${m.from}→${m.to}`).join(', ')}, com movimento máximo de ${pt.distance(a.largest)}` : ''}.`,

  voiceLeadingTerse: (a: VoiceLeadingArgs) =>
    `De ${a.from}: ${a.common.length} em comum, ${a.moves.map((m) => `${m.from}→${m.to} ${m.semitones}`).join(', ')}.`,

  outside: (level, notes, centre) =>
    level === 1
      ? `${notes.length > 1 ? 'As notas' : 'A nota'} ${list(notes)} não ${notes.length > 1 ? 'estão' : 'está'} na tonalidade. É isso que você está ouvindo — o que faz este acorde se destacar.`
      : level === 2
        ? `${list(notes)} não ${notes.length > 1 ? 'pertencem' : 'pertence'} a ${centre}. Uma nota de fora da tonalidade é uma nota **cromática**, e é ela que dá cor ao acorde.`
        : `Fora da tonalidade: ${notes.join(', ')}.`,

  resolution: (level, note, up, to, into) =>
    level === 1
      ? `${note} ${up ? 'sobe' : 'desce'} um semitom até o acorde seguinte. É essa a atração que se ouve.`
      : `${note} ${up ? 'sobe' : 'desce'} um semitom até ${to}${into ? ` (em ${into})` : ''} — é essa a atração.`,

  phraseEnd: (level, approach) =>
    level === 1
      ? 'É aqui que a frase repousa.'
      : approach === 'perfect'
        ? '**Cadência perfeita** — a dominante resolvendo na tônica: o final mais conclusivo da tonalidade.'
        : approach === 'plagal'
          ? '**Cadência plagal** — a subdominante indo para a tônica. Mais suave: pousa, em vez de resolver.'
          : approach === 'deceptive'
            ? '**Cadência de engano** — a dominante prometia a tônica e foi para o vi, o acorde menor vizinho.'
            : 'A frase repousa aqui.',

  chordTones: (roles) => roles.map((r) => `${r.note} (${r.interval})`).join(', '),

  chordScales: (level, scales, notes) =>
    level === 1
      ? notes.length
        ? `As notas que cabem sobre ele são ${notes.join(' ')} — são as que aparecem acesas no braço.`
        : ''
      : level === 2
        ? `A **escala de acorde** é a escala que serve a um acorde num determinado contexto. Aqui: ${scales[0]}.`
        : `Escalas de acorde: ${scales.slice(0, 3).join(' · ')}.`,
}
