import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { chromeFor } from '../lib/i18n/chrome'
import { setLocale } from '../lib/i18n/useLocale'
import { ShareDialog } from './ShareDialog'

const t = chromeFor('en')
beforeEach(() => setLocale('en'))
afterEach(cleanup)

function mount(over: Partial<Parameters<typeof ShareDialog>[0]> = {}) {
  const props = {
    open: true,
    onClose: vi.fn(),
    onPrivateLink: vi.fn(async () => 'copied' as const),
    onPublish: vi.fn(async () => ({ ok: true as const, id: 'abcdefgh', url: 'https://distonic.app/g/abcdefgh', existing: false })),
    initialTitle: 'Wonder Song',
    initialArtist: 'The Band',
    ...over,
  }
  render(<ShareDialog {...props} />)
  return props
}

describe('the share dialog (phase 71)', () => {
  it('offers two lines — private (chords + lyrics) and public (progression only) — and opens the public form only when chosen', async () => {
    const user = userEvent.setup()
    const props = mount({ initialTitle: '' })
    expect(screen.getByRole('dialog', { name: t.shareDialogTitle })).toBeTruthy()
    expect(screen.getByText(t.sharePrivateSub)).toBeTruthy()
    expect(screen.getByText(t.sharePublishSub)).toBeTruthy()
    expect(screen.queryByText(t.sharePublishConsent)).toBeNull()
    expect(screen.queryByLabelText(t.shareTitleLabel)).toBeNull()
    await user.click(screen.getByRole('button', { name: new RegExp(t.sharePrivate, 'i') }))
    expect(props.onPrivateLink).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: new RegExp(t.sharePublish, 'i') }))
    expect(screen.getByText(t.sharePublishConsent)).toBeTruthy()
    const publish = screen.getByRole('button', { name: new RegExp(`^${t.sharePublishButton}$`, 'i') }) as HTMLButtonElement
    expect(publish.disabled).toBe(true)
    await user.type(screen.getByLabelText(t.shareTitleLabel), 'Wonder Song')
    expect(publish.disabled).toBe(true) // D1: a title is not enough — the public-ness must be acknowledged
    await user.click(screen.getByRole('checkbox', { name: t.sharePublishConfirm }))
    expect(publish.disabled).toBe(false)
  })

  it('publishes with the title and artist typed, and shows the page with a copy button', async () => {
    const user = userEvent.setup()
    const props = mount()
    await user.click(screen.getByRole('button', { name: new RegExp(t.sharePublish, 'i') }))
    await user.click(screen.getByRole('checkbox', { name: t.sharePublishConfirm }))
    await user.click(screen.getByRole('button', { name: new RegExp(`^${t.sharePublishButton}$`, 'i') }))
    expect(props.onPublish).toHaveBeenCalledWith('Wonder Song', 'The Band')
    await waitFor(() => expect(screen.getByText(/distonic\.app\/g\/abcdefgh/)).toBeTruthy())
    expect(screen.getByRole('button', { name: new RegExp(t.copyLink, 'i') })).toBeTruthy()
  })

  it('shows the server\'s reason for a refusal and keeps what was typed', async () => {
    const user = userEvent.setup()
    mount({ onPublish: vi.fn(async () => ({ ok: false as const, reason: 'title' })) })
    await user.click(screen.getByRole('button', { name: new RegExp(t.sharePublish, 'i') }))
    await user.click(screen.getByRole('checkbox', { name: t.sharePublishConfirm }))
    await user.click(screen.getByRole('button', { name: new RegExp(`^${t.sharePublishButton}$`, 'i') }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe(t.galleryReasonTitle))
    expect((screen.getByLabelText(t.shareTitleLabel) as HTMLInputElement).value).toBe('Wonder Song')
  })

  it('says the chart was already there when the server answers with an existing id (phase 72)', async () => {
    const user = userEvent.setup()
    mount({ onPublish: vi.fn(async () => ({ ok: true as const, id: 'abcdefgh', url: 'https://distonic.app/g/abcdefgh', existing: true })) })
    await user.click(screen.getByRole('button', { name: new RegExp(t.sharePublish, 'i') }))
    await user.click(screen.getByRole('checkbox', { name: t.sharePublishConfirm }))
    await user.click(screen.getByRole('button', { name: new RegExp(`^${t.sharePublishButton}$`, 'i') }))
    await waitFor(() => expect(screen.getByText(t.galleryExisting)).toBeTruthy())
    expect(screen.getByText(/distonic\.app\/g\/abcdefgh/)).toBeTruthy()
  })

  it('closes on Escape and on the close button', async () => {
    const user = userEvent.setup()
    const props = mount()
    await user.keyboard('{Escape}')
    expect(props.onClose).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: new RegExp(`^${t.close}$`, 'i') }))
    expect(props.onClose).toHaveBeenCalledTimes(2)
  })
})

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

describe('video + link (flag flight.video, D493)', () => {
  const file = new File(['x'], 'song-distonic.mp4', { type: 'video/mp4' })
  const URL_ = 'https://distonic.app/s/k7Qx2pAb#key'
  const videoButton = () => screen.getByRole('button', { name: new RegExp(esc(t.shareVideo), 'i') })

  it('is not offered without its hooks', () => {
    mount()
    expect(screen.queryByText(t.shareVideoSub)).toBeNull()
  })

  it('makes the reel with progress, then the link, then shares both in a second tap', async () => {
    const user = userEvent.setup()
    let finish: (v: { ok: true; file: File; seconds: number }) => void = () => {}
    const make = vi.fn((onProgress: (d: number) => void) => {
      onProgress(0.42)
      return new Promise<{ ok: true; file: File; seconds: number }>((r) => (finish = r))
    })
    const link = vi.fn(async () => URL_)
    const share = vi.fn(async () => 'shared' as const)
    const props = mount({ video: { make, link, share } })
    await user.click(videoButton())
    expect(await screen.findByText('making the video… 42 %')).toBeTruthy()
    expect(link).not.toHaveBeenCalled() // a reel still being made leaves nothing on the server
    finish({ ok: true, file, seconds: 33.4 })
    const ready = await screen.findByRole('button', { name: new RegExp(t.shareVideoReady, 'i') })
    expect(link).toHaveBeenCalledTimes(1)
    expect(screen.getByText(/^33 s · MP4/)).toBeTruthy()
    expect(share).not.toHaveBeenCalled()
    await user.click(ready)
    expect(share).toHaveBeenCalledWith(file, URL_)
    expect(props.onClose).toHaveBeenCalled()
  })

  it('cancels a reel being made without making a link; says so when the browser cannot make one, it fails, or the song is too long to link', async () => {
    const user = userEvent.setup()
    let seen: AbortSignal | null = null
    const link = vi.fn(async () => URL_)
    const make = vi.fn((_: (d: number) => void, signal: AbortSignal) => {
      seen = signal
      return new Promise<never>(() => {})
    })
    mount({ video: { make, link, share: vi.fn() } })
    await user.click(videoButton())
    await user.click(await screen.findByRole('button', { name: t.shareVideoCancel }))
    expect(seen!.aborted).toBe(true)
    expect(link).not.toHaveBeenCalled()
    expect(videoButton()).toBeTruthy()
    cleanup()

    mount({ video: { make: vi.fn(async () => ({ ok: false as const, reason: 'unsupported' as const })), link, share: vi.fn() } })
    await user.click(videoButton())
    expect(((await screen.findByText(t.shareVideoUnsupported)).closest('button') as HTMLButtonElement).disabled).toBe(true)
    cleanup()

    mount({ video: { make: vi.fn(async () => ({ ok: false as const, reason: 'failed' as const })), link, share: vi.fn() } })
    await user.click(videoButton())
    expect(await screen.findByText(t.shareVideoFailed)).toBeTruthy()
    cleanup()

    mount({ video: { make: vi.fn(async () => ({ ok: true as const, file, seconds: 5 })), link: vi.fn(async () => null), share: vi.fn() } })
    await user.click(videoButton())
    expect(await screen.findByText(t.shareTooLong)).toBeTruthy()
  })

  it('says where the video went when the browser saved it instead of sharing', async () => {
    const user = userEvent.setup()
    mount({ video: { make: vi.fn(async () => ({ ok: true as const, file, seconds: 10 })), link: vi.fn(async () => URL_), share: vi.fn(async () => 'saved' as const) } })
    await user.click(videoButton())
    await user.click(await screen.findByRole('button', { name: new RegExp(t.shareVideoReady, 'i') }))
    expect(await screen.findByText(t.shareVideoSaved)).toBeTruthy()
  })
})
