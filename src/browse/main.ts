/**
 * The /g page's script (gallery cards): the covers, nothing else. The page
 * itself — search, sort, pages, the cards and their links — is the server's
 * HTML and works without this.
 */

import { bootCovers } from './covers'

const covers = bootCovers(document)
window.addEventListener('pagehide', (e) => {
  // Kept in the back/forward cache: just stop flying. Discarded: give the GPU back.
  if (e.persisted) covers.stop()
  else covers.destroy()
})
