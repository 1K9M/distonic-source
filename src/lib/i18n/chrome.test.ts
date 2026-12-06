import { describe, expect, it } from 'vitest'
import { chromeFor, PROSE_LOCALES, type Chrome } from './chrome'
import { LOCALES, LOCALE_NAMES } from './locale'
import { chordName, noteName, noteNames, usesSolfege } from './notes'

/*
  The failure mode of a translation catalogue is not a crash. It is a Spanish
  interface with four English words left in it, which nobody reports — they
  just close the tab. So these tests look for silence rather than errors.
*/

const KEYS = Object.keys(chromeFor('en')) as (keyof Chrome)[]

describe('the chrome catalogue', () => {
  it('says every word in every language', () => {
    for (const locale of LOCALES) {
      const c = chromeFor(locale)
      for (const key of KEYS) {
        expect(c[key], `${locale}.${key}`).toBeTruthy()
        expect(c[key].trim(), `${locale}.${key} is blank`).not.toBe('')
      }
    }
  })

  it('leaves no English behind in a language that is not English', () => {
    /*
      A spot check on the words most likely to survive a lazy pass, not a
      dictionary. `horizontal` and `vertical` are excluded because they are
      genuinely the same word in Spanish, Portuguese and French — an identical
      string there is a correct translation, not a missing one.
    */
    const telltale: (keyof Chrome)[] = [
      'save', 'library', 'view', 'language', 'close', 'cancel',
      'key', 'chord', 'tonic', 'dominant', 'summary', 'unnamed',
    ]
    for (const locale of LOCALES.filter((l) => l !== 'en')) {
      const c = chromeFor(locale)
      const en = chromeFor('en')
      for (const key of telltale)
        expect(c[key], `${locale}.${key} is still the English word`).not.toBe(en[key])
    }
  })

  it('names each language in its own language', () => {
    // Someone who needs this control cannot read the language it is written in.
    expect(LOCALE_NAMES.es).toBe('Español')
    expect(LOCALE_NAMES.ja).toBe('日本語')
    expect(LOCALE_NAMES.fr).toBe('Français')
  })

  it('is honest about which languages have translated explanations', () => {
    // If this ever claims a locale it has not got a composer for, the selector
    // stops warning and the reader is misled instead.
    for (const locale of PROSE_LOCALES) expect(LOCALES).toContain(locale)
    expect(PROSE_LOCALES).toContain('en')
  })

  it('falls back rather than throwing on a language it does not speak', () => {
    expect(chromeFor('de' as never).save).toBe('Save')
  })
})

describe('note names against chord symbols', () => {
  it('renames notes for a solfège reader', () => {
    expect(noteName('G', 'es')).toBe('Sol')
    expect(noteName('Bb', 'pt')).toBe('Si♭')
    expect(noteName('D', 'fr')).toBe('Ré')
  })

  it('leaves chord symbols alone in every language', () => {
    // The rule the whole module exists to protect: a sheet comes back as
    // written. `Am7` must never become `Lam7`.
    for (const locale of LOCALES)
      for (const symbol of ['Am7', 'F#m7b5', 'Csus4', 'G7', 'Bb', 'D7sus4'])
        if (!/^[A-G][b#]*$/.test(symbol)) expect(noteName(symbol, locale)).toBe(symbol)
  })

  it('leaves letters alone for a reader who uses letters', () => {
    expect(noteName('G', 'en')).toBe('G')
    // Japanese popular music writes notes and chords with letters.
    expect(noteName('F#', 'ja')).toBe('F#')
    expect(noteName('Bb', 'en')).toBe('Bb')
  })

  it('knows which languages read notes as letters', () => {
    // The switch every other function in this module asks before renaming
    // anything. Wrong here and a Japanese reader gets Spanish note names.
    expect(usesSolfege('en')).toBe(false)
    expect(usesSolfege('ja')).toBe(false)
    for (const locale of ['es', 'pt', 'fr'] as const)
      expect(usesSolfege(locale), locale).toBe(true)
  })

  it('renames a whole scale in one call', () => {
    expect(noteNames(['C', 'D', 'E', 'F', 'G', 'A', 'B'], 'es'))
      .toEqual(['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'])
    expect(noteNames(['C', 'D', 'E', 'F', 'G', 'A', 'B'], 'pt'))
      .toEqual(['Dó', 'Ré', 'Mi', 'Fá', 'Sol', 'Lá', 'Si'])
  })

  it('writes accidentals as symbols, doubled ones included', () => {
    // "Si bemol" would make every sentence longer for no gain; the symbol is
    // what appears on a chart in all of these languages.
    expect(noteName('Ebb', 'fr')).toBe('Mi♭♭')
    expect(noteName('C##', 'es')).toBe('Do♯♯')
    expect(noteName('F#', 'pt')).toBe('Fá♯')
  })

  it('passes through what is not a note at all', () => {
    expect(noteName('', 'es')).toBe('')
    expect(noteName('N.C.', 'es')).toBe('N.C.')
  })

  it('answers for every natural note in every locale', () => {
    for (const locale of LOCALES)
      for (const note of ['C', 'D', 'E', 'F', 'G', 'A', 'B'])
        expect(noteName(note, locale), `${locale} ${note}`).toMatch(/^[A-Za-zÀ-ÿ]+$/)
  })
})

describe('chord symbols in solfège', () => {
  it('renames only the root, leaving the quality alone', () => {
    expect(chordName('Am7', 'es', true)).toBe('Lam7')
    expect(chordName('F#m7b5', 'fr', true)).toBe('Fa#m7b5')
    expect(chordName('Csus4', 'pt', true)).toBe('Dósus4')
  })

  it('handles both halves of a slash chord', () => {
    expect(chordName('D/F#', 'fr', true)).toBe('Ré/Fa#')
  })

  it('is off unless asked for', () => {
    // The default has to stay letters: a player reading from a printed sheet
    // needs the app and the paper to say the same thing.
    expect(chordName('Am7', 'es', false)).toBe('Am7')
  })

  it('does nothing in a language that reads notes as letters', () => {
    expect(chordName('Am7', 'en', true)).toBe('Am7')
    expect(chordName('Am7', 'ja', true)).toBe('Am7')
  })
})
