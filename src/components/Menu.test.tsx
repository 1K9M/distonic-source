import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Menu, MenuItem } from './Menu'

afterEach(cleanup)

describe('the menu primitive (header redesign)', () => {
  it('opens with Enter, closes with Escape, gives focus back, and keeps Escape to itself (R15)', async () => {
    const user = userEvent.setup()
    const outer = vi.fn()
    window.addEventListener('keydown', outer)
    try {
      render(
        <Menu label="Song">
          <MenuItem onClick={() => {}}>Edit chords</MenuItem>
          <MenuItem onClick={() => {}}>Rename</MenuItem>
        </Menu>,
      )
      const trigger = screen.getByRole('button', { name: /song/i })
      trigger.focus()
      await user.keyboard('{Enter}')
      expect(screen.getByRole('menu')).toBeTruthy()
      expect(document.activeElement?.textContent).toContain('Edit chords')
      await user.keyboard('{Escape}')
      expect(screen.queryByRole('menu')).toBeNull()
      expect(document.activeElement).toBe(trigger)
      // The app's window listener never saw an Escape it could act on.
      const escapes = outer.mock.calls.filter(([e]) => (e as KeyboardEvent).key === 'Escape')
      expect(escapes.every(([e]) => (e as KeyboardEvent).defaultPrevented)).toBe(true)
    } finally {
      window.removeEventListener('keydown', outer)
    }
  })

  it('traps Tab inside while open', async () => {
    const user = userEvent.setup()
    render(
      <>
        <button type="button">before</button>
        <Menu label="Song">
          <MenuItem onClick={() => {}}>One</MenuItem>
          <MenuItem onClick={() => {}}>Two</MenuItem>
        </Menu>
        <button type="button">after</button>
      </>,
    )
    await user.click(screen.getByRole('button', { name: /song/i }))
    expect(document.activeElement?.textContent).toBe('One')
    await user.tab()
    expect(document.activeElement?.textContent).toBe('Two')
    await user.tab()
    expect(document.activeElement?.textContent).toBe('One')
    await user.tab({ shift: true })
    expect(document.activeElement?.textContent).toBe('Two')
  })

  it('an item runs its action and closes the menu', async () => {
    const user = userEvent.setup()
    const act = vi.fn()
    render(
      <Menu label="Song">
        <MenuItem onClick={act}>Rename</MenuItem>
      </Menu>,
    )
    await user.click(screen.getByRole('button', { name: /song/i }))
    await user.click(screen.getByRole('menuitem', { name: /rename/i }))
    expect(act).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu')).toBeNull()
  })
})
