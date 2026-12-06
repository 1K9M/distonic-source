import { describe, expect, it } from 'vitest'
import { NORMALISER_VERSION, canonicalChord, chordKeyOf, groupKeyOf, hasNoArtist, identityKey, normaliseSong, searchAlias, songKeyOf, songKeyV1 } from '../normalise'

/* Phase 82, P3: identity v2 is strict and Unicode-safe; the loose form is for search only. */

describe('identityKey (strict, every script)', () => {
  const same: [string, string | null, string, string | null][] = [
    ['Wonderwall', 'Oasis', 'wonderwall', 'OASIS'],
    ['Wonderwall', 'Oasis', '  Wonderwall  ', ' Oasis '],
    ['Hey  Jude', 'The Beatles', 'hey jude', 'the beatles'],
    ['Hey Jude!', 'The Beatles', 'Hey Jude', 'The Beatles.'],
    ['Ｃａｆé', 'Ｂand', 'Café', 'Band'], // full-width folds under NFKC
    ['ﾊﾞﾝﾄﾞ', 'x', 'バンド', 'x'], // half-width kana fold to full-width
    ['Straße', 'Rammstein', 'STRASSE', 'rammstein'], // full case fold
    ['夜に駆ける', 'YOASOBI', '夜に駆ける', 'yoasobi'],
    ['Café', 'x', 'Cafe\u0301', 'x'], // composed and decomposed é are one letter
    ['Song', null, 'Song', 'Unknown artist'],
    ['Song', '', 'Song', 'unknown'],
  ]
  it.each(same)('%s — %s is %s — %s', (t1, a1, t2, a2) => expect(identityKey(t1, a1)).toBe(identityKey(t2, a2)))

  const different: [string, string | null, string, string | null][] = [
    ['夜に駆ける', 'YOASOBI', '夜に駆ける', 'ヨルシカ'], // v1 folded both artists to nothing
    ['夜に駆ける', 'YOASOBI', '群青', 'YOASOBI'], // and both titles to nothing
    ['Beyoncé', 'x', 'Beyonce', 'x'], // diacritics are identity
    ['Hey Jude', 'The Beatles', 'Hey Jude', 'Beatles'], // articles are identity
    ['Creep', 'Radiohead', 'Creep (Acoustic)', 'Radiohead'], // qualifiers are identity
    ['Stay', 'Rihanna feat. Mikky Ekko', 'Stay', 'Rihanna'], // "feat." is identity
    ['Hotel California', 'Eagles', 'Hotel California - Live', 'Eagles'],
    ['Één', 'x', 'Een', 'x'],
    ['Ça plane pour moi', 'x', 'Ca plane pour moi', 'x'],
    ['사랑', 'x', '사람', 'x'],
    ['Любовь', 'x', 'Любов', 'x'],
    ['1999', 'Prince', '2000', 'Prince'],
  ]
  it.each(different)('%s — %s is not %s — %s', (t1, a1, t2, a2) => expect(identityKey(t1, a1)).not.toBe(identityKey(t2, a2)))

  it('keeps every script: the v1 reproduction', () => {
    expect(identityKey('夜に駆ける', 'YOASOBI')).toBe('夜に駆ける|yoasobi')
    expect(songKeyV1('夜に駆ける', 'YOASOBI')).toBe('|yoasobi') // the bug it replaces
    expect(identityKey('मेरा', 'x')).toBe('मेरा|x') // Devanagari vowel signs are marks, and kept
  })
  it('an empty title stays empty, so the caller can refuse it', () => {
    expect(identityKey('(!!!)', 'X')).toBe('|x')
    expect(identityKey('...', '')).toBe('|')
  })
  it('songKeyOf is identity v2', () => {
    expect(songKeyOf).toBe(identityKey)
    expect(NORMALISER_VERSION).toBe(2)
  })
})

describe('Unknown artist is a display fallback, not identity', () => {
  it('reads every spelling of "none" as none', () => {
    for (const a of [null, undefined, '', 'Unknown artist', 'UNKNOWN', 'Artiste inconnu', '不明なアーティスト']) expect(hasNoArtist(a)).toBe(true)
    expect(hasNoArtist('Unknown Mortal Orchestra')).toBe(false)
  })
  it('groups two artist-less charts with one title apart', () => {
    expect(groupKeyOf('Song', null, 'aaaaaaaa')).not.toBe(groupKeyOf('Song', 'Unknown artist', 'bbbbbbbb'))
    expect(groupKeyOf('Song', 'Band', 'aaaaaaaa')).toBe(groupKeyOf('song', 'band', 'bbbbbbbb'))
  })
})

describe('searchAlias (loose, search only)', () => {
  const cases: [string, boolean, string][] = [
    ['The Beatles', true, 'beatles'],
    ['The The', true, 'the'],
    ['The End', false, 'the end'],
    ['Beyoncé', true, 'beyonce'],
    ['Hey Jude (Remastered 2015)', false, 'hey jude'],
    ['Stay feat. Mikky Ekko', false, 'stay'],
    ['Rihanna ft. Mikky Ekko', true, 'rihanna'],
    ['Don’t Stop Me Now', false, 'dont stop me now'],
    ['AC/DC', true, 'ac dc'],
    ['Ｓｏｎｇ【Live】', false, 'song'],
    ['夜に駆ける', false, '夜に駆ける'],
    ['がっこう', false, 'がっこう'], // the dakuten survives: it is a letter here
    ['Sigur Rós', true, 'sigur ros'],
  ]
  it.each(cases)('%s (artist %s) → %s', (text, artist, want) => expect(searchAlias(text, { artist })).toBe(want))
})

describe('chordKey', () => {
  it('spells enharmonics one way, roots and bass notes', () => {
    expect(canonicalChord('A#m')).toBe('Bbm')
    expect(canonicalChord('Db')).toBe('C#')
    expect(canonicalChord('D#7')).toBe('Eb7')
    expect(canonicalChord('Gbmaj7')).toBe('F#maj7')
    expect(canonicalChord('Ab/Gb')).toBe('G#/F#')
    expect(canonicalChord('C/A#')).toBe('C/Bb')
  })
  it('folds quality aliases and keeps extensions', () => {
    expect(canonicalChord('Amin')).toBe('Am')
    expect(canonicalChord('A-')).toBe('Am')
    expect(canonicalChord('A-7')).toBe('Am7')
    expect(canonicalChord('CM7')).toBe('Cmaj7')
    expect(canonicalChord('CΔ7')).toBe('Cmaj7')
    expect(canonicalChord('C+')).toBe('Caug')
    expect(canonicalChord('Bo7')).toBe('Bdim7')
    expect(canonicalChord('Am7')).not.toBe(canonicalChord('Am'))
  })
  it('the same chart spelled differently is one key; an extension is another', () => {
    expect(chordKeyOf('[Verse 1]\nA#m   Db  Gb\n')).toBe(chordKeyOf('Verse 1:\nBbm C# F#'))
    expect(chordKeyOf('[Verse]\nAm7 F C G')).not.toBe(chordKeyOf('[Verse]\nAm F C G'))
    expect(chordKeyOf('verse1\nAm F')).toBe(chordKeyOf('[VERSE 1]\nAm F'))
  })
  it('keeps capo lines, bar lines and repeats — they change the chart', () => {
    expect(chordKeyOf('Capo 2\n[Verse]\nAm F')).not.toBe(chordKeyOf('[Verse]\nAm F'))
    expect(chordKeyOf('[Verse]\n| Am | F |')).not.toBe(chordKeyOf('[Verse]\nAm F'))
    expect(chordKeyOf('[Verse]\nAm F (2x)')).not.toBe(chordKeyOf('[Verse]\nAm F'))
  })
})

describe('normaliseSong', () => {
  it('returns the three keys, the fingerprint a hex sha256 of songKey + newline + chordKey', async () => {
    const r = await normaliseSong({ title: 'Wonderwall', artist: 'Oasis', chords: '[Verse 1]\nA#m F C G' })
    expect(r.songKey).toBe('wonderwall|oasis')
    expect(r.chordKey).toBe('verse 1\nBbm F C G')
    expect(r.fingerprint).toMatch(/^[0-9a-f]{64}$/)
    const again = await normaliseSong({ title: ' WONDERWALL', artist: 'oasis ', chords: 'Verse 1:\nBbm  F   C  G' })
    expect(again.fingerprint).toBe(r.fingerprint)
  })
  it('a bare chart key, extensions stripped, for the canonical rule', async () => {
    const a = await normaliseSong({ title: 'x', artist: '', chords: '[Verse]\nAm7 Fmaj7 C G' })
    const b = await normaliseSong({ title: 'x', artist: '', chords: '[Verse]\nAm F C G' })
    expect(a.chordKey).not.toBe(b.chordKey)
    expect(a.bareKey).toBe(b.bareKey)
  })
})
