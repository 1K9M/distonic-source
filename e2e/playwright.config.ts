/**
 * Browser tests against the built app on localhost (phase 76): what jsdom
 * cannot answer — real wheel events, a clean profile, scroll containers.
 * `make e2e`; the dev server is vite preview over the last build.
 */
import { defineConfig, devices } from '@playwright/test'

export const PORT = 4176
/** The node adapter over a copy of the nightly mirror, for pages the Worker renders (gallery, /learn HTML). */
export const SERVER_PORT = 8431

/**
 * The nightly mirror the `server` project runs against, relative to harmony/
 * (the webServer cwd). The default is where sync/run_d1mirror.sh writes it: the
 * repository root's data link (life-os data/) — the one path in e2e/ that leaves harmony/, so it is a
 * setting: `HARMONY_MIRROR_DB=./data/harmony.db make e2e` in a standalone repo.
 */
export const MIRROR_DB = process.env.HARMONY_MIRROR_DB ?? '../data/harmony.db'

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  outputDir: '../demo/out/_e2e',
  fullyParallel: false,
  workers: 1,
  retries: 1,
  timeout: 60_000,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [
    { name: 'desk', testIgnore: /gallery-/, use: { viewport: { width: 948, height: 771 } } },
    // iPhone 13 geometry in chromium: the mini has no WebKit build and touch scrolling is the same box.
    { name: 'phone', testIgnore: /gallery-/, use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium', viewport: { width: 390, height: 844 } } },
    // Against the real server (node adapter, mirror copy): every test gets a fresh context — no storage, no cookie.
    { name: 'server', testMatch: /gallery-.*\.spec\.ts/, use: { baseURL: `http://127.0.0.1:${SERVER_PORT}`, viewport: { width: 948, height: 771 } } },
  ],
  webServer: [
    { command: `npx vite preview --port ${PORT} --strictPort`, url: `http://localhost:${PORT}/`, reuseExistingServer: true, timeout: 30_000, cwd: '..' },
    {
      command: `sh -c 'cp ${MIRROR_DB} /tmp/distonic-e2e.db && HARMONY_ACCESS_DB=/tmp/distonic-e2e.db HARMONY_PORT=${SERVER_PORT} HARMONY_LOCAL_PORT=${SERVER_PORT + 2} node server/serve.mjs'`,
      url: `http://127.0.0.1:${SERVER_PORT}/robots.txt`,
      reuseExistingServer: true,
      timeout: 30_000,
      cwd: '..',
    },
  ],
})
