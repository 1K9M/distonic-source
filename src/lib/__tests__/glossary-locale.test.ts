import { describe, expect, it } from 'vitest'
import { segment } from '../glossary'

/**
 * A matched term must carry its definition in every language.
 *
 * `segment` found the term with the locale's own pattern and then looked the
 * definition up in the English book, so in the four other languages a
 * glossary word matched, came back with no entry, and rendered as plain text:
 * no underline, no tooltip, and nothing failed.
 */
const entryFor = (text: string, locale: Parameters<typeof segment>[1], word: string) =>
  segment(text, locale).find((s) => s.text.toLowerCase() === word)?.entry

describe('glossary in the reader’s language', () => {
  it.each([
    ['es', 'Vuelve a la tónica.', 'tónica'],
    ['pt', 'Volta para a tônica.', 'tônica'],
    ['fr', 'Retour à la tonique.', 'tonique'],
    ['ja', 'トニックに戻ります。', 'トニック'],
  ] as const)('%s: a matched term has its definition', (locale, text, word) => {
    expect(entryFor(text, locale, word)?.term.toLowerCase()).toBe(word)
  })

  it('a term ending in an accented letter still matches', () => {
    // ASCII `\b` sees no boundary between "ô" and a space, so "pivô" never matched.
    expect(entryFor('É o acorde pivô da modulação.', 'pt', 'pivô')).toBeDefined()
  })

  it('a term is not matched inside a longer word', () => {
    expect(segment('Un color predominante.', 'es').every((s) => !s.entry)).toBe(true)
  })

  it('English is unchanged', () => {
    expect(entryFor('It falls to the tonic.', 'en', 'tonic')?.term).toBe('tonic')
  })
})
