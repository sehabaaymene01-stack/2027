import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, PiggyBank, Repeat, Trash2 } from 'lucide-react'
import { db, uid, now, getKV, setKV } from '../db/db'
import type { PersonalTransaction, SavingsGoal, RecurringItem } from '../db/types'
import { useToday } from '../app/hooks'
import { Page, Card, Section, Stat, Button, IconButton, Segmented, List, Empty, Sheet, Field, NumberInput, ProgressBar, useAction, useUI, cx } from '../components/ui'
import { MoneySheet, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../components/QuickSheets'
import { Bars, HBars, compactDA } from '../components/charts'
import { personalSummary, savingsProgress, monthlyNeeded, txInRange, fmtDA } from '../lib/money'
import { monthKey, addMonths, startOfMonth, endOfMonth, fmtMonth, fmtDate, YEAR } from '../lib/dates'
import { pct } from '../lib/analytics'

export default function Finances() {
  const t = useToday()
  const run = useAction()
  const [tab, setTab] = useState<'mois' | 'epargne' | 'recurrent' | 'annee'>('mois')
  const [month, setMonth] = useState(monthKey(t))
  const [sheet, setSheet] = useState<{ tx?: PersonalTransaction; type?: PersonalTransaction['type'] } | null>(null)
  const [goal, setGoal] = useState<{ g?: SavingsGoal } | null>(null)
  const [rec, setRec] = useState<{ r?: RecurringItem } | null>(null)
  const [budgetOpen, setBudgetOpen] = useState(false)
  const tx = useLiveQuery(() => db.personalTx.toArray()) || []
  const goals = useLiveQuery(() => db.savingsGoals.toArray()) || []
  const recurring = useLiveQuery(() => db.recurring.toArray()) || []
  const budget = useLiveQuery(() => getKV<{ monthly: number; byCategory: Record<string, number> }>('budget', { monthly: 0, byCategory: {} }))
  if (!budget) return null
  const mtx = txInRange(tx, startOfMonth(month), endOfMonth(month)).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
  const s = personalSummary(mtx)
  const pendingRec = recurring.filter((r) => r.active && !r.appliedMonths.includes(month))

  const applyRecurring = async () => {
    await run(async () => {
      for (const r of pendingRec) {
        const day = String(Math.min(r.dayOfMonth, Number(endOfMonth(month).slice(8)))).padStart(2, '0')
        await db.personalTx.add({ id: uid(), date: `${month}-${day}`, type: r.type, amount: r.amount, category: r.category, note: r.name, recurringId: r.id, createdAt: now() })
        await db.recurring.update(r.id, { appliedMonths: [...r.appliedMonths, month], updatedAt: now() })
      }
    }, `${pendingRec.length} opération(s) récurrente(s) ajoutée(s)`)
  }

  return (
    <Page backTo="/more" eyebrow="Finances personnelles" title="Mon argent" subtitle="Séparé des finances business. Devise : dinar algérien (DA)." actions={<IconButton label="Nouvelle opération" onClick={() => setSheet({})} active><Plus size={20} /></IconButton>}>
      <Segmented value={tab} onChange={setTab} options={[{ value: 'mois', label: 'Mois' }, { value: 'epargne', label: 'Épargne' }, { value: 'recurrent', label: 'Récurrent' }, { value: 'annee', label: 'Année' }]} />

      {tab === 'mois' && (
        <>
          <div className="flex items-center justify-between">
            <Button size="sm" variant="outline" onClick={() => setMonth(addMonths(month, -1))}>‹</Button>
            <span className="font-semibold capitalize">{fmtMonth(month)}</span>
            <Button size="sm" variant="outline" onClick={() => setMonth(addMonths(month, 1))}>›</Button>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Stat label="Revenus" value={fmtDA(s.income)} />
            <Stat label="Dépenses" value={fmtDA(s.expenses)} />
            <Stat label="Épargné" value={fmtDA(s.saved)} accent />
            <Stat label="Reste" value={fmtDA(s.balance)} hint="revenus − dépenses − épargne" />
          </div>
          <Card onClick={() => setBudgetOpen(true)}>
            <div className="flex justify-between text-[14px]"><span className="font-medium">Budget mensuel</span><span className="text-muted">{budget.monthly ? `${fmtDA(budget.monthly - s.expenses)} restants` : 'Définir'}</span></div>
            {budget.monthly > 0 && <ProgressBar className="mt-2" value={s.expenses / budget.monthly} tone={s.expenses > budget.monthly ? 'danger' : s.expenses > budget.monthly * 0.85 ? 'warn' : 'accent'} />}
          </Card>
          {pendingRec.length > 0 && (
            <Card className="!border-info/40">
              <div className="flex items-center justify-between gap-3 text-[14px]"><span>{pendingRec.length} opération(s) récurrente(s) pas encore ajoutée(s) ce mois-ci.</span><Button size="sm" variant="soft" onClick={applyRecurring}>Ajouter</Button></div>
            </Card>
          )}
          {Object.keys(s.byCategory).length > 0 && (
            <Section title="Dépenses par catégorie">
              <Card><HBars items={Object.entries(s.byCategory).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k + (budget.byCategory[k] ? ` · budget ${fmtDA(budget.byCategory[k])}` : ''), value: v }))} fmt={fmtDA} /></Card>
            </Section>
          )}
          <Section title="Opérations">
            {mtx.length ? (
              <List>
                {mtx.map((x) => (
                  <button key={x.id} onClick={() => setSheet({ tx: x })} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                    <span className="flex-1">
                      <span className="block text-[14.5px] font-medium">{x.type === 'saving' ? `Épargne · ${goals.find((g) => g.id === x.savingsGoalId)?.name || ''}` : x.category}</span>
                      <span className="block text-[12px] text-muted">{fmtDate(x.date)}{x.note ? ` · ${x.note}` : ''}</span>
                    </span>
                    <span className={cx('font-semibold tabular', x.type === 'income' ? 'text-accent' : x.type === 'saving' ? 'text-info' : '')}>{x.type === 'income' ? '+' : '−'}{fmtDA(x.amount)}</span>
                  </button>
                ))}
              </List>
            ) : <Empty title="Aucune opération ce mois" text="Enregistre tes revenus, dépenses et épargne pour voir la réalité de tes finances." action={<Button size="sm" onClick={() => setSheet({})}>Ajouter</Button>} />}
          </Section>
        </>
      )}

      {tab === 'epargne' && (
        <>
          {goals.filter((g) => !g.archived).map((g) => {
            const p = savingsProgress(g, tx)
            const need = monthlyNeeded(p.remaining, g.deadline, t)
            return (
              <Card key={g.id} onClick={() => setGoal({ g })}>
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-2xl bg-accent-soft text-accent"><PiggyBank size={20} /></span>
                  <div className="flex-1"><div className="font-semibold">{g.name}</div><div className="text-[12.5px] text-muted">{g.target ? `${fmtDA(p.saved)} / ${fmtDA(g.target)}` : 'Définis un montant cible'}</div></div>
                  {g.target > 0 && <span className="font-bold tabular">{pct(p.ratio)}</span>}
                </div>
                {g.target > 0 && <ProgressBar className="mt-3" value={p.ratio} />}
                {need !== null && <div className="mt-2 text-[12px] text-muted">≈ {fmtDA(need)} / mois pour atteindre l’objectif avant le {fmtDate(g.deadline)}</div>}
              </Card>
            )
          })}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="soft" onClick={() => setSheet({ type: 'saving' })}>+ Verser</Button>
            <Button variant="outline" onClick={() => setGoal({})}>Nouvel objectif</Button>
          </div>
        </>
      )}

      {tab === 'recurrent' && (
        <>
          {recurring.length ? (
            <List>
              {recurring.map((r) => (
                <button key={r.id} onClick={() => setRec({ r })} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                  <Repeat size={16} className={r.active ? 'text-accent' : 'text-muted'} />
                  <span className="flex-1"><span className="block text-[14.5px] font-medium">{r.name}</span><span className="block text-[12px] text-muted">le {r.dayOfMonth} du mois · {r.category}{r.active ? '' : ' · inactif'}</span></span>
                  <span className="font-semibold tabular">{r.type === 'income' ? '+' : '−'}{fmtDA(r.amount)}</span>
                </button>
              ))}
            </List>
          ) : <Empty icon={<Repeat size={22} />} title="Aucune opération récurrente" text="Loyer, abonnements, salaire… Ajoute-les une fois, puis valide-les chaque mois en un geste." />}
          <Button variant="outline" className="w-full" onClick={() => setRec({})}><Plus size={16} /> Nouvelle opération récurrente</Button>
          <p className="px-1 text-[12px] text-muted">Les opérations récurrentes ne sont jamais ajoutées en silence : tu les valides chaque mois (bandeau dans l’onglet Mois).</p>
        </>
      )}

      {tab === 'annee' && <YearView tx={tx} />}

      <MoneySheet open={!!sheet} onClose={() => setSheet(null)} tx={sheet?.tx} defaultType={sheet?.type} />
      <SavingsSheet open={!!goal} onClose={() => setGoal(null)} goal={goal?.g} />
      <RecurringSheet open={!!rec} onClose={() => setRec(null)} item={rec?.r} />
      <BudgetSheet open={budgetOpen} onClose={() => setBudgetOpen(false)} budget={budget} />
    </Page>
  )
}

function YearView({ tx }: { tx: PersonalTransaction[] }) {
  const months = Array.from({ length: 12 }, (_, i) => `${YEAR}-${String(i + 1).padStart(2, '0')}`)
  const data = months.map((m) => { const s = personalSummary(txInRange(tx, startOfMonth(m), endOfMonth(m))); return { label: fmtMonth(m).slice(0, 4), revenus: s.income, depenses: s.expenses, epargne: s.saved } })
  const y = personalSummary(tx.filter((x) => x.date.startsWith(String(YEAR))))
  if (!tx.some((x) => x.date.startsWith(String(YEAR)))) return <Empty title={`Aucune donnée en ${YEAR}`} text="Les résumés mensuels apparaîtront ici." />
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Revenus" value={compactDA(y.income)} />
        <Stat label="Dépenses" value={compactDA(y.expenses)} />
        <Stat label="Épargne" value={compactDA(y.saved)} accent />
      </div>
      <Section title="Revenus vs dépenses"><Card><Bars data={data} keys={['revenus', 'depenses']} names={{ revenus: 'Revenus', depenses: 'Dépenses' }} fmt={compactDA} /></Card></Section>
      <Section title="Épargne mensuelle"><Card><Bars data={data} keys={['epargne']} names={{ epargne: 'Épargne' }} fmt={compactDA} height={150} /></Card></Section>
      <Section title="Résumé mensuel">
        <div className="card overflow-hidden">
          {data.map((d, i) => (d.revenus || d.depenses || d.epargne ? (
            <div key={i} className="grid grid-cols-4 border-b border-line px-4 py-2 text-[12.5px] tabular last:border-0">
              <span className="capitalize">{fmtMonth(months[i]).split(' ')[0]}</span><span className="text-right">{compactDA(d.revenus)}</span><span className="text-right">{compactDA(d.depenses)}</span><span className="text-right text-accent">{compactDA(d.epargne)}</span>
            </div>
          ) : null))}
        </div>
        <p className="px-1 text-[11.5px] text-muted">Colonnes : revenus · dépenses · épargne.</p>
      </Section>
    </>
  )
}

function SavingsSheet({ open, onClose, goal }: { open: boolean; onClose: () => void; goal?: SavingsGoal }) {
  const run = useAction()
  const { confirm } = useUI()
  const [f, setF] = useState<Partial<SavingsGoal>>({})
  useEffect(() => { if (open) setF(goal ? { ...goal } : { name: '', kind: 'autre', target: 0 }) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    const ok = await run(async () => {
      if (!f.name?.trim()) throw new Error('Donne un nom.')
      const t = now()
      await db.savingsGoals.put({ id: goal?.id || uid(), name: f.name.trim(), kind: f.kind || 'autre', target: f.target || 0, deadline: f.deadline, archived: !!f.archived, createdAt: goal?.createdAt || t, updatedAt: t })
    }, 'Objectif enregistré')
    if (ok) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={goal ? goal.name : 'Objectif d’épargne'} footer={<div className="flex gap-2">{goal && <Button variant="outline" onClick={async () => { if (await confirm({ title: 'Archiver cet objectif ?', text: 'Les versements restent dans l’historique.' })) { await run(() => db.savingsGoals.update(goal.id, { archived: true })); onClose() } }}>Archiver</Button>}<Button className="flex-1" onClick={save}>Enregistrer</Button></div>}>
      <input className="field" placeholder="Nom (ex. Moto)" value={f.name || ''} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Type"><select className="field" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as SavingsGoal['kind'] })}><option value="moto">Moto</option><option value="voiture">Voiture</option><option value="voyage">Voyage</option><option value="business">Business</option><option value="urgence">Urgence</option><option value="autre">Autre</option></select></Field>
        <Field label="Montant cible (DA)"><NumberInput value={f.target || undefined} onChange={(v) => setF({ ...f, target: v || 0 })} min={0} /></Field>
      </div>
      <Field label="Échéance (facultatif)"><input className="field" type="date" value={f.deadline || ''} onChange={(e) => setF({ ...f, deadline: e.target.value || undefined })} /></Field>
      <p className="text-[12.5px] text-muted">Faisabilité : l’application calcule le montant mensuel nécessaire à partir de tes versements réels.</p>
    </Sheet>
  )
}

function RecurringSheet({ open, onClose, item }: { open: boolean; onClose: () => void; item?: RecurringItem }) {
  const run = useAction()
  const [f, setF] = useState<Partial<RecurringItem>>({})
  useEffect(() => { if (open) setF(item ? { ...item } : { name: '', type: 'expense', amount: 0, category: 'Factures', dayOfMonth: 1, active: true }) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    const ok = await run(async () => {
      if (!f.name?.trim() || !f.amount) throw new Error('Nom et montant obligatoires.')
      const t = now()
      await db.recurring.put({ id: item?.id || uid(), name: f.name.trim(), type: f.type || 'expense', amount: f.amount, category: f.category || 'Autre', dayOfMonth: Math.max(1, Math.min(31, f.dayOfMonth || 1)), active: f.active ?? true, appliedMonths: item?.appliedMonths || [], createdAt: item?.createdAt || t, updatedAt: t })
    }, 'Enregistré')
    if (ok) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="Opération récurrente" footer={<div className="flex gap-2">{item && <Button variant="danger" onClick={async () => { await run(() => db.recurring.delete(item.id)); onClose() }}><Trash2 size={17} /></Button>}<Button className="flex-1" onClick={save}>Enregistrer</Button></div>}>
      <input className="field" placeholder="Nom (ex. Abonnement téléphone)" value={f.name || ''} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <Segmented value={f.type || 'expense'} onChange={(type) => setF({ ...f, type, category: type === 'income' ? 'Salaire' : 'Factures' })} options={[{ value: 'expense', label: 'Dépense' }, { value: 'income', label: 'Revenu' }]} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Montant (DA)"><NumberInput value={f.amount || undefined} onChange={(v) => setF({ ...f, amount: v || 0 })} min={0} /></Field>
        <Field label="Jour du mois"><NumberInput value={f.dayOfMonth} onChange={(v) => setF({ ...f, dayOfMonth: v || 1 })} min={1} step="1" /></Field>
      </div>
      <Field label="Catégorie"><select className="field" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{(f.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => <option key={c}>{c}</option>)}</select></Field>
      <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={f.active ?? true} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Active</label>
    </Sheet>
  )
}

function BudgetSheet({ open, onClose, budget }: { open: boolean; onClose: () => void; budget: { monthly: number; byCategory: Record<string, number> } }) {
  const run = useAction()
  const [b, setB] = useState(budget)
  const [newCat, setNewCat] = useState('')
  const custom = useLiveQuery(() => getKV<string[]>('customExpenseCats', [])) || []
  useEffect(() => { if (open) setB(budget) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open={open} onClose={onClose} title="Budget mensuel" footer={<Button className="w-full" onClick={async () => (await run(() => setKV('budget', b), 'Budget enregistré')) && onClose()}>Enregistrer</Button>}>
      <Field label="Budget total de dépenses (DA)"><NumberInput value={b.monthly || undefined} onChange={(v) => setB({ ...b, monthly: v || 0 })} min={0} /></Field>
      <Field label="Par catégorie (facultatif)">
        <div className="space-y-2">
          {[...EXPENSE_CATEGORIES, ...custom].map((c) => (
            <div key={c} className="flex items-center gap-2"><span className="w-32 shrink-0 text-[14px]">{c}</span><NumberInput value={b.byCategory[c] || undefined} onChange={(v) => setB({ ...b, byCategory: { ...b.byCategory, [c]: v || 0 } })} min={0} /></div>
          ))}
        </div>
      </Field>
      <Field label="Ajouter une catégorie personnalisée">
        <div className="flex gap-2"><input className="field" value={newCat} onChange={(e) => setNewCat(e.target.value)} /><Button variant="soft" onClick={async () => { if (newCat.trim()) { await run(() => setKV('customExpenseCats', [...new Set([...custom, newCat.trim()])])); setNewCat('') } }}>Ajouter</Button></div>
      </Field>
    </Sheet>
  )
}
