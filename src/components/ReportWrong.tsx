import { useState } from 'react'
import { useLocale } from '../lib/i18n/useLocale'
import { asFixture, buildReport } from '../lib/report'
import { type Profile, sendWrongReport } from '../lib/telemetry/report'
import type { AnalysedChord } from '../lib/analysis'
import type { SongKeys } from '../lib/key'

/**
 * "Wrong?" — next to the key, because that is what is usually wrong.
 *
 * Key detection agrees with the annotation on about three quarters of songs,
 * which means a quarter of the time the reader is looking at a confident,
 * colour-coded, fully-explained analysis of the wrong key. The app should be
 * easy to contradict.
 *
 * It builds a report and shows it in full first: chord symbols, the detected
 * key, the correction, and nothing else — a report you cannot read is one you
 * should not be asked to send. Three ways out: copy it, open it in mail, or
 * send it to distonic.app. Sending carries exactly what is shown. The one
 * thing that can add to it is a checkbox, off by default, that attaches the
 * sheet itself (ADR-013 as amended): the only way any sheet text ever leaves
 * this browser, and it is a box the person ticked.
 */
/**
 * Where a misdetection report goes when the reader chooses to send one.
 *
 * An alias, not a mailbox. It sits in a public page's source, so treat it as
 * published: if it ever attracts anything unwanted it can be revoked on its
 * own without changing an address anybody real depends on.
 */
const REPORTS_TO = 'reports@example.invalid'

export function ReportWrong({
  chords,
  keys,
  detectedLabel,
  sheet,
  profile,
  confidence,
  asRow = false,
}: {
  chords: AnalysedChord[]
  keys: SongKeys
  detectedLabel: string
  /** What is on screen, sent only with the box ticked. */
  sheet: string
  profile: Profile
  confidence: number | null
  /** Inside the key selector (header redesign): a full-width row reading "Correct key…" instead of the small "Wrong?" button. */
  asRow?: boolean
}) {
  const { t, locale } = useLocale()
  const [open, setOpen] = useState(false)
  const [correction, setCorrection] = useState('')
  const [copied, setCopied] = useState(false)
  const [withSheet, setWithSheet] = useState(false)
  /** What sending is doing (R11): nothing yet, in flight, done, or refused — with the correction kept for a retry. */
  const [sending, setSending] = useState<'idle' | 'pending' | 'sent' | 'failed'>('idle')
  const [attachmentDropped, setAttachmentDropped] = useState(false)

  if (chords.length === 0) return null

  /*
    Built only while the dialog is open. It was being rebuilt on every render
    of the key band — reconstructing the whole sheet and JSON-encoding it — to
    fill a `<pre>` that was not on screen. Cheap for eight chords and not for
    a four-minute song, and either way it is work nobody asked for.
  */
  const text = open
    ? asFixture(
        buildReport(chords, keys, detectedLabel, correction),
        `${new Date().toISOString().slice(0, 10)}-${detectedLabel.toLowerCase().replace(/\W+/g, '-')}`,
      )
    : ''

  /*
    A `mailto:` is not a network request: the browser hands the URL to whatever
    the reader's machine registered for mail and this page does nothing. So it
    costs the `connect-src 'none'` promise nothing, which is why it can exist
    at all — anything that actually sent the report would have to break that.

    The address is an iCloud alias, chosen for that rather than convenience: it
    is public the moment this page is, since anyone can read the source, and
    an alias can be turned off without touching a real mailbox. A
    permanent personal address here would have been a one-way decision made by
    a button.

    Copy stays the primary action, and not only out of caution: mail clients
    truncate long `mailto:` bodies without saying so, and a four-minute song
    makes a payload big enough for that to bite.
  */
  const mailto = open
    ? `mailto:${REPORTS_TO}?subject=${encodeURIComponent(`Distonic — ${detectedLabel}`)}&body=${encodeURIComponent(text)}`
    : ''

  const sendIt = async () => {
    if (sending === 'pending') return
    setSending('pending')
    const r = await sendWrongReport(
      { correction, chords: text, profile, key: `${keys.home.tonic} ${keys.home.mode}`, confidence, locale },
      sheet,
      withSheet,
    )
    setAttachmentDropped(withSheet && !r.attached)
    setSending(r.status)
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard needs permission and a secure context, and this app is also
      // served over plain http on the tailnet. Selecting the text still works.
      setCopied(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={t.reportTooltip}
        className={
          asRow
            ? 'w-full cursor-pointer rounded px-2 py-1.5 text-left text-[12.5px] text-[#c3cad8] transition-colors hover:bg-[#161a22] hover:text-[#ffb020]'
            : 'cursor-pointer rounded border border-[#1e232e] px-1.5 py-0.5 font-mono text-[9.5px] tracking-wider text-[#4c5567] uppercase transition-colors hover:border-[#ffb020] hover:text-[#ffb020]'
        }
      >
        {asRow ? t.correctKey : t.reportWrong}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[85] flex items-start justify-center overflow-y-auto bg-black/70 p-4 sm:p-8"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-label={t.reportDialog}
            className="w-full max-w-lg rounded border border-[#2b3243] bg-[#0d0f14] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-[15px] font-semibold text-[#e6ebf5]">
              {detectedLabel} — {t.reportQuestion}
            </h2>
            <p className="mt-1.5 text-[12px] leading-relaxed text-[#6b7488]">
              {t.reportHint}
            </p>

            <input
              value={correction}
              onChange={(e) => setCorrection(e.target.value)}
              placeholder={t.reportPlaceholder}
              aria-label={t.reportField}
              className="mt-3 w-full rounded border border-[#1e232e] bg-[#07080b] px-2.5 py-2 text-[13px] text-[#e6ebf5] outline-none focus:border-[#3ddc97]"
            />

            <p className="mt-4 font-mono text-[9.5px] tracking-[0.18em] text-[#4c5567] uppercase">
              {t.reportPayloadLabel}
            </p>
            {/*
              Shown, not summarised. The reader can see there are no words in
              it, which is the only way that claim is worth anything.
            */}
            <pre className="mt-1.5 max-h-52 overflow-auto rounded border border-[#1e232e] bg-[#07080b] p-2.5 font-mono text-[10.5px] leading-relaxed text-[#8b93a6]">
              {text}
            </pre>
            <p className="mt-1.5 text-[11px] leading-snug text-[#6b7488]">
              {t.reportChordsOnly}
            </p>

            {sending === 'failed' && (
              <p role="alert" className="mt-2 text-[11.5px] leading-snug text-[#ffb020]">{t.reportFailed}</p>
            )}
            {sending === 'sent' && attachmentDropped && (
              <p role="status" className="mt-2 text-[11.5px] leading-snug text-[#ffb020]">{t.reportSheetTooBig}</p>
            )}
            {/* Off by default, and the only way a sheet ever leaves this browser. */}
            <label className="mt-3 flex cursor-pointer items-start gap-2 text-[12px] leading-snug text-[#8b93a6]">
              <input
                type="checkbox"
                checked={withSheet}
                onChange={(e) => setWithSheet(e.target.checked)}
                className="mt-0.5 accent-[#3ddc97]"
              />
              <span>
                {t.reportWithSheet}
                <span className="block text-[11px] text-[#4c5567]">{t.reportWithSheetHint}</span>
              </span>
            </label>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void sendIt()}
                disabled={sending === 'pending'}
                aria-busy={sending === 'pending'}
                className={`cursor-pointer rounded border px-3 py-1.5 font-mono text-[10px] tracking-wider uppercase transition-colors ${
                  sending === 'failed'
                    ? 'border-[#ffb020] text-[#ffb020] hover:bg-[#ffb020]/10'
                    : 'border-[#3ddc97] text-[#3ddc97] hover:bg-[#3ddc97]/10 disabled:opacity-60'
                }`}
              >
                {sending === 'pending' ? t.reportSending : sending === 'sent' ? t.reportSent : sending === 'failed' ? t.reportRetry : t.reportSend}
              </button>
              <button
                type="button"
                onClick={copy}
                className="cursor-pointer rounded border border-[#1e232e] px-3 py-1.5 font-mono text-[10px] tracking-wider text-[#9aa4b8] uppercase transition-colors hover:border-[#3ddc97] hover:text-[#3ddc97]"
              >
                {copied ? t.reportCopied : t.reportCopy}
              </button>
              <a
                href={mailto}
                className="cursor-pointer rounded border border-[#1e232e] px-3 py-1.5 font-mono text-[10px] tracking-wider text-[#9aa4b8] uppercase transition-colors hover:border-[#3ddc97] hover:text-[#3ddc97]"
              >
                {t.reportEmail}
              </a>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="cursor-pointer rounded border border-[#1e232e] px-3 py-1.5 font-mono text-[10px] tracking-wider text-[#9aa4b8] uppercase hover:border-[#2b3243]"
              >
                {t.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
