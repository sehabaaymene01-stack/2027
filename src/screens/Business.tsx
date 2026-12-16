import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, ChevronRight, Pencil, Lightbulb, Rocket, Trash2, Check } from 'lucide-react'
import { db, uid, now } from '../db/db'
import type { BusinessProfile, BusinessProject, BusinessIdea, BusinessTransaction, Task } from '../db/types'
import { useRoute, navigate } from '../app/router'
import { useToday } from '../app/hooks'
import { Page, Card, Section, Stat, Button, IconButton, Segmented, List, Empty, Sheet, Field, NumberInput, Badge, ProgressBar, Chips, Chip, useAction, useUI, cx } from '../components/ui'
import { BizTxSheet, bizCatLabel } from '../components/QuickSheets'
import { TaskRow, TaskSheet } from '../components/TaskSheet'
import { Bars, Lines, HBars, compactDA } from '../components/charts'
import { bizSummary, txInRange, fmtDA } from '../lib/money'
import { monthKey, addMonths, startOfMonth, endOfMonth, fmtMonth, fmtDate, addDays, startOfWeek, fmtShort, YEAR } from '../lib/dates'
import { pct } from '../lib/analytics'

export default function Business() {
  const { parts } = useRoute()
  if (parts[1]) return <BusinessDetail id={parts[1]} />
  return <BusinessHome />
}

function BusinessHome() {
  const t = useToday()
  const [tab, setTab] = useState<'activites' | 'idees' | 'comparer'>('activites')
  const [newBiz, setNewBiz] = useState(false)
  const [sale, setSale] = useState(false)
  const list = useLiveQuery(() => db.businesses.toArray().then((l) => l.sort((a, b) => a.order - b.order))) || []
  const tx = useLiveQuery(() => db.bizTx.toArray()) || []
  const month = monthKey(t)
  return (
    <Page backTo="/more" eyebrow="Business Command Center" title="Mes entreprises" subtitle="Chiffre d’affaires ≠ bénéfice. Ici, tout est distingué." actions={<IconButton label="Enregistrer une vente" onClick={() => setSale(true)} active><Plus size={20} /></IconButton>}>
      <Segmented value={tab} onChange={setTab} options={[{ value: 'activites', label: 'Activités' }, { value: 'idees', label: 'Idées' }, { value: 'comparer', label: 'Comparer' }]} />
      {tab === 'activites' && (
        <>
          {list.filter((b) => !b.archived).map((b) => {
            const m = bizSummary(txInRange(tx.filter((x) => x.businessId === b.id), startOfMonth(month), endOfMonth(month)))
            const target = b.monthlyTargets[month] ?? b.defaultMonthlyTarget
            return (
              <Card key={b.id} onClick={() => navigate('/business/' + b.id)}>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[17px] font-bold">{b.name}</div>
                    <div className="text-[13px] text-muted">{b.description}</div>
                  </div>
                  <ChevronRight size={18} className="text-muted" />
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-[12px]">
                  <div><div className="text-muted">CA du mois</div><div className="text-[15px] font-semibold tabular">{fmtDA(m.revenue)}</div></div>
                  <div><div className="text-muted">Dépenses</div><div className="text-[15px] font-semibold tabular">{fmtDA(m.expenses)}</div></div>
                  <div><div className="text-muted">Bénéfice net</div><div className={cx('text-[15px] font-semibold tabular', m.netProfit < 0 ? 'text-danger' : 'text-accent')}>{fmtDA(m.netProfit)}</div></div>
                </div>
                {target > 0 && (
                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-[12px] text-muted"><span>Objectif du mois</span><span>{pct(m.revenue / target)}</span></div>
                    <ProgressBar value={m.revenue / target} />
                  </div>
                )}
              </Card>
            )
          })}
          <Button variant="outline" className="w-full" onClick={() => setNewBiz(true)}><Plus size={16} /> Ajouter une activité</Button>
          {list.some((b) => b.archived) && <p className="text-center text-[12.5px] text-muted">{list.filter((b) => b.archived).length} activité(s) archivée(s) — ouvre-les depuis « Comparer ».</p>}
        </>
      )}
      {tab === 'idees' && <IdeaVault />}
      {tab === 'comparer' && <Comparison list={list} tx={tx} />}
      <BizSheet open={newBiz} onClose={() => setNewBiz(false)} />
      <BizTxSheet open={sale} onClose={() => setSale(false)} />
    </Page>
  )
}

function Comparison({ list, tx }: { list: BusinessProfile[]; tx: BusinessTransaction[] }) {
  const rows = list.map((b) => ({ b, s: bizSummary(tx.filter((x) => x.businessId === b.id && x.date.startsWith(String(YEAR)))) }))
  const data = rows.map((r) => ({ label: r.b.name.length > 12 ? r.b.name.slice(0, 11) + '…' : r.b.name, ca: r.s.revenue, benefice: r.s.netProfit }))
  return (
    <>
      <Section title={`Comparaison ${YEAR}`}>
        <Card>{rows.some((r) => r.s.revenue || r.s.expenses) ? <Bars data={data} keys={['ca', 'benefice']} names={{ ca: 'Chiffre d’affaires', benefice: 'Bénéfice net' }} fmt={compactDA} /> : <p className="py-6 text-center text-[14px] text-muted">Aucune opération en {YEAR}.</p>}</Card>
      </Section>
      <List>
        {rows.map(({ b, s }) => (
          <button key={b.id} onClick={() => navigate('/business/' + b.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
            <span className="flex-1"><span className="block font-medium">{b.name} {b.archived && <Badge>archivée</Badge>}</span><span className="text-[12px] text-muted">{s.orders} commande(s) · marge {s.margin === null ? '—' : pct(s.margin)}</span></span>
            <span className="text-right text-[13px] tabular"><span className="block">{fmtDA(s.revenue)}</span><span className={cx('block', s.netProfit < 0 ? 'text-danger' : 'text-accent')}>{fmtDA(s.netProfit)}</span></span>
          </button>
        ))}
      </List>
    </>
  )
}

function BizSheet({ open, onClose, biz }: { open: boolean; onClose: () => void; biz?: BusinessProfile }) {
  const run = useAction()
  const [f, setF] = useState<Partial<BusinessProfile>>({})
  useEffect(() => { if (open) setF(biz ? { ...biz } : { name: '', description: '', defaultMonthlyTarget: 0 }) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    const ok = await run(async () => {
      if (!f.name?.trim()) throw new Error('Donne un nom.')
      const t = now()
      if (biz) await db.businesses.update(biz.id, { name: f.name.trim(), description: f.description || '', defaultMonthlyTarget: f.defaultMonthlyTarget || 0, updatedAt: t })
      else await db.businesses.add({ id: uid(), name: f.name.trim(), description: f.description || '', monthlyTargets: {}, defaultMonthlyTarget: f.defaultMonthlyTarget || 0, archived: false, order: t, createdAt: t, updatedAt: t })
    }, 'Enregistré')
    if (ok) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={biz ? 'Modifier l’activité' : 'Nouvelle activité'} footer={<Button className="w-full" onClick={save}>Enregistrer</Button>}>
      <input className="field" placeholder="Nom" value={f.name || ''} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <textarea className="field" placeholder="Description" value={f.description || ''} onChange={(e) => setF({ ...f, description: e.target.value })} />
      <Field label="Objectif de CA mensuel par défaut (DA)"><NumberInput value={f.defaultMonthlyTarget || undefined} onChange={(v) => setF({ ...f, defaultMonthlyTarget: v || 0 })} min={0} /></Field>
    </Sheet>
  )
}

function BusinessDetail({ id }: { id: string }) {
  const t = useToday()
  const run = useAction()
  const { confirm } = useUI()
  const biz = useLiveQuery(() => db.businesses.get(id), [id])
  const tx = useLiveQuery(() => db.bizTx.where('businessId').equals(id).toArray(), [id]) || []
  const tasks = useLiveQuery(() => db.tasks.where('businessId').equals(id).toArray(), [id]) || []
  const projects = useLiveQuery(() => db.bizProjects.where('businessId').equals(id).toArray(), [id]) || []
  const [tab, setTab] = useState<'tableau' | 'operations' | 'projets' | 'analyse'>('tableau')
  const [month, setMonth] = useState(monthKey(t))
  const [txSheet, setTxSheet] = useState<{ tx?: BusinessTransaction; type?: BusinessTransaction['type'] } | null>(null)
  const [edit, setEdit] = useState(false)
  const [target, setTarget] = useState(false)
  const [taskSheet, setTaskSheet] = useState<{ task?: Task } | null>(null)
  const [proj, setProj] = useState<{ p?: BusinessProject } | null>(null)
  const [review, setReview] = useState(false)

  const m = useMemo(() => bizSummary(txInRange(tx, startOfMonth(month), endOfMonth(month))), [tx, month])
  const prevM = useMemo(() => bizSummary(txInRange(tx, startOfMonth(addMonths(month, -1)), endOfMonth(addMonths(month, -1)))), [tx, month])
  if (biz === undefined) return null
  if (!biz) return <Page title="Activité introuvable" backTo="/business">{null}</Page>
  const tgt = biz.monthlyTargets[month] ?? biz.defaultMonthlyTarget
  const monthTx = txInRange(tx, startOfMonth(month), endOfMonth(month)).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
  const delta = (a: number, b: number) => (b === 0 ? null : (a - b) / Math.abs(b))

  return (
    <Page backTo="/business" eyebrow="Business" title={biz.name} subtitle={biz.description} actions={<IconButton label="Modifier" onClick={() => setEdit(true)}><Pencil size={17} /></IconButton>}>
      <div className="grid grid-cols-3 gap-2">
        <Button size="sm" onClick={() => setTxSheet({ type: 'sale' })}>+ Vente</Button>
        <Button size="sm" variant="soft" onClick={() => setTxSheet({ type: 'expense' })}>+ Dépense</Button>
        <Button size="sm" variant="outline" onClick={() => setTxSheet({ type: 'refund' })}>Rembours.</Button>
      </div>
      <Segmented value={tab} onChange={setTab} options={[{ value: 'tableau', label: 'Bilan' }, { value: 'operations', label: 'Opérations' }, { value: 'projets', label: 'Projets' }, { value: 'analyse', label: 'Analyse' }]} />
      {(tab === 'tableau' || tab === 'operations') && (
        <div className="flex items-center justify-between">
          <Button size="sm" variant="outline" onClick={() => setMonth(addMonths(month, -1))}>‹</Button>
          <span className="font-semibold capitalize">{fmtMonth(month)}</span>
          <Button size="sm" variant="outline" onClick={() => setMonth(addMonths(month, 1))}>›</Button>
        </div>
      )}

      {tab === 'tableau' && (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <Stat label="Chiffre d’affaires" value={fmtDA(m.revenue)} hint={m.refunds ? `dont ${fmtDA(m.refunds)} remboursés` : delta(m.revenue, prevM.revenue) !== null ? `${(delta(m.revenue, prevM.revenue)! * 100).toFixed(0)} % vs mois préc.` : undefined} />
            <Stat label="Dépenses" value={fmtDA(m.expenses)} />
            <Stat label="Bénéfice net estimé" value={fmtDA(m.netProfit)} accent={m.netProfit >= 0} hint={m.margin !== null ? `Marge ${pct(m.margin)}` : undefined} />
            <Stat label="Commandes" value={m.orders} hint={`${m.items} article(s)`} />
            <Stat label="Panier moyen" value={m.avgOrder === null ? '—' : fmtDA(m.avgOrder)} />
            <Card onClick={() => setTarget(true)} className="!p-3.5">
              <div className="text-[12px] font-medium text-muted">Objectif du mois</div>
              <div className="mt-1 text-[22px] font-bold tabular">{tgt ? pct(m.revenue / tgt) : 'Définir'}</div>
              <div className="text-[11.5px] text-muted">{tgt ? fmtDA(tgt) : 'Touche pour fixer'}</div>
            </Card>
          </div>
          {tgt > 0 && <ProgressBar value={m.revenue / tgt} height={8} />}
          {Object.keys(m.expenseByCategory).length > 0 && (
            <Section title="Répartition des dépenses">
              <Card><HBars items={Object.entries(m.expenseByCategory).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: bizCatLabel(k), value: v }))} fmt={fmtDA} /></Card>
            </Section>
          )}
          <Section title="Tâches business" action={<button className="text-[13px] font-semibold text-accent" onClick={() => setTaskSheet({})}>+ Tâche</button>}>
            {tasks.filter((x) => !x.done).length ? <List>{tasks.filter((x) => !x.done).map((x) => <TaskRow key={x.id} task={x} onEdit={(task) => setTaskSheet({ task })} showDate />)}</List> : <p className="px-1 text-[13.5px] text-muted">Aucune tâche ouverte. Ajoute tes actions marketing, achats, livraisons…</p>}
          </Section>
          <Button variant="outline" className="w-full" onClick={() => setReview(true)}>Bilan business du mois</Button>
        </>
      )}

      {tab === 'operations' && (monthTx.length ? (
        <List>
          {monthTx.map((x) => (
            <button key={x.id} onClick={() => setTxSheet({ tx: x })} className="flex w-full items-center gap-3 px-4 py-3 text-left">
              <span className="flex-1">
                <span className="block text-[14.5px] font-medium">{x.type === 'sale' ? `Vente · ${x.category}` : x.type === 'refund' ? 'Remboursement' : bizCatLabel(x.category)}</span>
                <span className="block text-[12px] text-muted">{fmtDate(x.date)}{x.type === 'sale' ? ` · ${x.quantity} art.` : ''}{x.note ? ` · ${x.note}` : ''}</span>
              </span>
              <span className={cx('font-semibold tabular', x.type === 'sale' ? 'text-accent' : 'text-ink')}>{x.type === 'sale' ? '+' : '−'}{fmtDA(x.amount)}</span>
            </button>
          ))}
        </List>
      ) : <Empty title="Aucune opération ce mois-ci" text="Enregistre tes ventes et dépenses pour suivre ton vrai bénéfice." />)}

      {tab === 'projets' && (
        <>
          {projects.map((p) => (
            <Card key={p.id} onClick={() => setProj({ p })}>
              <div className="flex items-center justify-between">
                <div className="font-semibold">{p.title}</div>
                <Badge tone={p.status === 'lance' ? 'accent' : p.status === 'en_cours' ? 'info' : 'muted'}>{PROJ_STATUS[p.status]}</Badge>
              </div>
              <div className="mt-1 text-[12.5px] text-muted">Budget : {p.budget ? fmtDA(p.budget) : '—'} · Lancement : {fmtDate(p.launchDate)}</div>
              {p.milestones.length > 0 && <ProgressBar className="mt-2" value={p.milestones.filter((x) => x.done).length / p.milestones.length} />}
            </Card>
          ))}
          <Button variant="outline" className="w-full" onClick={() => setProj({})}><Rocket size={16} /> Nouveau projet</Button>
        </>
      )}

      {tab === 'analyse' && <BizAnalytics tx={tx} t={t} biz={biz} />}

      <Button variant="ghost" className="w-full" onClick={async () => { if (await confirm({ title: biz.archived ? 'Réactiver cette activité ?' : 'Archiver cette activité ?', text: 'Ses données sont conservées.' })) await run(() => db.businesses.update(biz.id, { archived: !biz.archived, updatedAt: now() })) }}>{biz.archived ? 'Réactiver l’activité' : 'Archiver l’activité'}</Button>

      <BizTxSheet open={!!txSheet} onClose={() => setTxSheet(null)} tx={txSheet?.tx} businessId={id} defaultType={txSheet?.type || 'sale'} />
      <BizSheet open={edit} onClose={() => setEdit(false)} biz={biz} />
      <TargetSheet open={target} onClose={() => setTarget(false)} biz={biz} month={month} />
      <TaskSheet open={!!taskSheet} onClose={() => setTaskSheet(null)} task={taskSheet?.task} defaults={{ businessId: id, category: 'business' }} />
      <ProjectSheet open={!!proj} onClose={() => setProj(null)} project={proj?.p} businessId={id} />
      <MonthReviewSheet open={review} onClose={() => setReview(false)} biz={biz} month={month} m={m} prev={prevM} />
    </Page>
  )
}

function BizAnalytics({ tx, t, biz }: { tx: BusinessTransaction[]; t: string; biz: BusinessProfile }) {
  if (!tx.length) return <Empty title="Pas encore de données" text="Les graphiques apparaîtront après tes premières opérations. Aucun chiffre n’est inventé." />
  const days = Array.from({ length: 14 }, (_, i) => addDays(t, i - 13)).map((d) => ({ label: `${Number(d.slice(8))}`, ventes: bizSummary(tx.filter((x) => x.date === d)).grossSales }))
  const weeks = Array.from({ length: 8 }, (_, i) => { const s = addDays(startOfWeek(t), (i - 7) * 7); return { label: fmtShort(s), ca: bizSummary(txInRange(tx, s, addDays(s, 6))).revenue } })
  const months = Array.from({ length: 12 }, (_, i) => `${YEAR}-${String(i + 1).padStart(2, '0')}`).map((mk) => {
    const s = bizSummary(txInRange(tx, startOfMonth(mk), endOfMonth(mk)))
    const tg = biz.monthlyTargets[mk] ?? biz.defaultMonthlyTarget
    return { label: fmtMonth(mk).slice(0, 4), ca: s.revenue, benefice: s.netProfit, objectif: tg ? Math.round((s.revenue / tg) * 100) : null }
  })
  const year = bizSummary(tx.filter((x) => x.date.startsWith(String(YEAR))))
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        <Stat label={`CA ${YEAR}`} value={fmtDA(year.revenue)} />
        <Stat label={`Bénéfice net ${YEAR}`} value={fmtDA(year.netProfit)} accent={year.netProfit >= 0} hint={year.margin !== null ? `Marge ${pct(year.margin)}` : undefined} />
      </div>
      <Section title="Ventes quotidiennes · 14 jours"><Card><Bars data={days} keys={['ventes']} names={{ ventes: 'Ventes' }} fmt={compactDA} height={150} /></Card></Section>
      <Section title="Chiffre d’affaires hebdomadaire"><Card><Bars data={weeks} keys={['ca']} names={{ ca: 'CA' }} fmt={compactDA} height={150} /></Card></Section>
      <Section title={`CA et bénéfice mensuels ${YEAR}`}><Card><Bars data={months} keys={['ca', 'benefice']} names={{ ca: 'Chiffre d’affaires', benefice: 'Bénéfice net' }} fmt={compactDA} /></Card></Section>
      <Section title="Évolution du bénéfice"><Card><Lines data={months} keys={['benefice']} names={{ benefice: 'Bénéfice net' }} fmt={compactDA} height={150} /></Card></Section>
      {months.some((x) => x.objectif !== null) && <Section title="Atteinte de l’objectif mensuel (%)"><Card><Bars data={months} keys={['objectif']} names={{ objectif: 'Objectif atteint' }} fmt={(v) => `${v}%`} height={150} /></Card></Section>}
      {Object.keys(year.expenseByCategory).length > 0 && <Section title="Dépenses de l’année"><Card><HBars items={Object.entries(year.expenseByCategory).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: bizCatLabel(k), value: v }))} fmt={fmtDA} /></Card></Section>}
    </>
  )
}

function TargetSheet({ open, onClose, biz, month }: { open: boolean; onClose: () => void; biz: BusinessProfile; month: string }) {
  const run = useAction()
  const [v, setV] = useState<number | undefined>()
  useEffect(() => { if (open) setV(biz.monthlyTargets[month] ?? (biz.defaultMonthlyTarget || undefined)) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open={open} onClose={onClose} title={`Objectif · ${fmtMonth(month)}`} footer={<Button className="w-full" onClick={async () => (await run(() => db.businesses.update(biz.id, { monthlyTargets: { ...biz.monthlyTargets, [month]: v || 0 }, updatedAt: now() }), 'Objectif enregistré')) && onClose()}>Enregistrer</Button>}>
      <Field label="Chiffre d’affaires visé (DA)"><NumberInput value={v} onChange={setV} min={0} /></Field>
    </Sheet>
  )
}

const PROJ_STATUS: Record<BusinessProject['status'], string> = { idee: 'Idée', planifie: 'Planifié', en_cours: 'En cours', lance: 'Lancé', pause: 'En pause' }

function ProjectSheet({ open, onClose, project, businessId }: { open: boolean; onClose: () => void; project?: BusinessProject; businessId: string }) {
  const run = useAction()
  const { confirm } = useUI()
  const [f, setF] = useState<Partial<BusinessProject>>({})
  const [ms, setMs] = useState('')
  const tasks = useLiveQuery(async (): Promise<Task[]> => (project ? db.tasks.where('projectId').equals(project.id).toArray() : []), [project?.id]) || []
  const [taskSheet, setTaskSheet] = useState<{ task?: Task } | null>(null)
  useEffect(() => { if (open) setF(project ? { ...project } : { title: '', kind: '', budget: 0, status: 'planifie', notes: '', milestones: [] }) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    const ok = await run(async () => {
      if (!f.title?.trim()) throw new Error('Donne un nom au projet.')
      const t = now()
      await db.bizProjects.put({ id: project?.id || uid(), businessId, title: f.title.trim(), kind: f.kind || '', budget: f.budget || 0, launchDate: f.launchDate, status: f.status || 'planifie', notes: f.notes || '', milestones: f.milestones || [], createdAt: project?.createdAt || t, updatedAt: t })
    }, 'Projet enregistré')
    if (ok) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={project ? project.title : 'Nouveau projet'} footer={<div className="flex gap-2">{project && <Button variant="danger" onClick={async () => { if (await confirm({ title: 'Supprimer ce projet ?', danger: true, confirm: 'Supprimer' })) { await run(() => db.bizProjects.delete(project.id)); onClose() } }}><Trash2 size={17} /></Button>}<Button className="flex-1" onClick={save}>Enregistrer</Button></div>}>
      <input className="field" placeholder="Nom du projet (ex. Parfums)" value={f.title || ''} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Statut"><select className="field" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as BusinessProject['status'] })}>{Object.entries(PROJ_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Budget (DA)"><NumberInput value={f.budget || undefined} onChange={(v) => setF({ ...f, budget: v || 0 })} min={0} /></Field>
      </div>
      <Field label="Date de lancement prévue"><input className="field" type="date" value={f.launchDate || ''} onChange={(e) => setF({ ...f, launchDate: e.target.value || undefined })} /></Field>
      <Field label="Étapes">
        <div className="space-y-1.5">
          {(f.milestones || []).map((m) => (
            <div key={m.id} className="flex items-center gap-2">
              <button onClick={() => setF({ ...f, milestones: f.milestones!.map((x) => (x.id === m.id ? { ...x, done: !x.done } : x)) })} className={cx('grid h-6 w-6 place-items-center rounded-md border', m.done ? 'border-accent bg-accent text-accent-ink' : 'border-line')}>{m.done && <Check size={13} />}</button>
              <span className={cx('flex-1 text-[14px]', m.done && 'text-muted line-through')}>{m.title}</span>
              <button className="text-muted" onClick={() => setF({ ...f, milestones: f.milestones!.filter((x) => x.id !== m.id) })} aria-label="Retirer"><Trash2 size={14} /></button>
            </div>
          ))}
          <div className="flex gap-2"><input className="field" placeholder="Nouvelle étape" value={ms} onChange={(e) => setMs(e.target.value)} /><Button variant="soft" onClick={() => { if (ms.trim()) { setF({ ...f, milestones: [...(f.milestones || []), { id: uid(), title: ms.trim(), done: false }] }); setMs('') } }}><Plus size={17} /></Button></div>
        </div>
      </Field>
      {project && (
        <Field label="Tâches du projet">
          <div className="card divide-y divide-line overflow-hidden">
            {tasks.map((x) => <TaskRow key={x.id} task={x} onEdit={(task) => setTaskSheet({ task })} showDate />)}
            <button className="w-full px-4 py-3 text-left text-[14px] text-accent" onClick={() => setTaskSheet({})}>+ Ajouter une tâche</button>
          </div>
        </Field>
      )}
      <Field label="Notes"><textarea className="field" value={f.notes || ''} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      {project && <TaskSheet open={!!taskSheet} onClose={() => setTaskSheet(null)} task={taskSheet?.task} defaults={{ projectId: project.id, businessId, category: 'business' }} />}
    </Sheet>
  )
}

function MonthReviewSheet({ open, onClose, biz, month, m, prev }: { open: boolean; onClose: () => void; biz: BusinessProfile; month: string; m: ReturnType<typeof bizSummary>; prev: ReturnType<typeof bizSummary> }) {
  const run = useAction()
  const key = `bizReview:${biz.id}:${month}`
  const saved = useLiveQuery(async () => (await db.kv.get(key))?.value as Record<string, string> | undefined, [key])
  const [a, setA] = useState<Record<string, string>>({})
  useEffect(() => { if (open) setA(saved || {}) }, [open, saved])
  const Q = ['Qu’est-ce qui a bien fonctionné ?', 'Qu’est-ce qui n’a pas fonctionné ?', 'Quels produits se sont le mieux vendus ?', 'Quelles actions marketing ai-je menées ?', 'Mes trois priorités pour le mois prochain']
  return (
    <Sheet open={open} onClose={onClose} title={`Bilan · ${fmtMonth(month)}`} footer={<Button className="w-full" onClick={async () => (await run(() => db.kv.put({ key, value: a }), 'Bilan enregistré')) && onClose()}>Enregistrer</Button>}>
      <Card className="!bg-card2">
        <div className="grid grid-cols-2 gap-2 text-[13px]">
          <span>CA : <b>{fmtDA(m.revenue)}</b></span><span className="text-muted">préc. {fmtDA(prev.revenue)}</span>
          <span>Bénéfice : <b>{fmtDA(m.netProfit)}</b></span><span className="text-muted">préc. {fmtDA(prev.netProfit)}</span>
          <span>Commandes : <b>{m.orders}</b></span><span className="text-muted">préc. {prev.orders}</span>
        </div>
      </Card>
      {Q.map((q) => <Field key={q} label={q}><textarea className="field !min-h-[64px]" value={a[q] || ''} onChange={(e) => setA({ ...a, [q]: e.target.value })} /></Field>)}
    </Sheet>
  )
}

const IDEA_TYPES: Record<BusinessIdea['type'], string> = { business: 'Business', produit: 'Produit', site: 'Site web', logiciel: 'Logiciel', marketing: 'Marketing', opportunite: 'Opportunité' }

function IdeaVault() {
  const run = useAction()
  const { confirm } = useUI()
  const ideas = useLiveQuery(() => db.bizIdeas.orderBy('status').toArray()) || []
  const businesses = useLiveQuery(() => db.businesses.filter((b) => !b.archived).toArray()) || []
  const [filter, setFilter] = useState('all')
  const [sheet, setSheet] = useState<{ idea?: BusinessIdea } | null>(null)
  const [f, setF] = useState<Partial<BusinessIdea>>({})
  const open = (idea?: BusinessIdea) => { setF(idea ? { ...idea } : { title: '', type: 'business', description: '', status: 'nouvelle' }); setSheet({ idea }) }
  const save = async () => {
    const ok = await run(async () => {
      if (!f.title?.trim()) throw new Error('Donne un titre à l’idée.')
      const t = now()
      await db.bizIdeas.put({ id: sheet?.idea?.id || uid(), title: f.title.trim(), type: f.type || 'business', description: f.description || '', status: f.status || 'nouvelle', projectId: f.projectId, createdAt: sheet?.idea?.createdAt || t, updatedAt: t })
    }, 'Idée enregistrée')
    if (ok) setSheet(null)
  }
  const convert = async (idea: BusinessIdea) => {
    const bizId = businesses[0]?.id
    if (!bizId) return
    const pid = uid()
    const t = now()
    await run(async () => {
      await db.bizProjects.add({ id: pid, businessId: bizId, title: idea.title, kind: idea.type, budget: 0, status: 'planifie', notes: idea.description, milestones: [], createdAt: t, updatedAt: t })
      await db.bizIdeas.update(idea.id, { status: 'convertie', projectId: pid, updatedAt: t })
    }, 'Idée transformée en projet')
    setSheet(null)
    navigate('/business/' + bizId)
  }
  const list = ideas.filter((i) => filter === 'all' || i.type === filter)
  return (
    <>
      <Chips>
        <Chip active={filter === 'all'} onClick={() => setFilter('all')}>Toutes</Chip>
        {Object.entries(IDEA_TYPES).map(([k, v]) => <Chip key={k} active={filter === k} onClick={() => setFilter(k)}>{v}</Chip>)}
      </Chips>
      {list.length ? list.map((i) => (
        <Card key={i.id} onClick={() => open(i)}>
          <div className="flex items-start gap-3">
            <Lightbulb size={18} className="mt-0.5 shrink-0 text-accent" />
            <div className="flex-1"><div className="font-semibold">{i.title}</div><div className="line-clamp-2 text-[13px] text-muted">{i.description}</div></div>
            <Badge tone={i.status === 'convertie' ? 'accent' : 'muted'}>{i.status === 'convertie' ? 'Projet' : IDEA_TYPES[i.type]}</Badge>
          </div>
        </Card>
      )) : <Empty icon={<Lightbulb size={22} />} title="Coffre à idées vide" text="Note chaque idée : business, produit, site, logiciel, marketing…" />}
      <Button variant="outline" className="w-full" onClick={() => open()}><Plus size={16} /> Nouvelle idée</Button>
      <Sheet open={!!sheet} onClose={() => setSheet(null)} title={sheet?.idea ? 'Idée' : 'Nouvelle idée'} footer={<div className="flex gap-2">{sheet?.idea && <Button variant="danger" onClick={async () => { if (await confirm({ title: 'Supprimer cette idée ?', danger: true, confirm: 'Supprimer' })) { await run(() => db.bizIdeas.delete(sheet.idea!.id)); setSheet(null) } }}><Trash2 size={17} /></Button>}<Button className="flex-1" onClick={save}>Enregistrer</Button></div>}>
        <input className="field" placeholder="Titre" value={f.title || ''} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type"><select className="field" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as BusinessIdea['type'] })}>{Object.entries(IDEA_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Statut"><select className="field" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as BusinessIdea['status'] })}><option value="nouvelle">Nouvelle</option><option value="a_etudier">À étudier</option><option value="convertie">Convertie</option><option value="abandonnee">Abandonnée</option></select></Field>
        </div>
        <textarea className="field" placeholder="Décris l’idée, le marché, les premiers pas…" value={f.description || ''} onChange={(e) => setF({ ...f, description: e.target.value })} />
        {sheet?.idea && sheet.idea.status !== 'convertie' && businesses.length > 0 && <Button variant="soft" className="w-full" onClick={() => convert(sheet.idea!)}><Rocket size={16} /> Transformer en projet ({businesses[0].name})</Button>}
      </Sheet>
    </>
  )
}
