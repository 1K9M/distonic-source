/**
 * Where a visit came from, as one word (D494): a search engine, ChatGPT,
 * Claude, Perplexity, one of the launch-week places (phase 93: Reddit,
 * Hacker News, YouTube, Product Hunt, AlternativeTo), or somewhere else. Read from the referrer's host and
 * a `utm_source` the assistants add to their links — never the URL, the
 * path or the query it carried, and nothing at all for a visit from
 * distonic.app itself or with no referrer.
 */

export const ARRIVALS = ['search', 'chatgpt', 'claude', 'perplexity', 'reddit', 'hn', 'youtube', 'producthunt', 'alternativeto', 'other'] as const
export type Arrival = (typeof ARRIVALS)[number]

const SEARCH = /(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|search\.yahoo\.com|yahoo\.co\.jp|ecosia\.org|qwant\.com|search\.brave\.com|yandex\.[a-z.]+|baidu\.com|naver\.com|startpage\.com|kagi\.com)$/

const PLACES: [Arrival, string[], string[]][] = [
  ['reddit', ['reddit.com', 'redd.it'], ['reddit']],
  ['hn', ['news.ycombinator.com'], ['hn', 'hackernews', 'ycombinator']],
  ['youtube', ['youtube.com', 'youtu.be'], ['youtube']],
  ['producthunt', ['producthunt.com'], ['producthunt']],
  ['alternativeto', ['alternativeto.net'], ['alternativeto']],
]

/** The host of an absolute address, by pattern: this directory builds no URLs (guardrails.test.ts). */
function hostOf(url: string): string | null {
  const m = /^[a-z][a-z0-9+.-]*:\/\/(?:[^@/?#]*@)?([^/?#:]+)/i.exec(url)
  return m ? m[1].toLowerCase() : null
}

export function arrivalFrom(referrer: string, search: string, ownHost = 'distonic.app'): Arrival | null {
  let utm = ''
  try {
    utm = (new URLSearchParams(search).get('utm_source') ?? '').toLowerCase()
  } catch {
    utm = ''
  }
  const host = referrer ? hostOf(referrer) : null
  const from = (h: string) => host === h || (host?.endsWith(`.${h}`) ?? false) || utm === h || utm.startsWith(`${h.split('.')[0]}`)
  if (from('chatgpt.com') || from('openai.com')) return 'chatgpt'
  if (from('claude.ai')) return 'claude'
  if (from('perplexity.ai')) return 'perplexity'
  // Phase 93 (launch week): the places the owner posts, by host or by the utm_source on the posted link.
  for (const [word, hosts, utms] of PLACES) {
    if (hosts.some((h) => host === h || (host?.endsWith(`.${h}`) ?? false)) || utms.includes(utm)) return word
  }
  if (host === null || host === ownHost || host.endsWith(`.${ownHost}`)) return null
  if (SEARCH.test(host)) return 'search'
  return 'other'
}
