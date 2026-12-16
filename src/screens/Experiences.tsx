import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Compass, Check, Trash2, LayoutGrid, List as ListIcon } from 'lucide-react'
import { db, uid, now } from '../db/db'
import type { BucketItem, Priority } from '../db/types'
import { Page, Card, Stat, Button, IconButton, Chips, Chip, Empty, Sheet, Field, Toggle, ProgressBar, List, useAction, useUI, cx } from '../components/ui'
import { PrioritySelect, PriorityBadge } from '../components/meta'
import { BlobImage, ImagePicker } from '../components/BlobImage'
import { fmtDate, today } from '../lib/dates'

const CATS = ['Voyage', 'Aventure', 'Spiritualité', 'Sport', 'Famille', 'Apprentissage', 'Business', 'Créativité', 'Bien-être', 'Autre']

export default function Experiences() {
  const items = useLiveQuery(() => db.bucket.toArray()) || []
  const [filter, setFilter] = useState<'todo' | 'done' | 'all'>('todo')
  const [cat, setCat] = useState('all')
  const [grid, setGrid] = useState(true)
  const [sheet, setSheet] = useState<{ item?: BucketItem } | null>(null)
  const done = items.filter((i) => i.done).length
  const list = items.filter((i) => (filter === 'all' ? true : filter === 'done' ? i.done : !i.done)).filter((i) => cat === 'all' || i.category === cat).sort((a, b) => Number(a.done) - Number(b.done) || (a.targetDate || '9').localeCompare(b.targetDate || '9'))
  return (
    <Page backTo="/more" eyebrow="Expériences" title="Bucket list" subtitle="100 choses à vivre. Une vie bien remplie se construit ici." actions={<div className="flex gap-1.5"><IconButton label="Changer la vue" onClick={() => setGrid(!grid)}>{grid ? <ListIcon size={18} /> : <LayoutGrid size={18} />}</IconButton><IconButton label="Ajouter" onClick={() => setSheet({})} active><Plus size={20} /></IconButton></div>}>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Total" value={`${items.length}/100`} />
        <Stat label="Vécues" value={done} accent />
        <Stat label="Restantes" value={items.length - done} />
      </div>
      <Card className="!py-3"><div className="mb-1.5 flex justify-between text-[13px]"><span>Progression</span><span className="text-muted">{items.length ? Math.round((done / items.length) * 100) : 0} %</span></div><ProgressBar value={items.length ? done / items.length : 0} /></Card>
      <Chips>
        {(['todo', 'done', 'all'] as const).map((f) => <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>{{ todo: 'À vivre', done: 'Vécues', all: 'Toutes' }[f]}</Chip>)}
        <span className="mx-1 w-px shrink-0 bg-line" />
        <Chip active={cat === 'all'} onClick={() => setCat('all')}>Toutes catégories</Chip>
        {CATS.map((c) => <Chip key={c} active={cat === c} onClick={() => setCat(c)}>{c}</Chip>)}
      </Chips>
      {list.length === 0 ? (
        <Empty icon={<Compass size={22} />} title="Ta liste est vide" text="Écris les expériences que tu veux absolument vivre." action={<Button size="sm" onClick={() => setSheet({})}>Ajouter une expérience</Button>} />
      ) : grid ? (
        <div className="grid grid-cols-2 gap-2.5">
          {list.map((i) => (
            <button key={i.id} onClick={() => setSheet({ item: i })} className="card relative flex aspect-[4/5] flex-col justify-end overflow-hidden p-3 text-left">
              {i.photo ? <BlobImage blob={i.photo} className="absolute inset-0 h-full w-full object-cover" /> : <div className="absolute inset-0" style={{ background: `linear-gradient(160deg, var(--card2), var(--card))` }} />}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
              {i.done && <span className="absolute top-2.5 right-2.5 grid h-7 w-7 place-items-center rounded-full bg-accent text-accent-ink"><Check size={15} strokeWidth={3} /></span>}
              <div className="relative">
                <div className="text-[11px] font-semibold tracking-wide text-white/70 uppercase">{i.category}</div>
                <div className="text-[14.5px] leading-snug font-semibold text-white">{i.title}</div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <List>
          {list.map((i) => (
            <button key={i.id} onClick={() => setSheet({ item: i })} className="flex w-full items-center gap-3 px-4 py-3 text-left">
              <span className={cx('grid h-6 w-6 shrink-0 place-items-center rounded-full border-2', i.done ? 'border-accent bg-accent text-accent-ink' : 'border-line')}>{i.done && <Check size={13} strokeWidth={3} />}</span>
              <span className="flex-1"><span className={cx('block text-[14.5px]', i.done && 'text-muted line-through')}>{i.title}</span><span className="text-[12px] text-muted">{i.category}{i.targetDate ? ` · ${fmtDate(i.targetDate)}` : ''}</span></span>
              {!i.done && i.priority !== 'moyenne' && <PriorityBadge p={i.priority} />}
            </button>
          ))}
        </List>
      )}
      <BucketSheet open={!!sheet} onClose={() => setSheet(null)} item={sheet?.item} />
    </Page>
  )
}

function BucketSheet({ open, onClose, item }: { open: boolean; onClose: () => void; item?: BucketItem }) {
  const run = useAction()
  const { confirm } = useUI()
  const [f, setF] = useState<Partial<BucketItem>>({})
  useEffect(() => { if (open) setF(item ? { ...item } : { title: '', description: '', category: 'Aventure', priority: 'moyenne', done: false, memory: '' }) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    const ok = await run(async () => {
      if (!f.title?.trim()) throw new Error('Donne un titre.')
      if (!item && (await db.bucket.count()) >= 100) throw new Error('Ta liste contient déjà 100 expériences. Termine ou retire-en une.')
      const t = now()
      await db.bucket.put({ id: item?.id || uid(), title: f.title.trim(), description: f.description || '', category: f.category || 'Autre', priority: f.priority || 'moyenne', targetDate: f.targetDate, done: !!f.done, doneAt: f.done ? f.doneAt || today() : undefined, photo: f.photo, memory: f.memory || '', createdAt: item?.createdAt || t, updatedAt: t })
    }, 'Enregistré')
    if (ok) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={item ? 'Expérience' : 'Nouvelle expérience'} footer={<div className="flex gap-2">{item && <Button variant="danger" onClick={async () => { if (await confirm({ title: 'Retirer cette expérience ?', danger: true, confirm: 'Retirer' })) { await run(() => db.bucket.delete(item.id)); onClose() } }}><Trash2 size={17} /></Button>}<Button className="flex-1" onClick={save}>Enregistrer</Button></div>}>
      <input className="field text-[17px] font-medium" placeholder="Ex. Voir les aurores boréales" value={f.title || ''} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <textarea className="field !min-h-[70px]" placeholder="Description" value={f.description || ''} onChange={(e) => setF({ ...f, description: e.target.value })} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Catégorie"><select className="field" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Priorité"><PrioritySelect value={(f.priority as Priority) || 'moyenne'} onChange={(priority) => setF({ ...f, priority })} /></Field>
      </div>
      <Field label="Date visée"><input className="field" type="date" value={f.targetDate || ''} onChange={(e) => setF({ ...f, targetDate: e.target.value || undefined })} /></Field>
      <div className="card px-4 py-1"><Toggle checked={!!f.done} onChange={(done) => setF({ ...f, done, doneAt: done ? f.doneAt || today() : undefined })} label="Expérience vécue" /></div>
      {f.done && <Field label="Date"><input className="field" type="date" value={f.doneAt || ''} onChange={(e) => setF({ ...f, doneAt: e.target.value })} /></Field>}
      <Field label="Photo">
        {f.photo ? <div className="relative"><BlobImage blob={f.photo} className="max-h-56 w-full rounded-2xl object-cover" /><Button size="sm" variant="outline" className="absolute top-2 right-2 !bg-bg2" onClick={() => setF({ ...f, photo: undefined })}>Retirer</Button></div> : <ImagePicker onPick={(photo) => setF({ ...f, photo })} />}
      </Field>
      {f.done && <Field label="Mon souvenir"><textarea className="field" placeholder="Ce que j’ai ressenti, ce que je retiens…" value={f.memory || ''} onChange={(e) => setF({ ...f, memory: e.target.value })} /></Field>}
    </Sheet>
  )
}
