/** Flatten a cached essay to text, for reading during extraction. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
export function essay(slug: string): string {
  let t = readFileSync(join(import.meta.dirname, 'raw', `${slug}.html`), 'utf8')
  t = t.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
  t = t.replace(/<[^>]+>/g, ' ')
  t = t.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
       .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(+d)).replace(/&[a-z]+;/g, "'")
  return t.replace(/\s+/g, ' ').trim()
}
if (import.meta.filename === process.argv[1]) {
  const t = essay(process.argv[2])
  const from = process.argv[3] ? t.indexOf(process.argv[3]) : 0
  console.log(t.slice(Math.max(0, from), Math.max(0, from) + Number(process.argv[4] ?? 2600)))
}
