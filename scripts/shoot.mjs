// Parcours de test visuel : onboarding + écrans, capture des erreurs console.
// Usage : node scripts/shoot.mjs <url> <outdir> [routes...] [--light] [--w=375 --h=667]
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const args = process.argv.slice(2)
const url = args[0]
const out = args[1]
const flags = args.filter((a) => a.startsWith('--'))
const routes = args.slice(2).filter((a) => !a.startsWith('--'))
const w = Number((flags.find((f) => f.startsWith('--w=')) || '--w=390').slice(4))
const h = Number((flags.find((f) => f.startsWith('--h=')) || '--h=844').slice(4))
const full = flags.includes('--full')
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
const p = await ctx.newPage()
const errors = []
let cur = 'start'
p.on('console', (m) => m.type() === 'error' && errors.push(cur + ': ' + m.text()))
p.on('pageerror', (e) => errors.push(cur + ': PAGEERROR ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' | ')))
await p.goto(url)
await p.waitForTimeout(800)
if (flags.includes('--light')) await p.evaluate(() => localStorage.setItem('ne-theme', 'light'))
// Onboarding rapide
const skip = p.getByText('Passer la configuration')
if (await skip.count()) {
  await p.screenshot({ path: `${out}/onboarding.png` })
  await skip.click()
  await p.waitForTimeout(600)
}
if (flags.includes('--light')) { await p.reload(); await p.waitForTimeout(600) }
for (const r of routes) {
  cur = r
  await p.goto(url + '#' + r)
  await p.waitForTimeout(900)
  await p.screenshot({ path: `${out}/${r.replace(/[\/?=&]/g, '_') || 'home'}.png`, fullPage: full })
}
console.log(JSON.stringify(errors, null, 1))
await b.close()
