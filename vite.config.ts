import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { execSync } from 'node:child_process'

/*
  The build id a client error report carries (D533): the commit, short, or
  DISTONIC_BUILD when set, or 'dev'. Lower-case hex only, so it can never
  carry anything else (src/lib/telemetry/errors.ts checks it on both sides).
*/
const buildId = (() => {
  const fromEnv = process.env.DISTONIC_BUILD
  if (fromEnv && /^[a-z0-9]{1,16}$/.test(fromEnv)) return fromEnv
  try {
    return execSync('git rev-parse --short=12 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || 'dev'
  } catch {
    return 'dev'
  }
})()

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: { 'import.meta.env.VITE_BUILD_ID': JSON.stringify(buildId) },
  /*
    Two entries: the app, and the gallery cards' cover script (browse.html),
    whose built tags the server copies into the /g page it renders. The app's
    key stays `index`: its chunk is index-*.js, which `make bundle-budget`
    looks for — named `main`, the budget found no file and passed on nothing.
  */
  build: {
    rollupOptions: {
      input: { index: 'index.html', browse: 'browse.html' },
    },
  },
  test: {
    environment: 'jsdom',
    /*
      Twenty seconds, not five. Nothing here is slow alone — the whole suite
      runs in 40 s — but this box is shared with other sessions' builds and
      headless browsers, and the jsdom tests crossed 5 s under that load
      four times in a day, refusing commits that had nothing wrong with
      them. A real hang still fails; it just takes longer to say so.
      HARMONY_TEST_TIMEOUT raises it for a job that runs the gate at
      background priority (the radar's corpus sync, D497).
    */
    testTimeout: Number(process.env.HARMONY_TEST_TIMEOUT) || 60_000,
    /*
      Two workers, not one per core. vitest defaults to the core count, so a
      run took all eight — and on 2026-09-16 three runs at once (two sessions
      plus the pre-commit hook) put 21 node workers on an 8 GB box, load
      average 200, swap full, every other service on the machine timing out.
      The suite is ~40 s either way; the box is what this protects.
    */
    maxWorkers: 2,
    // Sync is built and hidden (src/lib/flags.ts); its tests run with it on.
    env: { VITE_SYNC: '1' },
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
    /*
      `bench/` is otherwise scripts you run by hand, not tests. The book corpus
      is the exception: its validator has to be proven to reject, and that
      proof belongs beside the thing it proves rather than in src/, which is
      the app.
    */
    include: [
      'src/**/*.test.ts',
      'src/**/*.test.tsx',
      'bench/books/*.test.ts',
      // The analysis facade for assistants (integration plan I2), outside src/ so the engine tree is untouched.
      'integration/**/*.test.ts',
      'integration/**/*.test.tsx',
      // Phase 86: the form plumbing is proven key-neutral (skips without corpora).
      'bench/keybench.test.ts',
    ],
    // The Worker's tests need workerd: vitest.workers.config.ts, `make test-cf`.
    exclude: ['**/node_modules/**'],
  },
})
