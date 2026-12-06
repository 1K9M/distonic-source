import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { LearnShell } from './learn/LearnShell.tsx'
import { isLearnPath } from './lib/learn/route.ts'
import { reportError, reportEvent } from './lib/telemetry/report'
import { watchForErrors } from './lib/telemetry/errors'
import { arrivalFrom } from './lib/telemetry/arrival'
import { flag } from './lib/flags'
import { RequestsPage } from './components/RequestsPage.tsx'

// An error is counted before React gets a say: its class, bundle frames, build and page template — no message, no URL (D533).
watchForErrors(String(import.meta.env.VITE_BUILD_ID ?? 'dev'), reportError)

// Where this visit came from, as one word and once per tab (D494); nothing for a visit from inside.
try {
  const from = arrivalFrom(document.referrer, location.search)
  if (from && !sessionStorage.getItem('distonic.arrived')) {
    sessionStorage.setItem('distonic.arrived', '1')
    reportEvent('arrive', from)
  }
} catch {
  // Storage refused (a private window): not counted rather than counted twice.
}

// /learn is its own surface (phase 75): the map or a concept page, not the analyser.
// /g/requests is its own page too (phase 82, block 5), when the growth block is on.
const page = isLearnPath(location.pathname) ? (
  <LearnShell pathname={location.pathname} />
) : location.pathname === '/g/requests' && flag('growth') ? (
  <div className="bg-grid flex h-full flex-col bg-[#0b0e12]">
    <RequestsPage />
  </div>
) : (
  <App />
)

createRoot(document.getElementById('root')!).render(<StrictMode>{page}</StrictMode>)
