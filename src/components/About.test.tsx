import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { chromeFor } from '../lib/i18n/chrome'
import { LOCALES } from '../lib/i18n/locale'
import { setLocale } from '../lib/i18n/useLocale'
import { About } from './About'

/*
  A public site's About page: the four statements the owner set, plus
  Privacy and Terms (Stage A). The privacy paragraph has to name the exact
  policy and a contact, in every language, and must not mention invites,
  plans or sync — none of which exist for the public.
*/
afterEach(cleanup)

describe('the About page', () => {
  it('states the policy exactly and gives a contact, in English', () => {
    setLocale('en')
    render(<About onClose={() => {}} />)
    const text = document.body.textContent ?? ''
    expect(screen.getByRole('heading', { name: 'Privacy' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Terms' })).toBeTruthy()
    expect(text).toContain("connect-src ’self’")
    expect(text).toContain('contact@example.invalid')
    expect(text).toContain('90 days')
    expect(text).toContain('30 days')
    expect(text).toMatch(/as is/)
    expect(text).not.toMatch(/invite|plan|payment|sync/i)
  })

  it('does so in every language', () => {
    for (const locale of LOCALES) {
      const t = chromeFor(locale)
      expect(t.aboutPrivacyBody, locale).toContain("connect-src ’self’")
      expect(t.aboutPrivacyBody, locale).toContain('contact@example.invalid')
      expect(t.aboutPrivacyBody, locale).toMatch(/90/)
      expect(t.aboutPrivacyBody, locale).toMatch(/30/)
      expect(t.aboutPrivacyBody + t.aboutTermsBody + t.landingBlurb, locale).not.toMatch(/invite|sync|plan\b/i)
    }
  })
})

describe('the About page and the donation link (D398)', () => {
  afterEach(() => vi.unstubAllEnvs())
  const LINK = 'https://donate.stripe.com/test_7sI5nV0Yv8vM'

  it('says nothing about donating when no link is set', () => {
    vi.stubEnv('VITE_DONATE_URL', '')
    for (const locale of LOCALES) {
      setLocale(locale)
      render(<About onClose={() => {}} />)
      const t = chromeFor(locale)
      const text = document.body.textContent ?? ''
      expect(document.querySelector('[data-donate]'), locale).toBeNull()
      expect(document.querySelectorAll('a:not([data-about-page])').length, locale).toBe(0)
      expect(text, locale).not.toContain(t.aboutDonateTitle)
      expect(text, locale).not.toContain(t.aboutPrivacyDonate)
      expect(text, locale).not.toMatch(/stripe/i)
      cleanup()
    }
  })

  it('treats a link that is not Stripe’s as no link at all', () => {
    for (const bad of ['http://buy.stripe.com/test_7sI5', 'https://buy.stripe.com.evil.example/x', 'javascript:alert(1)', 'https://paypal.me/someone']) {
      vi.stubEnv('VITE_DONATE_URL', bad)
      render(<About onClose={() => {}} />)
      expect(document.querySelector('[data-donate]'), bad).toBeNull()
      expect(document.querySelectorAll('a:not([data-about-page])').length, bad).toBe(0)
      cleanup()
    }
  })

  it('when set, shows one outbound link and the privacy sentence, in every language', () => {
    vi.stubEnv('VITE_DONATE_URL', LINK)
    for (const locale of LOCALES) {
      setLocale(locale)
      render(<About onClose={() => {}} />)
      const t = chromeFor(locale)
      const links = Array.from(document.querySelectorAll('a:not([data-about-page])'))
      expect(links.length, locale).toBe(1)
      const a = links[0]
      expect(a.getAttribute('href')).toBe(LINK)
      expect(a.getAttribute('target')).toBe('_blank')
      expect(a.getAttribute('rel')).toBe('noopener noreferrer')
      expect(a.textContent, locale).toContain(t.donate)
      expect(screen.getByRole('heading', { name: t.aboutDonateTitle })).toBeTruthy()
      // The privacy statement is unchanged and gains exactly one sentence.
      const privacy = screen.getByRole('heading', { name: t.aboutPrivacyTitle }).nextElementSibling?.textContent
      expect(privacy, locale).toBe(`${t.aboutPrivacyBody} ${t.aboutPrivacyDonate}`)
      cleanup()
    }
  })

  it('names no amount and no currency, and says free, no ads, no account, in every language', () => {
    const says: Record<string, RegExp> = {
      en: /free.*no ads.*no account/i,
      es: /gratis.*sin anuncios.*sin cuentas/i,
      pt: /gratuito.*sem anúncios.*sem cadastro/i,
      fr: /gratuit.*sans publicité.*sans compte/i,
      ja: /無料.*広告.*アカウント/,
    }
    for (const locale of LOCALES) {
      const t = chromeFor(locale)
      const copy = t.donate + t.aboutDonateTitle + t.aboutDonateBody + t.aboutPrivacyDonate
      expect(copy, locale).not.toMatch(/[$€£¥]|\bUSD\b|\bEUR\b|\d/)
      expect(t.aboutDonateBody, locale).toMatch(says[locale])
      expect(t.aboutPrivacyDonate, locale).toMatch(/Stripe/)
    }
  })
})
