import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SongLibrary } from './SongLibrary'

/*
  Stage A: sync is built and hidden. With the flag off — production — the
  library panel has no Sync section, no sentence about syncing, nothing to
  turn on. Its own test file runs with the flag on; this one turns it off.
*/
vi.mock('../lib/flags', () => ({ SYNC_ENABLED: false }))

afterEach(cleanup)

describe('with sync hidden', () => {
  it('the library panel shows the songs and the file tools, and not a word about sync', async () => {
    const user = userEvent.setup()
    render(
      <SongLibrary songs={[{ id: 'a', title: 'A', sheet: 'Am F', savedAt: 1 }]} currentId={null} onOpen={() => {}} onDelete={() => {}} onRename={() => {}} onImported={() => {}} />,
    )
    await user.click(screen.getByRole('button', { name: /library/i }))
    expect(screen.getByText('Library file')).toBeTruthy()
    expect(screen.queryByText('Sync')).toBeNull()
    expect(document.body.textContent).not.toMatch(/sync/i)
    expect(screen.queryByRole('link', { name: /turn on sync/i })).toBeNull()
  })
})
