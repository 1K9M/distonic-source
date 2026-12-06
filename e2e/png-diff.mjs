/**
 * Phase 91, block 9: where two screenshots differ. Decodes both in a page and
 * prints the count and bounding box of changed pixels.  node e2e/png-diff.mjs a.png b.png
 */
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
const [a, z] = process.argv.slice(2)
const b = await chromium.launch()
const p = await b.newPage()
const box = await p.evaluate(async ([x, y]) => {
  async function load(d) {
    const i = new Image()
    i.src = 'data:image/png;base64,' + d
    await i.decode()
    const c = document.createElement('canvas')
    c.width = i.width
    c.height = i.height
    const g = c.getContext('2d')
    g.drawImage(i, 0, 0)
    return g.getImageData(0, 0, i.width, i.height)
  }
  const A = await load(x)
  const Z = await load(y)
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0
  for (let k = 0; k < A.data.length; k += 4) {
    if (A.data[k] !== Z.data[k] || A.data[k + 1] !== Z.data[k + 1] || A.data[k + 2] !== Z.data[k + 2]) {
      const px = (k / 4) % A.width, py = Math.floor(k / 4 / A.width)
      n++; x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py)
    }
  }
  return { n, x0, y0, x1, y1, size: [A.width, A.height, Z.width, Z.height] }
}, [readFileSync(a).toString('base64'), readFileSync(z).toString('base64')])
console.log(JSON.stringify(box))
await b.close()
