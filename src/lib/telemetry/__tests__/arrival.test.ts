import { describe, expect, it } from 'vitest'
import { arrivalFrom } from '../arrival'
import { shapeEvent } from '../events'

describe('where a visit came from (D494)', () => {
  it('is one word from a closed list, from the referrer host or an assistant\'s utm_source', () => {
    expect(arrivalFrom('https://www.google.com/', '')).toBe('search')
    expect(arrivalFrom('https://www.google.co.uk/', '')).toBe('search')
    expect(arrivalFrom('https://duckduckgo.com/', '')).toBe('search')
    expect(arrivalFrom('https://chatgpt.com/', '')).toBe('chatgpt')
    expect(arrivalFrom('', '?utm_source=chatgpt.com')).toBe('chatgpt')
    expect(arrivalFrom('https://claude.ai/', '')).toBe('claude')
    expect(arrivalFrom('https://www.perplexity.ai/', '')).toBe('perplexity')
    expect(arrivalFrom('https://www.example.org/a-blog', '')).toBe('other')
  })

  it('knows the launch-week places (phase 93), by host or by the utm_source on a posted link', () => {
    expect(arrivalFrom('https://www.reddit.com/r/guitar/comments/x', '')).toBe('reddit')
    expect(arrivalFrom('https://old.reddit.com/', '')).toBe('reddit')
    expect(arrivalFrom('', '?utm_source=reddit')).toBe('reddit')
    expect(arrivalFrom('https://news.ycombinator.com/item?id=1', '')).toBe('hn')
    expect(arrivalFrom('', '?utm_source=hn')).toBe('hn')
    expect(arrivalFrom('https://ycombinator.com/', '')).toBe('other')
    expect(arrivalFrom('https://m.youtube.com/', '')).toBe('youtube')
    expect(arrivalFrom('https://youtu.be/', '')).toBe('youtube')
    expect(arrivalFrom('https://www.producthunt.com/posts/distonic', '')).toBe('producthunt')
    expect(arrivalFrom('https://alternativeto.net/software/hooktheory/', '')).toBe('alternativeto')
    expect(arrivalFrom('https://notreddit.com/', '')).toBe('other')
    // The utm_source wins over a referrer the client stripped down to its own host.
    expect(arrivalFrom('https://distonic.app/', '?utm_source=youtube')).toBe('youtube')
    expect(shapeEvent({ kind: 'event', name: 'arrive', detail: 'hn' })).toEqual({ name: 'arrive', detail: 'hn' })
  })

  it('says nothing for a direct visit or one from inside, and nothing it reads leaves as more than the word', () => {
    expect(arrivalFrom('', '')).toBeNull()
    expect(arrivalFrom('https://distonic.app/learn', '')).toBeNull()
    expect(arrivalFrom('not a url', '')).toBeNull()
    expect(arrivalFrom('https://notgoogle.com.evil.example/', '')).toBe('other')
    // The server keeps the name and the word, and refuses anything else.
    expect(shapeEvent({ kind: 'event', name: 'arrive', detail: 'claude' })).toEqual({ name: 'arrive', detail: 'claude' })
    expect(shapeEvent({ kind: 'event', name: 'arrive', detail: 'https://www.google.com/search?q=x' })).toBeNull()
    expect(shapeEvent({ kind: 'event', name: 'arrive', detail: 'search', referrer: 'x' })).toBeNull()
  })
})
