/**
 * The glossary, in the other four languages.
 *
 * Not a translation of the English entries so much as a different set of
 * entries: the glossary works by *matching words in the prose*, so each
 * language's terms have to be the words that language's phrasebook actually
 * writes. A Spanish reader hovering "tónica" needs an entry keyed on
 * "tónica" — the English list matched nothing at all once the composer stopped
 * writing English, which is how this was found.
 *
 * Kept separate from `glossary.ts` so the English list stays readable as the
 * reference, and so adding a language does not touch it.
 */

import type { Entry } from './glossary'
import type { Locale } from './i18n/locale'

export const GLOSSARIES: Partial<Record<Locale, Entry[]>> = {
  // Reviewed 2026-10-01 (phase 88) by a model reading as a native-speaking musician; a human native reader has not checked it yet — intercambio modal, suspensión, modula, cifrado, cadencia perfecta, cadencia plagal, cadencia rota, semicadencia, tonalidad relativa, tonalidad paralela.
  es: [
    {
      "term": "tónica",
      "short": "El centro de reposo: la nota y el acorde que sirven de referencia a toda la música, y en los que suena concluida.",
      "aliases": [
        "tónico"
      ]
    },
    {
      "term": "subdominante",
      "short": "El acorde una cuarta por encima de la tónica. Se aleja del reposo sin mucha tensión y suele preparar la dominante."
    },
    {
      "term": "dominante",
      "short": "El acorde una quinta por encima de la tónica. Es el de mayor tensión y el que con más fuerza pide resolver en ella."
    },
    {
      "term": "diatónico",
      "short": "Que usa solo las notas de la tonalidad, sin nada de fuera.",
      "aliases": [
        "diatónica",
        "diatónicas",
        "diatónicos"
      ]
    },
    {
      "term": "cromático",
      "short": "Una nota o un acorde que no pertenece a la tonalidad. Es lo que aporta color y hace que destaque.",
      "aliases": [
        "cromática",
        "cromáticas",
        "cromáticos"
      ]
    },
    {
      "term": "intercambio modal",
      "short": "Tomar un acorde de otro modo con la misma tónica: el mismo centro tonal, con otro color. Algunos libros llaman «prestadas» a las dominantes secundarias.",
      "aliases": [
        "préstamo modal",
        "acorde prestado",
        "prestado"
      ]
    },
    {
      "term": "dominante secundaria",
      "short": "Un acorde que se dirige a otro grado como si fuera la tónica, sin cambiar de tonalidad."
    },
    {
      "term": "sustitución tritonal",
      "short": "Cambiar una dominante por otra a distancia de tritono: las dos comparten el tritono que genera la tensión.",
      "aliases": [
        "sustitución de tritono",
        "sustituto tritonal"
      ]
    },
    {
      "term": "mediante cromática",
      "short": "Un acorde cuya fundamental está a distancia de tercera de la tónica y que no pertenece a la tonalidad."
    },
    {
      "term": "cadencia",
      "short": "La manera en que una frase llega al reposo. Es lo que hace que un final suene como un final."
    },
    {
      "term": "suspensión",
      "short": "La tercera se sustituye por la nota vecina, así que el acorde no dice ni mayor ni menor. En libros antiguos: toda nota retenida que luego baja."
    },
    {
      "term": "conducción de voces",
      "short": "Cómo pasa cada nota al acorde siguiente. Cuanto menos se mueven, más suave suena el enlace."
    },
    {
      "term": "escala de acorde",
      "short": "La escala que encaja con un acorde en su contexto: las notas que puedes tocar sobre él."
    },
    {
      "term": "modula",
      "short": "Cambia la propia tonalidad, y a partir de ahí todo se mide desde una nueva tónica. Un desvío de dos acordes no modula: «tonicaliza».",
      "aliases": [
        "modular",
        "modulación"
      ]
    },
    {
      "term": "pivote",
      "short": "Un acorde que pertenece a las dos tonalidades y hace de bisagra entre ellas."
    },
    {
      "term": "modo",
      "short": "La misma escala tomada desde otra nota como tónica. Cambia el color, no las notas.",
      "aliases": [
        "modos"
      ]
    },
    {
      "term": "sensible",
      "short": "La nota a un semitono por debajo de la tónica. Tiende a subir hacia ella, y es buena parte de lo que da su tensión a la dominante."
    },
    {
      "term": "semitono",
      "short": "La distancia más pequeña del sistema: un traste en la guitarra, una tecla en el piano.",
      "aliases": [
        "semitonos"
      ]
    },
    {
      "term": "grado de la escala",
      "short": "Sobre qué nota de la escala se construye un acorde, contando desde la tónica como 1. Es lo que indica el cifrado romano.",
      "aliases": [
        "grado",
        "grados"
      ]
    },
    {
      "term": "cifrado",
      "short": "El número romano de un acorde (I, IV, V…): indica sobre qué grado de la tonalidad está construido, y las mayúsculas o minúsculas, si es mayor o menor. Algunos libros lo escriben todo en mayúsculas."
    },
    {
      "term": "resuelve",
      "short": "Una nota o un acorde que pasa al que estaba pidiendo, y así la tensión se relaja.",
      "aliases": [
        "resolver",
        "resolución",
        "sin resolver"
      ]
    },
    {
      "term": "tensión",
      "short": "Cuánto se aleja un acorde del reposo, y por tanto cuánto hace esperar la vuelta a la tónica."
    },
    {
      "term": "tonicaliza",
      "short": "Trata brevemente otro acorde como si fuera la tónica, sin llegar a cambiar de tonalidad.",
      "aliases": [
        "tonicalizar",
        "tonicalización"
      ]
    },
    {
      "term": "cadencia perfecta",
      "short": "V–I al cerrar una frase: el final más conclusivo."
    },
    {
      "term": "cadencia plagal",
      "short": "IV–I al cerrar una frase."
    },
    {
      "term": "cadencia rota",
      "short": "V que va a otro acorde en vez de la tónica, casi siempre vi."
    },
    {
      "term": "semicadencia",
      "short": "Final de frase abierto, en V."
    },
    {
      "term": "tonalidad relativa",
      "short": "Mayor y menor con las mismas notas: do mayor y la menor.",
      "aliases": [
        "relativa menor",
        "relativas"
      ]
    },
    {
      "term": "tonalidad paralela",
      "short": "Mayor y menor con la misma tónica: do mayor y do menor.",
      "aliases": [
        "menor paralelo"
      ]
    }
  ],
  // Reviewed 2026-10-01 (phase 88) by a model reading as a native-speaking musician; a human native reader has not checked it yet — empréstimo modal, suspensão, modula, cadência perfeita, cadência plagal, cadência de engano, semicadência, tom relativo.
  pt: [
    {
      "term": "tônica",
      "short": "O centro tonal: a nota e o acorde de repouso, em relação aos quais tudo na música é ouvido, e nos quais ela soa concluída.",
      "aliases": [
        "tônico"
      ]
    },
    {
      "term": "subdominante",
      "short": "O acorde uma quarta acima da tônica. Afasta-se do repouso sem muita tensão: soa como uma partida."
    },
    {
      "term": "dominante",
      "short": "O acorde uma quinta acima da tônica. É o de maior tensão da tonalidade, o que mais pede resolução na tônica."
    },
    {
      "term": "diatônico",
      "short": "Que usa apenas as notas da tonalidade, sem nada de fora.",
      "aliases": [
        "diatônica",
        "diatônicas",
        "diatônicos"
      ]
    },
    {
      "term": "cromático",
      "short": "Uma nota ou um acorde que não pertence à tonalidade. É o que dá cor e faz o acorde se destacar.",
      "aliases": [
        "cromática",
        "cromáticas",
        "cromáticos"
      ]
    },
    {
      "term": "empréstimo modal",
      "short": "Tomar emprestado um acorde da tonalidade homônima (mesma tônica, outro modo): o centro é o mesmo, só a cor muda. Alguns livros chamam de emprestadas as dominantes secundárias.",
      "aliases": [
        "intercâmbio modal",
        "acorde emprestado",
        "emprestado",
        "emprestada"
      ]
    },
    {
      "term": "dominante secundária",
      "short": "Um acorde que funciona como dominante de outro grau e o trata, por um instante, como se fosse a tônica, sem mudar de tonalidade."
    },
    {
      "term": "substituição de trítono",
      "short": "Trocar uma dominante pela que está a um trítono de distância: as duas têm o mesmo trítono, que cria a tensão, e resolvem do mesmo jeito, com outro baixo.",
      "aliases": [
        "subV"
      ]
    },
    {
      "term": "mediante cromática",
      "short": "Um acorde cuja fundamental está a uma terça da tônica, mas que não pertence à tonalidade. Soa como uma luz vinda de fora."
    },
    {
      "term": "cadência",
      "short": "A maneira como uma frase chega ao repouso. É o que faz um final soar conclusivo."
    },
    {
      "term": "suspensão",
      "short": "A terça é substituída pela nota vizinha, então o acorde não é nem maior nem menor: fica suspenso. Em livros antigos: toda nota retida que depois desce.",
      "aliases": [
        "suspenso",
        "suspensa"
      ]
    },
    {
      "term": "resolução",
      "short": "Uma nota ou um acorde indo para aquele ao qual tendia, desfazendo a tensão.",
      "aliases": [
        "resolve",
        "resolver",
        "resolvendo"
      ]
    },
    {
      "term": "homônimo",
      "short": "A tonalidade com a mesma tônica e o outro modo: Dó maior e Dó menor são homônimas. É de onde vêm os acordes emprestados.",
      "aliases": [
        "homônima",
        "homônimas",
        "homônimos"
      ]
    },
    {
      "term": "condução de vozes",
      "short": "Como cada nota caminha até o acorde seguinte. Notas mantidas e movimentos pequenos soam suaves; saltos grandes soam bruscos."
    },
    {
      "term": "escala de acorde",
      "short": "A escala que serve a um acorde no contexto: as notas que você pode tocar sobre ele."
    },
    {
      "term": "modula",
      "short": "A própria tonalidade muda, e daí em diante tudo passa a ser ouvido em relação a uma nova tônica. Um desvio de dois acordes não modula, toniciza.",
      "aliases": [
        "modular",
        "modulação"
      ]
    },
    {
      "term": "pivô",
      "short": "Um acorde que pertence às duas tonalidades e faz a ponte entre elas, para que a mudança soe preparada."
    },
    {
      "term": "modo",
      "short": "Uma das sete escalas formadas pelas mesmas notas, cada uma tomando outra nota como tônica. Muda a cor, não as notas. Do mais claro ao mais escuro: lídio, jônio, mixolídio, dórico, eólio, frígio, lócrio.",
      "aliases": [
        "modos"
      ]
    },
    {
      "term": "sensível",
      "short": "A nota um semitom abaixo da tônica. É a que mais tende a resolver nela, e boa parte da força da dominante vem dela."
    },
    {
      "term": "semitom",
      "short": "A menor distância do sistema: uma casa no violão, uma tecla no piano.",
      "aliases": [
        "semitons"
      ]
    },
    {
      "term": "grau da escala",
      "short": "Em qual nota da escala o acorde se apoia, contando a tônica como 1. É o que o algarismo romano indica.",
      "aliases": [
        "grau",
        "graus"
      ]
    },
    {
      "term": "tensão",
      "short": "O quanto um acorde se afasta do repouso e, por isso, o quanto faz esperar a volta à tônica."
    },
    {
      "term": "toniciza",
      "short": "Trata brevemente outro acorde como se fosse a tônica, sem chegar a mudar de tonalidade.",
      "aliases": [
        "tonicizar",
        "tonicização"
      ]
    },
    {
      "term": "cadência perfeita",
      "short": "V–I no fim de uma frase: o final mais conclusivo."
    },
    {
      "term": "cadência plagal",
      "short": "IV–I no fim de uma frase."
    },
    {
      "term": "cadência de engano",
      "short": "V que vai para outro acorde em vez da tônica, quase sempre vi."
    },
    {
      "term": "semicadência",
      "short": "Frase que para no V, aberta."
    },
    {
      "term": "tom relativo",
      "short": "Maior e menor com as mesmas notas: dó maior e lá menor.",
      "aliases": [
        "relativas",
        "relativa menor"
      ]
    }
  ],
  // Reviewed 2026-10-01 (phase 88) by a model reading as a native-speaking musician; a human native reader has not checked it yet — emprunt modal, suspension, module, cadence parfaite, cadence plagale, cadence rompue, demi-cadence, ton relatif, ton homonyme.
  fr: [
    {
      "term": "tonique",
      "short": "Le centre de gravité. La note et l’accord par rapport auxquels tout s’entend, et sur lesquels la musique sonne conclue."
    },
    {
      "term": "sous-dominante",
      "short": "L’accord bâti une quarte au-dessus de la tonique. Il fait sortir de la stabilité sans vraie tension : l’impression d’un départ."
    },
    {
      "term": "dominante",
      "short": "L’accord bâti une quinte au-dessus de la tonique. Le degré de la tension : c’est lui qui attire le plus fort vers la tonique."
    },
    {
      "term": "diatonique",
      "short": "Qui n’emploie que les notes de la tonalité, sans rien d’extérieur.",
      "aliases": [
        "diatoniques"
      ]
    },
    {
      "term": "chromatique",
      "short": "Se dit d’une note ou d’un accord étranger à la tonalité. C’est ce qui colore un passage et le fait ressortir.",
      "aliases": [
        "chromatiques"
      ]
    },
    {
      "term": "emprunt modal",
      "short": "Accord pris à un autre mode de même tonique : même centre de gravité, autre couleur. Certains livres disent aussi les dominantes secondaires « empruntées »."
    },
    {
      "term": "dominante secondaire",
      "short": "La dominante d’un autre degré que la tonique : elle l’attire comme s’il était la tonique, sans que la tonalité change."
    },
    {
      "term": "substitution tritonique",
      "short": "Remplacer une dominante par celle qui se trouve à un triton : les deux partagent le triton, source de l’attraction."
    },
    {
      "term": "médiante chromatique",
      "short": "Un accord dont la fondamentale est à une tierce de la tonique et qui n’appartient pas à la tonalité."
    },
    {
      "term": "cadence",
      "short": "La façon dont une phrase vient se poser. C’est ce qui fait qu’une fin sonne comme une fin."
    },
    {
      "term": "suspension",
      "short": "La tierce est remplacée par sa voisine : l’accord n’est alors ni majeur ni mineur. Dans les traités anciens : toute note tenue qui descend ensuite."
    },
    {
      "term": "conduite des voix",
      "short": "La façon dont chaque note rejoint l’accord suivant. Moins elles bougent, plus l’enchaînement est doux."
    },
    {
      "term": "gamme d’accord",
      "short": "La gamme qui convient à un accord dans son contexte : les notes qu’on peut jouer dessus."
    },
    {
      "term": "module",
      "short": "La tonalité elle-même change, et tout s’entend désormais par rapport à une nouvelle tonique. Un détour de deux accords ne module pas : il « tonicise ».",
      "aliases": [
        "moduler",
        "modulation"
      ]
    },
    {
      "term": "pivot",
      "short": "Un accord qui appartient aux deux tonalités et sert de charnière entre elles."
    },
    {
      "term": "mode",
      "short": "La même gamme, mais avec une autre note comme centre. Les notes ne changent pas, la couleur si.",
      "aliases": [
        "modes"
      ]
    },
    {
      "term": "sensible",
      "short": "La note située un demi-ton sous la tonique. C’est son attraction vers la tonique qui fait tenir tout le système."
    },
    {
      "term": "demi-ton",
      "short": "La plus petite distance du système : une case à la guitare, une touche au piano.",
      "aliases": [
        "demi-tons"
      ]
    },
    {
      "term": "degré de la gamme",
      "short": "La note de la gamme sur laquelle un accord est bâti. C’est ce qu’indique le chiffre romain.",
      "aliases": [
        "degré"
      ]
    },
    {
      "term": "tension",
      "short": "Le besoin qu’a un accord d’aller ailleurs plutôt que de rester en place ; il appelle la détente."
    },
    {
      "term": "tonicise",
      "short": "Fait brièvement d’un autre accord une tonique de passage, sans changer de tonalité.",
      "aliases": [
        "toniciser"
      ]
    },
    {
      "term": "cadence parfaite",
      "short": "V–I en fin de phrase : la conclusion la plus nette."
    },
    {
      "term": "cadence plagale",
      "short": "IV–I en fin de phrase."
    },
    {
      "term": "cadence rompue",
      "short": "V qui évite la tonique, le plus souvent vers vi."
    },
    {
      "term": "demi-cadence",
      "short": "Phrase laissée ouverte sur V."
    },
    {
      "term": "ton relatif",
      "short": "Majeur et mineur aux mêmes notes : do majeur et la mineur.",
      "aliases": [
        "relatif mineur",
        "relative mineure"
      ]
    },
    {
      "term": "ton homonyme",
      "short": "Majeur et mineur sur la même tonique : do majeur et do mineur.",
      "aliases": [
        "mineur homonyme"
      ]
    }
  ],
  // Reviewed 2026-10-01 (phase 88) by a model reading as a native-speaking musician; a human native reader has not checked it yet — モーダルインターチェンジ, サスペンション, 転調, 完全終止, 変格終止, 偽終止, 半終止.
  ja: [
    {
      "term": "トニック",
      "short": "安定の中心。キーの基準となる音と和音で、ここに戻ると「終わった」と感じられます。",
      "aliases": [
        "主和音",
        "安定の中心"
      ]
    },
    {
      "term": "サブドミナント",
      "short": "トニックの4度上の和音。トニックから離れて曲を展開させますが、ドミナントほど強い緊張はありません。",
      "aliases": [
        "下属和音"
      ]
    },
    {
      "term": "ドミナント",
      "short": "トニックの5度上の和音。トニックへ解決しようとする引力がもっとも強い和音です。",
      "aliases": [
        "属和音"
      ]
    },
    {
      "term": "ダイアトニック",
      "short": "キーの中の音だけを使い、外の音を含まないこと。"
    },
    {
      "term": "クロマチック",
      "short": "キーに属さない音や和音。色を与え、際立たせるものです。",
      "aliases": [
        "半音階的"
      ]
    },
    {
      "term": "モーダルインターチェンジ",
      "short": "同じトニックの別のモードから和音を借りること。中心は同じで、色だけが変わります。セカンダリードミナントを「借用」と呼ぶ本もあります。",
      "aliases": [
        "借用和音"
      ]
    },
    {
      "term": "セカンダリードミナント",
      "short": "キーを変えずに、別の和音を一時的にトニックのように扱って引っぱる和音。"
    },
    {
      "term": "裏コード",
      "short": "ドミナントを、トライトーン離れた別のドミナントに置き換えること。引力を生むトライトーンを共有します。",
      "aliases": [
        "トライトーン代理"
      ]
    },
    {
      "term": "クロマチックメディアント",
      "short": "ルートがトニックから3度の距離にあり、キーに属さない和音。"
    },
    {
      "term": "終止",
      "short": "フレーズの締めくくり方。終わりを終わりらしく聞かせる和音の進み方です。",
      "aliases": [
        "カデンツ"
      ]
    },
    {
      "term": "サスペンション",
      "short": "3度を隣の音に置き換えた響き。長短がはっきりしないまま宙に浮きます。古い理論書では、保たれて下行する音全般を指します。",
      "aliases": [
        "掛留"
      ]
    },
    {
      "term": "ヴォイスリーディング",
      "short": "各音が次の和音へどう動くか。動きが少ないほど滑らかにつながります。",
      "aliases": [
        "声部進行"
      ]
    },
    {
      "term": "コードスケール",
      "short": "文脈の中でその和音に合うスケール。その上で弾ける音のことです。"
    },
    {
      "term": "転調",
      "short": "キーそのものが変わり、以降は新しいトニックを基準に測られること。和音2つの寄り道は転調ではなく「トニック化」です。"
    },
    {
      "term": "ピボットコード",
      "short": "前のキーと新しいキーの両方に共通し、転調の橋渡しになる和音。"
    },
    {
      "term": "モード",
      "short": "同じ音の並びを、別の音を中心にして読み替えたスケール。音は同じでも色が変わります。"
    },
    {
      "term": "リーディングトーン",
      "short": "トニックの半音下の音。トニックへ最も強く進もうとします。",
      "aliases": [
        "導音"
      ]
    },
    {
      "term": "半音",
      "short": "この体系で最も小さい音程。ギターで1フレット、ピアノで隣の鍵盤です。"
    },
    {
      "term": "度数",
      "short": "和音がスケールの何番目の音の上に立っているか。ローマ数字が示しているものです。",
      "aliases": [
        "スケールディグリー"
      ]
    },
    {
      "term": "緊張度",
      "short": "その和音がとどまらずに別の場所へ進もうとする度合い。"
    },
    {
      "term": "トニック化",
      "short": "キーを変えないまま、別の和音を一時的にトニックのように扱うこと。",
      "aliases": [
        "一時的転調"
      ]
    },
    {
      "term": "同主調",
      "short": "主音が同じで、長調と短調が入れ替わった関係のキー。C メジャーと C マイナーなど。",
      "aliases": [
        "同主短調",
        "同主長調"
      ]
    },
    {
      "term": "平行調",
      "short": "使う音がまったく同じで、主音だけが違う長調と短調。C メジャーと A マイナーなど。",
      "aliases": [
        "平行短調",
        "平行長調"
      ]
    },
    {
      "term": "解決",
      "short": "緊張した音や和音が、向かおうとしていた先へ進んで落ち着くこと。"
    },
    {
      "term": "全音",
      "short": "半音2つ分の音程。ギターで2フレットです。"
    },
    {
      "term": "完全終止",
      "short": "V–I でフレーズを終えること。終止感が最も強い。"
    },
    {
      "term": "変格終止",
      "short": "IV–I でフレーズを終えること。"
    },
    {
      "term": "偽終止",
      "short": "V がトニックでなく別の和音（多くは vi）へ進むこと。"
    },
    {
      "term": "半終止",
      "short": "V で止まる開いたフレーズ。"
    }
  ],
}
