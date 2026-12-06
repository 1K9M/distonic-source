import { createContext, useContext } from 'react'
import type { SharedFlight } from '../lib/share'
import type { ReelHooks } from './VideoShareRow'

/**
 * What a gallery share panel adds to its link (D493), from the app to the
 * panel wherever it is shown — after publishing, or Share on a published
 * song: the flight the link opens on, and the reel's hooks when a video can
 * be made. Empty: the panel is what it was.
 */
export interface ShareExtras {
  flight?: SharedFlight
  reel?: ReelHooks
}

export const ShareExtrasContext = createContext<ShareExtras>({})
export const useShareExtras = (): ShareExtras => useContext(ShareExtrasContext)
