/**
 * /learn and /learn/<id> (phase 75): a light header, then the map or one
 * concept page. Server-rendered HTML for crawlers sits in the shell's
 * root before this mounts (server/learn.mjs); this replaces it.
 */

import { LanguageMenu } from '../components/LanguageMenu'
import { Mark } from '../components/Mark'
import { ACCENT } from '../components/SongBar'
import { flag } from '../lib/flags'
import { Menu, MenuItem, MenuSeparator } from '../components/Menu'
import { useLocale } from '../lib/i18n/useLocale'
import { learnStrings } from '../lib/i18n/learn'
import { CONCEPTS } from '../lib/learn/concepts'
import { conceptFromPath } from '../lib/learn/route'
import { ConceptPage } from './ConceptPage'
import { LearnMap } from './LearnMap'


export function LearnShell({ pathname }: { pathname: string }) {
  const { locale, t } = useLocale()
  const s = learnStrings(locale)
  const id = conceptFromPath(pathname)
  // The song view locks body scrolling (index.css); these are long pages, so they scroll inside their own box.
  return (
    <div className="flex h-full flex-col overflow-y-auto bg-[#07080b] text-[#c3cad8]" data-learn-scroll>
      <header className="border-b border-[#1e232e]" data-header-row="learn">
        <div className="mx-auto flex max-w-[960px] items-center gap-3 px-4 py-2 sm:px-6">
          <a href="/" className="flex items-center gap-2" aria-label="Distonic">
            <Mark />
            <span className="text-[15px] font-semibold tracking-tight text-[#e6ebf5]">Distonic.</span>
          </a>
          <a href="/g" className="hidden min-h-[44px] items-center text-[13px] text-[#8b93a6] hover:text-[#e6ebf5] sm:flex sm:min-h-[32px]">
            {t.gallery}
          </a>
          <a href="/learn" className="hidden min-h-[44px] items-center text-[13px] text-[#e6ebf5] sm:flex sm:min-h-[32px]" aria-current={id ? undefined : 'page'}>
            {s.learn}
          </a>
          <a href="/" className={`flex min-h-[44px] items-center gap-1.5 rounded px-3 text-[13px] sm:min-h-[32px] ${flag('ui.accent-new-song') ? ACCENT : 'bg-[#3ddc97] font-semibold text-[#07080b] hover:bg-[#5fe5ab]'}`} data-new-song>
            <span aria-hidden>+</span>
            {t.newSong}
          </a>
          <div className="ml-auto">
            <Menu label={t.menu} ariaLabel={t.menu} align="right" icon={<span aria-hidden className="text-[15px]">≡</span>}>
              <div className="sm:hidden">
                <MenuItem href="/g">{t.gallery}</MenuItem>
                <MenuItem href="/learn">{s.learn}</MenuItem>
                <MenuSeparator />
              </div>
              <LanguageMenu asMenuItems />
            </Menu>
          </div>
        </div>
      </header>
      {id ? <ConceptPage concept={CONCEPTS[id]} /> : <LearnMap />}
      <footer className="mt-auto border-t border-[#1e232e] px-4 py-4 text-[12px] text-[#4c5567] sm:px-6" data-learn-footer>
        <a href="/" className="hover:text-[#e6ebf5]">Distonic</a> · <a href="/g" className="hover:text-[#e6ebf5]">{t.gallery}</a> · <a href="/learn" className="hover:text-[#e6ebf5]">{s.learn}</a>
      </footer>
    </div>
  )
}
