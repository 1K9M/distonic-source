import type { Locale } from './locale'

const en = {
  kicker: 'Free chord progression analyzer',
  title: 'You know the chords.',
  titleEnd: 'Now understand the song.',
  lead: 'Paste your chord sheet, just as it is. Find the key, see what each chord does, and explore the changes that give the progression its character.',
  paste: 'Paste your chord sheet',
  explore: 'Explore this example',
  browse: 'Explore songs',
  learn: 'Learn by ear',
  proof: 'Free · No account · Analysis stays on your device',
  firstLine: 'Your first line goes here',
  nextLine: 'And the next line goes here',
  hint: 'Copy. Paste. Start exploring.',
  example: 'A familiar progression',
  exampleKey: 'G major',
  question: 'What changes when C becomes Cm?',
  chordLabel: 'Explore a chord',
  roles: ['I · home', 'III · outside', 'IV · away', 'iv · borrowed'],
  answers: [
    ['G is the home chord.', 'In this G-major reading, G supplies the notes G, B and D. The progression returns here after Cm.'],
    ['B adds a note outside G major.', 'B major contains D♯. It can suggest a move to Em, but C follows here. A possible destination and the actual next chord are different things.'],
    ['C is the major IV chord.', 'C contains C, E and G. Compare it with Cm: the root and fifth stay the same, while E becomes E♭.'],
    ['Cm changes just one note.', 'C has E; Cm has E♭. That E♭ can fall another semitone to D when G returns. Try the two versions and hear the difference.'],
  ],
  benefits: ['Find the key', 'Understand each chord', 'Explore piano & fretboard shapes'],
  more: 'Start with a song you know',
}

type HomeCopy = typeof en

// New homepage copy: translations need the same native-reader review as the existing home strings.
const fr: HomeCopy = {
  kicker: 'Analyse de progressions d’accords gratuite', title: 'Vous connaissez les accords.', titleEnd: 'Comprenez maintenant le morceau.',
  lead: 'Collez votre grille telle quelle. Trouvez la tonalité, découvrez le rôle de chaque accord et explorez les changements qui donnent son caractère à la progression.',
  paste: 'Coller votre grille', explore: 'Explorer cet exemple', browse: 'Explorer les morceaux', learn: 'Apprendre à l’oreille', proof: 'Gratuit · Sans compte · Analyse sur votre appareil',
  firstLine: 'Votre première ligne ici', nextLine: 'Puis la ligne suivante ici', hint: 'Copiez. Collez. Explorez.', example: 'Une progression familière', exampleKey: 'Sol majeur', question: 'Que change le passage de C à Cm ?', chordLabel: 'Explorer un accord',
  roles: ['I · repos', 'III · extérieur', 'IV · départ', 'iv · emprunt'],
  answers: [
    ['G est l’accord de repos.', 'Dans cette lecture en sol majeur, G contient sol, si et ré. La progression y revient après Cm.'],
    ['B ajoute une note hors de sol majeur.', 'B majeur contient ré♯. Il peut annoncer Em, mais c’est C qui suit ici. La destination possible et l’accord suivant sont distincts.'],
    ['C est l’accord majeur du IVe degré.', 'C contient do, mi et sol. Dans Cm, la fondamentale et la quinte restent les mêmes ; mi devient mi♭.'],
    ['Cm ne change qu’une note.', 'C contient mi ; Cm contient mi♭. Ce mi♭ peut encore descendre d’un demi-ton vers ré au retour de G. Comparez les deux versions.'],
  ], benefits: ['Trouver la tonalité', 'Comprendre chaque accord', 'Explorer le clavier et le manche'], more: 'Commencez par un morceau connu',
}

const es: HomeCopy = {
  kicker: 'Analizador gratuito de progresiones de acordes', title: 'Ya conoces los acordes.', titleEnd: 'Ahora entiende la canción.',
  lead: 'Pega tu hoja de acordes tal como está. Encuentra la tonalidad, descubre qué hace cada acorde y explora los cambios que dan carácter a la progresión.',
  paste: 'Pegar tu hoja de acordes', explore: 'Explorar este ejemplo', browse: 'Explorar canciones', learn: 'Aprender de oído', proof: 'Gratis · Sin cuenta · Análisis en tu dispositivo',
  firstLine: 'Tu primera línea va aquí', nextLine: 'Y la siguiente línea aquí', hint: 'Copia. Pega. Empieza a explorar.', example: 'Una progresión conocida', exampleKey: 'Sol mayor', question: '¿Qué cambia cuando C pasa a Cm?', chordLabel: 'Explorar un acorde',
  roles: ['I · reposo', 'III · externo', 'IV · salida', 'iv · prestado'],
  answers: [
    ['G es el acorde de reposo.', 'En esta lectura en sol mayor, G contiene sol, si y re. La progresión vuelve a él después de Cm.'],
    ['B añade una nota ajena a sol mayor.', 'B mayor contiene re♯. Puede sugerir un movimiento a Em, pero aquí sigue C. El destino posible y el acorde siguiente son cosas distintas.'],
    ['C es el acorde mayor del IV grado.', 'C contiene do, mi y sol. En Cm, la fundamental y la quinta se mantienen, mientras mi pasa a mi♭.'],
    ['Cm cambia una sola nota.', 'C tiene mi; Cm tiene mi♭. Ese mi♭ puede bajar otro semitono hasta re cuando vuelve G. Compara las dos versiones.'],
  ], benefits: ['Encuentra la tonalidad', 'Entiende cada acorde', 'Explora el piano y el diapasón'], more: 'Empieza con una canción que conoces',
}

const pt: HomeCopy = {
  kicker: 'Analisador gratuito de progressões de acordes', title: 'Você conhece os acordes.', titleEnd: 'Agora entenda a música.',
  lead: 'Cole sua cifra como ela está. Encontre o tom, veja o papel de cada acorde e explore as mudanças que dão personalidade à progressão.',
  paste: 'Colar sua cifra', explore: 'Explorar este exemplo', browse: 'Explorar músicas', learn: 'Aprender de ouvido', proof: 'Grátis · Sem conta · Análise no seu dispositivo',
  firstLine: 'Sua primeira linha aqui', nextLine: 'E a próxima linha aqui', hint: 'Copie. Cole. Comece a explorar.', example: 'Uma progressão conhecida', exampleKey: 'Sol maior', question: 'O que muda quando C vira Cm?', chordLabel: 'Explorar um acorde',
  roles: ['I · repouso', 'III · externo', 'IV · saída', 'iv · emprestado'],
  answers: [
    ['G é o acorde de repouso.', 'Nesta leitura em sol maior, G contém sol, si e ré. A progressão volta a ele depois de Cm.'],
    ['B acrescenta uma nota fora de sol maior.', 'B maior contém ré♯. Pode sugerir uma ida a Em, mas aqui vem C. O destino possível e o próximo acorde são coisas diferentes.'],
    ['C é o acorde maior do IV grau.', 'C contém dó, mi e sol. Em Cm, a fundamental e a quinta continuam iguais, enquanto mi vira mi♭.'],
    ['Cm muda só uma nota.', 'C tem mi; Cm tem mi♭. Esse mi♭ pode descer mais um semitom até ré quando G volta. Compare as duas versões.'],
  ], benefits: ['Encontre o tom', 'Entenda cada acorde', 'Explore o piano e o braço da guitarra'], more: 'Comece com uma música que você conhece',
}

const ja: HomeCopy = {
  kicker: '無料のコード進行アナライザー', title: 'コードはわかる。', titleEnd: '次は、曲のしくみを。',
  lead: 'コード譜をそのまま貼り付けてください。キーや各コードの役割を確認し、進行に表情を与える変化を探れます。',
  paste: 'コード譜を貼り付ける', explore: 'この例を詳しく見る', browse: '曲を探す', learn: '耳で学ぶ', proof: '無料 · アカウント不要 · 端末内で解析',
  firstLine: 'ここに曲の最初の行', nextLine: 'ここにその次の行', hint: 'コピーして、貼り付けて、探ってみよう。', example: 'よくあるコード進行', exampleKey: 'ト長調', question: 'CがCmになると、何が変わる？', chordLabel: 'コードを詳しく見る',
  roles: ['I · 帰着点', 'III · キー外', 'IV · 展開', 'iv · 借用'],
  answers: [
    ['Gが帰着点です。', 'ト長調として読むと、Gの構成音はソ・シ・レです。Cmのあとに、このコードへ戻ります。'],
    ['Bがキー外の音を加えます。', 'Bメジャーはレ♯を含み、Emへの動きを示唆できますが、ここではCが続きます。予想される行き先と実際の次のコードは別です。'],
    ['CはIV度のメジャーコードです。', 'Cの構成音はド・ミ・ソです。Cmと比べるとルートと5度は同じで、ミがミ♭に変わります。'],
    ['Cmでは、ひとつの音が変わります。', 'Cのミが、Cmではミ♭になります。Gへ戻るとき、このミ♭からさらに半音下のレへ進めます。両方の進行を比べてみてください。'],
  ], benefits: ['キーを見つける', 'コードの役割を知る', '鍵盤と指板で確かめる'], more: '知っている曲から始める',
}

const copy: Record<Locale, HomeCopy> = { en, fr, es, pt, ja }
export const homeCopy = (locale: Locale): HomeCopy => copy[locale]
