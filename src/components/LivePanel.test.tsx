import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { chromeFor } from '../lib/i18n/chrome'
import { setLocale } from '../lib/i18n/useLocale'
import { LivePanel } from './PublishDialog'
import { ShareExtrasContext, type ShareExtras } from './shareExtras'

const t = chromeFor('en')
beforeEach(() => setLocale('en'))
afterEach(cleanup)

const PAGE = 'https://distonic.app/g/k7Qx2pAb'
const mount = (extras: ShareExtras) =>
  render(
    <ShareExtrasContext.Provider value={extras}>
      <LivePanel url={PAGE} title="A song" />
    </ShareExtrasContext.Provider>,
  )

/*
  D493 on the gallery path — the one Share takes on the live site: the page's
  link opens on the flight, everywhere the panel hands it out, and the reel
  goes with that same link.
*/
describe('the gallery share panel with a flight', () => {
  it('hands out the link with its flight: the address, and every share button', () => {
    mount({ flight: { format: 'square', bpm: 120 } })
    const want = `${PAGE}?flight=square&bpm=120`
    expect((screen.getByLabelText('URL') as HTMLInputElement).value).toBe(want)
    for (const a of document.querySelectorAll<HTMLAnchorElement>('[data-share-intent]')) expect(decodeURIComponent(a.href), a.dataset.shareIntent).toContain(want)
    expect(screen.queryByText(t.shareVideoSub)).toBeNull()
  })

  it('is the plain page link without one', () => {
    mount({})
    expect((screen.getByLabelText('URL') as HTMLInputElement).value).toBe(PAGE)
  })

  it('offers the reel, which goes with the page’s link', async () => {
    const user = userEvent.setup()
    const file = new File(['x'], 'a-song-distonic.mp4', { type: 'video/mp4' })
    const share = vi.fn(async () => 'shared' as const)
    mount({ flight: { format: 'portrait', bpm: 90 }, reel: { make: vi.fn(async () => ({ ok: true as const, file, seconds: 12 })), share } })
    await user.click(screen.getByText(t.shareVideoSub))
    await user.click(await screen.findByRole('button', { name: new RegExp(t.shareVideoReady, 'i') }))
    expect(share).toHaveBeenCalledWith(file, `${PAGE}?flight=portrait&bpm=90`)
  })
})
