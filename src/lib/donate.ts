/**
 * The donation link (D398, owner 2026-09-26): Distonic has no ads, keeps its
 * privacy claim, and is supported by donations through a Stripe Payment Link.
 *
 * One URL, set in one place: `VITE_DONATE_URL` in `harmony/.env.production`,
 * baked into the bundle by `vite build` (which `make cf-deploy` runs). A shell
 * variable of the same name overrides the file for a one-off build.
 *
 * Only a Stripe-hosted page counts: https://buy.stripe.com/… or
 * https://donate.stripe.com/…, test-mode `test_…` links included. Anything
 * else — empty, http, another host, a port, credentials, a fragment — is
 * treated as unset, and unset means nothing about donating appears anywhere.
 *
 * It is a plain outbound link. Nothing here fetches, prefetches or loads
 * anything from Stripe; the browser goes there only when someone clicks.
 */

const HOSTS = new Set(['buy.stripe.com', 'donate.stripe.com'])

/** The link if `raw` is a Stripe Payment Link, else null. Pure, for tests. */
export function validDonateUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const s = raw.trim()
  if (s === '' || /\s/.test(s)) return null
  let u: URL
  try {
    u = new URL(s)
  } catch {
    return null
  }
  if (u.protocol !== 'https:') return null
  // `host`, not `hostname`: a port makes it a different address.
  if (!HOSTS.has(u.host)) return null
  if (u.username || u.password || u.hash) return null
  // One path segment: the link's own id, e.g. /test_aEU5nV0Yv8vM or /aEU5nV0Yv8vM.
  if (!/^\/[A-Za-z0-9_-]+$/.test(u.pathname)) return null
  return u.href
}

/** The configured donation link, or null. Read at call time so tests can stub it. */
export function donateUrl(): string | null {
  return validDonateUrl(import.meta.env.VITE_DONATE_URL)
}
