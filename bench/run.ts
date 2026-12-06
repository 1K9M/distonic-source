/** Benchmark entry point. `make bench`. */
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const CORPORA = join(import.meta.dirname, 'corpora')

function missing(): string[] {
  const gaps: string[] = []
  const rs = join(CORPORA, 'rs200-json')
  if (!existsSync(rs) || readdirSync(rs).length === 0) gaps.push('rs200-json (primary)')
  if (!existsSync(join(CORPORA, 'billboard'))) gaps.push('billboard (secondary)')
  return gaps
}

const gaps = missing()
if (gaps.length > 0) {
  console.error(`\nCorpora not fetched: ${gaps.join(', ')}\n`)
  console.error('  ./bench/fetch.sh      # or: make bench-fetch\n')
  console.error('The benchmark scores against human annotations. Without them there')
  console.error('is nothing to score against, and a number produced anyway would be')
  console.error('worse than no number.\n')
  process.exit(1)
}

console.log('corpora present. (metrics land in Task 5)')
