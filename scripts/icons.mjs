// Génère les icônes PNG de la PWA à partir d'un rendu HTML (Playwright/Chromium).
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const out = process.argv[2] || 'public/icons'
const html = (size, pad, radius) => `<html><body style="margin:0;background:transparent">
<div style="width:${size}px;height:${size}px;background:#090B0A;border-radius:${radius}px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:Helvetica,Arial,sans-serif">
<div style="color:#fff;font-weight:900;font-size:${size * 0.3 * pad}px;letter-spacing:${-size * 0.016 * pad}px;line-height:1">2027</div>
<div style="width:${size * 0.06 * pad}px;height:${size * 0.06 * pad}px;border-radius:50%;background:#B7F500;margin-top:${size * 0.05 * pad}px"></div>
<div style="color:#A1A8A2;font-weight:700;font-size:${size * 0.052 * pad}px;letter-spacing:${size * 0.012 * pad}px;margin-top:${size * 0.04 * pad}px">NOUVELLE ÈRE</div>
</div></body></html>`
const b = await chromium.launch()
const p = await b.newPage()
for (const [name, size, pad, radius] of [['icon-192.png', 192, 1, 0], ['icon-512.png', 512, 1, 0], ['icon-maskable-512.png', 512, 0.78, 0], ['apple-touch-icon.png', 180, 1, 0]]) {
  await p.setViewportSize({ width: size, height: size })
  await p.setContent(html(size, pad, radius))
  await p.screenshot({ path: `${out}/${name}`, omitBackground: false })
}
await b.close()
