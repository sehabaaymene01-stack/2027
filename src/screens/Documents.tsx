import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, AlertOctagon, Check, Trash2, CalendarClock, ChevronRight } from 'lucide-react'
import { db, uid, now } from '../db/db'
import type { AdminItem } from '../db/types'
import { useToday } from '../app/hooks'
import { Page, Card, Section, Button, IconButton, Badge, ProgressBar, Sheet, Field, Empty, useAction, useUI, cx } from '../components/ui'
import { fmtDate, diffDays } from '../lib/dates'

const AREAS: Record<AdminItem['area'], string> = { militaire: 'Situation militaire', casnos: 'CASNOS', passeport: 'Passeport', visa: 'Visa', autre: 'Autres documents' }
const STATUS: Record<AdminItem['status'], string> = { a_faire: 'À faire', en_cours: 'En cours', en_attente: 'En attente', termine: 'Terminé' }

export default function Documents() {
  const t = useToday()
  const items = useLiveQuery(() => db.admin.toArray()) || []
  const [sheet, setSheet] = useState<{ item?: AdminItem } | null>(null)
  const sorted = [...items].sort((a, b) => Number(b.critical) - Number(a.critical) || Number(a.status === 'termine') - Number(b.status === 'termine') || (a.deadline || '9').localeCompare(b.deadline || '9'))
  const upcoming = items.flatMap((i) => [['Échéance', i.deadline], ['Rendez-vous', i.appointmentDate], ['Expiration', i.expiryDate]].filter(([, d]) => d && i.status !== 'termine').map(([l, d]) => ({ i, l: l as string, d: d as string, n: diffDays(t, d as string) }))).filter((x) => x.n <= 60).sort((a, b) => a.d.localeCompare(b.d))
  return (
    <Page backTo="/more" eyebrow="Administration" title="Documents & démarches" subtitle="Suis chaque démarche jusqu’au bout. Saisis toi-même les exigences officielles : l’application n’en invente aucune." actions={<IconButton label="Ajouter" onClick={() => setSheet({})} active><Plus size={20} /></IconButton>}>
      {upcoming.length > 0 && (
        <Section title="Échéances proches">
          <div className="card divide-y divide-line">
            {upcoming.map((u, k) => (
              <button key={k} onClick={() => setSheet({ item: u.i })} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                <CalendarClock size={17} className={u.n < 0 ? 'text-danger' : u.n <= 7 ? 'text-warn' : 'text-muted'} />
                <span className="flex-1 text-[14px]">{u.l} · {u.i.title}</span>
                <span className={cx('text-[12.5px] font-semibold', u.n < 0 ? 'text-danger' : u.n <= 7 ? 'text-warn' : 'text-muted')}>{u.n < 0 ? `dépassée (${-u.n} j)` : u.n === 0 ? 'aujourd’hui' : `${fmtDate(u.d)} · ${u.n} j`}</span>
              </button>
            ))}
          </div>
        </Section>
      )}
      {sorted.length === 0 && <Empty title="Aucune démarche" />}
      {sorted.map((i) => {
        const done = i.checklist.filter((c) => c.done).length
        return (
          <Card key={i.id} onClick={() => setSheet({ item: i })} className={cx(i.critical && i.status !== 'termine' && '!border-danger/50')}>
            <div className="flex items-start gap-3">
              {i.critical && i.status !== 'termine' ? <AlertOctagon size={20} className="mt-0.5 shrink-0 text-danger" /> : i.status === 'termine' ? <Check size={20} className="mt-0.5 shrink-0 text-accent" /> : null}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold">{i.title}</span>
                  {i.critical && <Badge tone="danger">Critique</Badge>}
                </div>
                <div className="mt-0.5 text-[12.5px] text-muted">{AREAS[i.area]} · {STATUS[i.status]}{i.deadline ? ` · échéance ${fmtDate(i.deadline)}` : ''}</div>
                <div className={cx('mt-2 text-[13.5px]', !i.nextAction && i.status !== 'termine' && 'text-warn')}>{i.status === 'termine' ? 'Démarche terminée.' : i.nextAction ? `➜ ${i.nextAction}` : 'Prochaine étape à définir'}</div>
                {i.checklist.length > 0 && <div className="mt-2 flex items-center gap-2"><ProgressBar value={done / i.checklist.length} className="flex-1" /><span className="text-[12px] text-muted">{done}/{i.checklist.length}</span></div>}
              </div>
              <ChevronRight size={18} className="text-muted" />
            </div>
          </Card>
        )
      })}
      <AdminSheet open={!!sheet} onClose={() => setSheet(null)} item={sheet?.item} />
    </Page>
  )
}

function AdminSheet({ open, onClose, item }: { open: boolean; onClose: () => void; item?: AdminItem }) {
  const run = useAction()
  const { confirm } = useUI()
  const [f, setF] = useState<Partial<AdminItem>>({})
  const [c, setC] = useState('')
  useEffect(() => { if (open) { setF(item ? { ...item } : { title: '', area: 'autre', status: 'a_faire', critical: false, nextAction: '', notes: '', checklist: [] }); setC('') } }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    const ok = await run(async () => {
      if (!f.title?.trim()) throw new Error('Donne un titre.')
      const t = now()
      await db.admin.put({ ...(f as AdminItem), id: item?.id || uid(), title: f.title.trim(), checklist: f.checklist || [], createdAt: item?.createdAt || t, updatedAt: t })
    }, 'Enregistré')
    if (ok) onClose()
  }
  const addC = () => { if (c.trim()) { setF({ ...f, checklist: [...(f.checklist || []), { id: uid(), title: c.trim(), done: false }] }); setC('') } }
  return (
    <Sheet open={open} onClose={onClose} title={item ? item.title : 'Nouvelle démarche'} footer={<div className="flex gap-2">{item && !item.seedKey && <Button variant="danger" onClick={async () => { if (await confirm({ title: 'Supprimer cette démarche ?', danger: true, confirm: 'Supprimer' })) { await run(() => db.admin.delete(item.id)); onClose() } }}><Trash2 size={17} /></Button>}<Button className="flex-1" onClick={save}>Enregistrer</Button></div>}>
      <input className="field font-medium" placeholder="Titre" value={f.title || ''} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Domaine"><select className="field" value={f.area} onChange={(e) => setF({ ...f, area: e.target.value as AdminItem['area'] })}>{Object.entries(AREAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Statut"><select className="field" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as AdminItem['status'] })}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
      </div>
      <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={!!f.critical} onChange={(e) => setF({ ...f, critical: e.target.checked })} /> Priorité critique</label>
      <Field label="Prochaine action requise"><input className="field" placeholder="Ex. Appeler le bureau pour connaître la liste des pièces" value={f.nextAction || ''} onChange={(e) => setF({ ...f, nextAction: e.target.value })} /></Field>
      <div className="grid grid-cols-3 gap-2">
        <Field label="Échéance"><input className="field !px-2 text-[14px]" type="date" value={f.deadline || ''} onChange={(e) => setF({ ...f, deadline: e.target.value || undefined })} /></Field>
        <Field label="Rendez-vous"><input className="field !px-2 text-[14px]" type="date" value={f.appointmentDate || ''} onChange={(e) => setF({ ...f, appointmentDate: e.target.value || undefined })} /></Field>
        <Field label="Expiration"><input className="field !px-2 text-[14px]" type="date" value={f.expiryDate || ''} onChange={(e) => setF({ ...f, expiryDate: e.target.value || undefined })} /></Field>
      </div>
      <Field label="Liste des documents / étapes">
        <div className="space-y-1.5">
          {(f.checklist || []).map((x) => (
            <div key={x.id} className="flex items-center gap-2">
              <button onClick={() => setF({ ...f, checklist: f.checklist!.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y)) })} className={cx('grid h-6 w-6 place-items-center rounded-md border', x.done ? 'border-accent bg-accent text-accent-ink' : 'border-line')}>{x.done && <Check size={13} />}</button>
              <span className={cx('flex-1 text-[14px]', x.done && 'text-muted line-through')}>{x.title}</span>
              <button className="text-muted" onClick={() => setF({ ...f, checklist: f.checklist!.filter((y) => y.id !== x.id) })} aria-label="Retirer"><Trash2 size={14} /></button>
            </div>
          ))}
          <div className="flex gap-2"><input className="field" placeholder="Ajouter un document ou une étape" value={c} onChange={(e) => setC(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addC()} /><Button variant="soft" onClick={addC}><Plus size={17} /></Button></div>
        </div>
      </Field>
      <Field label="Notes"><textarea className="field" value={f.notes || ''} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
    </Sheet>
  )
}
