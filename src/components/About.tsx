
/**
 * What this is, and what it is not.
 *
 * Four things, set by the owner on 2026-09-14 and kept to the letter: what it
 * does, that it hosts nothing, that it is affiliated with nobody, and that
 * what you paste is your responsibility. The privacy and sync sections that
 * used to sit here came out the same day; the sync page says what sync does
 * where sync is turned on.
 *
 * Stage A (2026-09-15) added two more, for a public site: Privacy — what is
 * sent, what is kept and for how long, the exact policy, where to write —
 * and Terms, one paragraph, as is. The old footer sentence lives inside
 * Terms now.
 *
 * D398 (owner, 2026-09-26): no ads; donations are how Distonic is supported.
 * When a Stripe Payment Link is set at build time (lib/donate.ts) a short
 * section says so, with the link, and Privacy gains one sentence about
 * where the card goes. Unset, the page is exactly what it was.
 */
import { donateUrl } from '../lib/donate'
import { useLocale } from '../lib/i18n/useLocale'

export function About({ onClose }: { onClose: () => void }) {
  const { t } = useLocale()
  const donate = donateUrl()
  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-black/70 p-4 sm:p-8"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label={t.aboutTitle}
        className="w-full max-w-2xl rounded border border-[#2b3243] bg-[#0d0f14] p-5 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-[20px] font-semibold text-[#e6ebf5]">{t.aboutTitle}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="cursor-pointer font-mono text-[11px] text-[#4c5567] hover:text-[#e6ebf5]"
          >
            ESC
          </button>
        </div>

        <p className="mt-3 text-[13.5px] leading-relaxed text-[#c3cad8]">
          {t.aboutIntro}
        </p>

        <Section title={t.aboutHostTitle}>
          {t.aboutHostBody1}
        </Section>

        <Section title={t.aboutAffilTitle}>
          {t.aboutAffilBody}
        </Section>

        {donate && (
          <div className="mt-4" data-donate>
            <h3 className="text-[13.5px] font-semibold text-[#3ddc97]">{t.aboutDonateTitle}</h3>
            <p className="mt-1 text-[13px] leading-relaxed text-[#8b93a6]">{t.aboutDonateBody}</p>
            <a
              href={donate}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2.5 inline-flex min-h-[44px] items-center gap-1.5 rounded border border-[#2b3243] px-3 text-[13px] font-medium text-[#e6ebf5] transition-colors hover:border-[#3ddc97] hover:text-[#3ddc97] sm:min-h-[34px]"
            >
              <span aria-hidden className="text-[#3ddc97]">♥</span>
              {t.donate}
              <span aria-hidden className="text-[11px] text-[#6b7488]">↗</span>
            </a>
          </div>
        )}

        <Section title={t.aboutPrivacyTitle}>
          {t.aboutPrivacyBody}
          {donate && <> {t.aboutPrivacyDonate}</>}
        </Section>

        <Section title={t.aboutTermsTitle}>
          {t.aboutTermsBody}
        </Section>

        <a href="/about" className="mt-5 inline-block text-[13px] text-[#3ddc97] hover:underline" data-about-page>
          {t.aboutPage}
        </a>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-4">
      <h3 className="text-[13.5px] font-semibold text-[#3ddc97]">{title}</h3>
      <p className="mt-1 text-[13px] leading-relaxed text-[#8b93a6]">{children}</p>
    </div>
  )
}
