import { useState } from 'react'
import { useLocale } from '../lib/i18n/useLocale'

export const ONBOARDING_DISMISSED = 'distonic.onboarding.dismissed'

export function onboardingDismissed(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_DISMISSED) === '1'
  } catch {
    // Private mode: the band shows every visit, which is the harmless failure.
    return false
  }
}

/**
 * One band, once, on the worked example (song-view remodel).
 *
 * What it replaces was three things at once — a tagline, an explanation of
 * what the page is, and a call to paste — spread over a banner that reappeared
 * on every visit and was never shown to anyone who had not already understood
 * it. A visitor who has dismissed it has understood it; a visitor looking at
 * their own song never needed it. So: 44 pixels, one sentence, one ×, and the
 * dismissal is remembered.
 */
export function Onboarding({ onDismiss }: { onDismiss?: () => void }) {
  const { t } = useLocale()
  const [gone, setGone] = useState(onboardingDismissed)
  if (gone) return null
  return (
    <div
      className="flex h-[44px] shrink-0 items-center justify-between gap-3 border-b border-[#7ad898]/25 bg-[#12261a] px-4 text-[12.5px] text-[#a7b0bd]"
      data-onboarding
    >
      {/*
        The app's own tagline and the one fact about what is on screen. Both
        strings already existed: the band is smaller, not newly worded.
      */}
      <span className="truncate">
        <span className="font-medium text-[#e6e9ee]">{t.tagline}</span>{' '}
        {/* On the green band, not on the page's own background: the caption
            grey that passes on #0b0e12 does not pass on #12261a. */}
        <span className="text-[#a7b0bd]">{t.landingExample}</span>
      </span>
      <button
        type="button"
        aria-label={t.dismiss}
        onClick={() => {
          try {
            localStorage.setItem(ONBOARDING_DISMISSED, '1')
          } catch {
            /* private mode: dismissed for this page load only */
          }
          setGone(true)
          onDismiss?.()
        }}
        className="shrink-0 cursor-pointer px-2 font-mono text-[13px] text-[#7b8593] hover:text-[#e6e9ee]"
      >
        {'✕'}
      </button>
    </div>
  )
}
