import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LanguageMenu } from './LanguageMenu'
import { setLocale } from '../lib/i18n/useLocale'

/*
  These moved here with the control itself. They used to live in ViewMenu.test,
  where the language picker sat among layout and colour — grouped as "how
  things look", which it is not: the others change how the same information is
  drawn, this one changes what language the app is written in.
*/

function openMenu() {
  render(<LanguageMenu />)
  fireEvent.click(screen.getByRole('button', { expanded: false }))
}

afterEach(() => {
  cleanup()
  setLocale('en')
})

describe('the language control', () => {
  it('names itself in the language currently chosen', () => {
    // Someone who cannot read the current language must still find the way out
    // of it, so the trigger shows 日本語 rather than the word "language".
    setLocale('ja')
    render(<LanguageMenu />)
    expect(screen.getByRole('button', { expanded: false }).textContent).toContain('日本語')
  })

  it('offers every language, each written in its own name', () => {
    openMenu()
    for (const name of ['English', 'Español', 'Português', '日本語', 'Français'])
      expect(screen.getByRole('button', { name })).toBeTruthy()
  })

  it('changes the interface when a language is picked', () => {
    openMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Español' }))
    // The trigger now names the new language, in the new language.
    expect(screen.getByRole('button', { expanded: false }).textContent).toContain('Español')
  })

  it('tells the page which language it is in, for screen readers', () => {
    openMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Français' }))
    expect(document.documentElement.lang).toBe('fr')
  })

  it('marks the chosen language as pressed, and only that one', () => {
    openMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Português' }))
    fireEvent.click(screen.getByRole('button', { expanded: false }))
    const pressed = ['English', 'Español', 'Português', '日本語', 'Français'].filter(
      (n) => screen.getByRole('button', { name: n }).getAttribute('aria-pressed') === 'true',
    )
    expect(pressed).toEqual(['Português'])
  })

  it('closes once a language is chosen', () => {
    // A menu that stays open after the one thing it does is a menu you dismiss.
    openMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Español' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
