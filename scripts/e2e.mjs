// Parcours de bout en bout : données réelles, code PIN, sauvegarde puis restauration via l'interface.
// Usage : node scripts/e2e.mjs <url> <outdir>
import { createRequire } from 'node:module'
import fs from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const [url, out] = process.argv.slice(2)
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true })
const p = await ctx.newPage()
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
const go = async (r) => { await p.goto(url + '#' + r); await p.waitForTimeout(700) }
const step = (s) => console.log('✓', s)

await p.goto(url); await p.waitForTimeout(800)
await p.getByText('Passer la configuration').click(); await p.waitForTimeout(500)
step('onboarding ignoré')

// Livre
await go('/library')
await p.getByRole('button', { name: 'Ajouter un livre' }).first().click()
await p.getByPlaceholder('Titre').fill('Atomic Habits')
await p.getByPlaceholder('Auteur').fill('James Clear')
await p.getByRole('button', { name: 'Enregistrer', exact: true }).click(); await p.waitForTimeout(400)
if (!(await p.getByText('Atomic Habits').count())) throw new Error('livre non ajouté')
step('livre ajouté')

// Mot d'espagnol
await go('/library?tab=espagnol')
await p.getByRole('button', { name: 'Nouveau mot' }).click()
await p.getByPlaceholder('la disciplina').fill('el esfuerzo')
await p.getByPlaceholder('la discipline').fill('l’effort')
await p.getByRole('button', { name: 'Enregistrer', exact: true }).click(); await p.waitForTimeout(400)
if (!(await p.getByText('el esfuerzo').count())) throw new Error('mot non ajouté')
step('vocabulaire ajouté')

// Expérience
await go('/experiences')
await p.getByRole('button', { name: 'Ajouter', exact: true }).click()
await p.getByPlaceholder('Ex. Voir les aurores boréales').fill('Faire le Hajj')
await p.getByRole('button', { name: 'Enregistrer', exact: true }).click(); await p.waitForTimeout(400)
if (!(await p.getByText('Faire le Hajj').count())) throw new Error('expérience non ajoutée')
step('expérience ajoutée')

// Point de départ « futur moi »
await go('/future')
await p.getByRole('button', { name: 'Enregistrer mon point de départ' }).click()
await p.getByPlaceholder(/Où j’en suis/).fill('Je commence.')
await p.getByRole('button', { name: 'Enregistrer', exact: true }).click(); await p.waitForTimeout(600)
if (!(await p.getByText('Je commence.').count())) throw new Error('point de départ absent')
step('point de départ enregistré')

// Code PIN + verrouillage du module Propreté
await go('/settings?tab=securite')
await p.getByRole('button', { name: 'Définir un code PIN' }).click()
await p.getByPlaceholder('Nouveau code (4 à 6 chiffres)').fill('2027')
await p.getByPlaceholder('Confirme le code').fill('2027')
await p.getByRole('button', { name: 'Valider' }).click(); await p.waitForTimeout(800)
await go('/proprete')
if (!(await p.getByText('Espace protégé').count())) throw new Error('Propreté non verrouillée')
for (const d of '2027') await p.getByRole('button', { name: d, exact: true }).first().click()
await p.waitForTimeout(800)
if (await p.getByText('Espace protégé').count()) throw new Error('déverrouillage impossible')
step('PIN défini, module protégé puis déverrouillé')

// Sauvegarde
await go('/settings?tab=donnees')
const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exporter une sauvegarde (JSON)' }).click()])
const file = `${out}/backup.json`
await dl.saveAs(file)
const backup = JSON.parse(fs.readFileSync(file, 'utf8'))
if (backup.app !== '2027-nouvelle-ere' || backup.counts.books !== 1) throw new Error('sauvegarde incorrecte')
step(`sauvegarde exportée (${Object.values(backup.counts).reduce((a, n) => a + n, 0)} éléments)`)

// Fichier altéré → refusé
const bad = { ...backup, tables: { ...backup.tables, books: [] } }
fs.writeFileSync(`${out}/bad.json`, JSON.stringify(bad))
await p.locator('input[type=file]').setInputFiles(`${out}/bad.json`); await p.waitForTimeout(800)
if (!(await p.getByText('Sauvegarde refusée').count())) throw new Error('fichier altéré accepté')
await p.getByRole('button', { name: 'Fermer' }).last().click(); await p.waitForTimeout(300)
step('fichier altéré refusé')

// Supprimer le livre puis restaurer
await go('/library')
await p.getByText('Atomic Habits').first().click()
await p.locator('button.bg-danger, button:has(svg.lucide-trash-2)').first().click()
await p.getByRole('button', { name: 'Supprimer' }).last().click(); await p.waitForTimeout(500)
if (await p.getByText('Atomic Habits').count()) throw new Error('livre non supprimé')
await go('/settings?tab=donnees')
await p.locator('input[type=file]').setInputFiles(file); await p.waitForTimeout(800)
await p.getByPlaceholder('Tape « RESTAURER »').fill('RESTAURER')
await p.getByRole('button', { name: 'Remplacer mes données' }).click(); await p.waitForTimeout(2000)
await go('/library')
if (await p.getByText('Espace protégé').count()) for (const d of '2027') await p.getByRole('button', { name: d, exact: true }).first().click()
await p.waitForTimeout(500)
if (!(await p.getByText('Atomic Habits').count())) throw new Error('restauration échouée')
step('restauration réussie')
await p.screenshot({ path: `${out}/after-restore.png` })

// Thème clair
await go('/settings?tab=apparence')
await p.getByText('Clair', { exact: true }).click(); await p.waitForTimeout(300)
const theme = await p.evaluate(() => document.documentElement.dataset.theme)
if (theme !== 'light') throw new Error('thème non appliqué')
step('thème clair appliqué')

console.log('Erreurs console :', JSON.stringify(errors))
await b.close()
