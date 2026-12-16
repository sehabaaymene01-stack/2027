import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Trash2, Sparkles, Camera, ArrowRight, Pencil } from 'lucide-react'
import { db, uid, now } from '../db/db'
import type { Snapshot, VisionItem } from '../db/types'
import { useKVState, useToday } from '../app/hooks'
import { Page, Card, Section, Button, IconButton, Sheet, Field, Empty, Chips, Chip, useAction, useUI, cx } from '../components/ui'
import { BlobImage, ImagePicker } from '../components/BlobImage'
import { fmtDate } from '../lib/dates'
import { fmtDA } from '../lib/money'
import { captureMetrics, SNAPSHOT_METRICS } from '../lib/snapshot'

export const VISION_SECTIONS = ['Ma vie en 2027', 'Mon corps', 'Mon esprit', 'Ma foi', 'Mon business', 'Ma liberté', 'Ma famille', 'Mon style de vie', 'Mes voyages', 'Mes accomplissements']

const fmtMetric = (key: string, v: number) => (key === 'savings' ? fmtDA(v) : key === 'weight' ? `${v} kg` : String(Math.round(v * 10) / 10))

export default function FutureMe() {
  const items = useLiveQuery(() => db.vision.toArray()) || []
  const snaps = useLiveQuery(() => db.snapshots.orderBy('date').toArray()) || []
  const [manifest, setManifest] = useKVState<string>('futureManifest', '')
  const [section, setSection] = useState('all')
  const [sheet, setSheet] = useState<{ item?: VisionItem; section?: string } | null>(null)
  const [editManifest, setEditManifest] = useState(false)
  const [snapOpen, setSnapOpen] = useState<{ s?: Snapshot } | null>(null)
  const affirmations = items.filter((i) => i.affirmation.trim())
  const sections = VISION_SECTIONS.filter((s) => section === 'all' || s === section)
  const extra = [...new Set(items.map((i) => i.section))].filter((s) => !VISION_SECTIONS.includes(s))
  return (
    <Page backTo="/more" eyebrow="Mon futur moi" title="Qui je deviens" subtitle="Ta vision, tes images, tes affirmations." actions={<IconButton label="Ajouter" onClick={() => setSheet({ section: section === 'all' ? VISION_SECTIONS[0] : section })} active><Plus size={20} /></IconButton>}>
      <Card className="relative overflow-hidden">
        <div className="eyebrow text-accent">Le 31 décembre 2027, je veux être…</div>
        {manifest ? <p className="mt-2 text-[16px] leading-relaxed whitespace-pre-line">{manifest}</p> : <p className="mt-2 text-[14.5px] text-muted">Décris l’homme que tu veux être à la fin de l’année : ton corps, ta foi, ton business, ta liberté, ta famille.</p>}
        <Button size="sm" variant="soft" className="mt-3" onClick={() => setEditManifest(true)}><Pencil size={14} /> {manifest ? 'Modifier' : 'Écrire'}</Button>
      </Card>

      {affirmations.length > 0 && (
        <Section title="Mes affirmations">
          <div className="no-scrollbar -mx-4 flex snap-x gap-2.5 overflow-x-auto px-4">
            {affirmations.map((a) => <div key={a.id} className="card min-w-[78%] snap-center p-4 text-[16px] leading-snug font-semibold">« {a.affirmation} »</div>)}
          </div>
        </Section>
      )}

      <Chips>
        <Chip active={section === 'all'} onClick={() => setSection('all')}>Tout</Chip>
        {[...VISION_SECTIONS, ...extra].map((s) => <Chip key={s} active={section === s} onClick={() => setSection(s)}>{s}</Chip>)}
      </Chips>

      {items.length === 0 && <Empty icon={<Sparkles size={22} />} title="Ton tableau de vision est vide" text="Ajoute des images et des légendes qui représentent la vie que tu construis." action={<Button size="sm" onClick={() => setSheet({ section: VISION_SECTIONS[0] })}>Ajouter une image</Button>} />}
      {[...sections, ...(section === 'all' ? extra : [])].map((s) => {
        const its = items.filter((i) => i.section === s)
        if (!its.length) return null
        return (
          <Section key={s} title={s} action={<button className="text-[13px] font-semibold text-accent" onClick={() => setSheet({ section: s })}>Ajouter</button>}>
            <div className="grid grid-cols-2 gap-2.5">
              {its.map((i) => (
                <button key={i.id} onClick={() => setSheet({ item: i })} className={cx('card relative overflow-hidden text-left', i.image ? 'aspect-square' : 'p-3.5')}>
                  {i.image && <BlobImage blob={i.image} className="absolute inset-0 h-full w-full object-cover" />}
                  {i.image && <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />}
                  <div className={cx(i.image && 'absolute inset-x-0 bottom-0 p-3 text-white')}>
                    <div className="text-[14px] leading-snug font-semibold">{i.caption || '—'}</div>
                  </div>
                </button>
              ))}
            </div>
          </Section>
        )
      })}

      <Section title="Départ vs aujourd’hui" action={<button className="text-[13px] font-semibold text-accent" onClick={() => setSnapOpen({})}>Nouveau point</button>}>
        <Comparison snaps={snaps} onOpen={(s) => setSnapOpen({ s })} onNew={() => setSnapOpen({})} />
      </Section>

      <VisionSheet open={!!sheet} onClose={() => setSheet(null)} item={sheet?.item} section={sheet?.section} />
      <ManifestSheet open={editManifest} onClose={() => setEditManifest(false)} value={manifest || ''} onSave={setManifest} />
      <SnapshotSheet open={!!snapOpen} onClose={() => setSnapOpen(null)} snap={snapOpen?.s} first={snaps.length === 0} />
    </Page>
  )
}

function Comparison({ snaps, onOpen, onNew }: { snaps: Snapshot[]; onOpen: (s: Snapshot) => void; onNew: () => void }) {
  const t = useToday()
  const current = useLiveQuery(() => captureMetrics(t), [t])
  if (snaps.length === 0)
    return <Empty icon={<Camera size={22} />} title="Aucun point de départ" text="Enregistre ta situation initiale (texte, photo et mesures réelles du moment) pour voir ton évolution." action={<Button size="sm" onClick={onNew}>Enregistrer mon point de départ</Button>} />
  const first = snaps[0]
  const rows = SNAPSHOT_METRICS.filter((m) => first.metrics[m.key] !== undefined || current?.[m.key] !== undefined)
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        <Card onClick={() => onOpen(first)}>
          <div className="eyebrow">Départ · {fmtDate(first.date)}</div>
          {first.image && <BlobImage blob={first.image} className="mt-2 aspect-square w-full rounded-xl object-cover" />}
          <p className="mt-2 line-clamp-4 text-[13px] text-muted">{first.text || first.label}</p>
        </Card>
        {snaps.length > 1 ? (
          <Card onClick={() => onOpen(snaps[snaps.length - 1])}>
            <div className="eyebrow text-accent">Dernier point · {fmtDate(snaps[snaps.length - 1].date)}</div>
            {snaps[snaps.length - 1].image && <BlobImage blob={snaps[snaps.length - 1].image} className="mt-2 aspect-square w-full rounded-xl object-cover" />}
            <p className="mt-2 line-clamp-4 text-[13px] text-muted">{snaps[snaps.length - 1].text || snaps[snaps.length - 1].label}</p>
          </Card>
        ) : (
          <button onClick={onNew} className="card grid place-items-center p-4 text-center text-[13px] text-muted"><span><Camera size={20} className="mx-auto mb-2 text-accent" />Ajoute un nouveau point pour comparer</span></button>
        )}
      </div>
      {rows.length > 0 && (
        <Card padded={false}>
          <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-3 gap-y-2.5 p-4 text-[13.5px]">
            <span className="text-[11.5px] text-muted uppercase">Mesure</span><span className="text-right text-[11.5px] text-muted uppercase">Départ</span><span /><span className="text-right text-[11.5px] text-muted uppercase">Aujourd’hui</span>
            {rows.map((m) => {
              const a = first.metrics[m.key]
              const b = current?.[m.key]
              const better = a !== undefined && b !== undefined && b !== a ? (m.better === 'up' ? b > a : b < a) : null
              return [
                <span key={m.key + 'l'}>{m.label}</span>,
                <span key={m.key + 'a'} className="text-right text-muted tabular">{a !== undefined ? fmtMetric(m.key, a) : '—'}</span>,
                <ArrowRight key={m.key + 'x'} size={13} className="text-muted" />,
                <span key={m.key + 'b'} className={cx('text-right font-semibold tabular', better === true && 'text-accent')}>{b !== undefined ? fmtMetric(m.key, b) : '—'}</span>,
              ]
            })}
          </div>
          <p className="border-t border-line px-4 py-2.5 text-[11.5px] text-muted">« Aujourd’hui » est calculé en direct à partir de tes données. Une mesure sans donnée affiche « — ».</p>
        </Card>
      )}
      {snaps.length > 2 && <div className="text-[12.5px] text-muted">{snaps.length} points enregistrés : {snaps.map((s) => <button key={s.id} className="mr-2 underline" onClick={() => onOpen(s)}>{fmtDate(s.date)}</button>)}</div>}
    </>
  )
}

function VisionSheet({ open, onClose, item, section }: { open: boolean; onClose: () => void; item?: VisionItem; section?: string }) {
  const run = useAction()
  const { confirm } = useUI()
  const [f, setF] = useState<Partial<VisionItem>>({})
  useEffect(() => { if (open) setF(item ? { ...item } : { section: section || VISION_SECTIONS[0], caption: '', affirmation: '' }) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    const ok = await run(async () => {
      if (!f.caption?.trim() && !f.image && !f.affirmation?.trim()) throw new Error('Ajoute une image, une légende ou une affirmation.')
      const ts = now()
      await db.vision.put({ id: item?.id || uid(), section: f.section || VISION_SECTIONS[0], image: f.image, caption: (f.caption || '').trim(), affirmation: (f.affirmation || '').trim(), createdAt: item?.createdAt || ts, updatedAt: ts })
    }, 'Vision enregistrée')
    if (ok) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={item ? 'Élément de vision' : 'Nouvelle vision'} footer={<div className="flex gap-2">{item && <Button variant="danger" onClick={async () => { if (await confirm({ title: 'Retirer cet élément ?', danger: true, confirm: 'Retirer' })) { await run(() => db.vision.delete(item.id)); onClose() } }}><Trash2 size={17} /></Button>}<Button className="flex-1" onClick={save}>Enregistrer</Button></div>}>
      <Field label="Section"><select className="field" value={f.section} onChange={(e) => setF({ ...f, section: e.target.value })}>{VISION_SECTIONS.map((s) => <option key={s}>{s}</option>)}</select></Field>
      <Field label="Image">
        {f.image ? <div className="relative"><BlobImage blob={f.image} className="max-h-64 w-full rounded-2xl object-cover" /><Button size="sm" variant="outline" className="absolute top-2 right-2 !bg-bg2" onClick={() => setF({ ...f, image: undefined })}>Retirer</Button></div> : <ImagePicker onPick={(image) => setF({ ...f, image })} />}
      </Field>
      <Field label="Légende"><input className="field" placeholder="Ex. Mon corps sec et fort" value={f.caption || ''} onChange={(e) => setF({ ...f, caption: e.target.value })} /></Field>
      <Field label="Affirmation"><textarea className="field !min-h-[70px]" placeholder="Ex. Je suis discipliné et je tiens mes promesses." value={f.affirmation || ''} onChange={(e) => setF({ ...f, affirmation: e.target.value })} /></Field>
    </Sheet>
  )
}

function ManifestSheet({ open, onClose, value, onSave }: { open: boolean; onClose: () => void; value: string; onSave: (v: string) => Promise<void> }) {
  const [v, setV] = useState('')
  const run = useAction()
  useEffect(() => { if (open) setV(value) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open={open} onClose={onClose} title="Le 31 décembre 2027, je veux être…" footer={<Button className="w-full" onClick={async () => { if (await run(() => onSave(v.trim()), 'Enregistré')) onClose() }}>Enregistrer</Button>}>
      <textarea className="field !min-h-[260px] text-[15.5px] leading-relaxed" autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder={'Un homme discipliné, fort et en forme.\nProche d’Allah, avec 20 Hizb mémorisés.\nLibéré du tabac.\nÀ la tête d’un business rentable…'} />
    </Sheet>
  )
}

function SnapshotSheet({ open, onClose, snap, first }: { open: boolean; onClose: () => void; snap?: Snapshot; first: boolean }) {
  const t = useToday()
  const run = useAction()
  const { confirm } = useUI()
  const [f, setF] = useState<Partial<Snapshot>>({})
  useEffect(() => { if (open) setF(snap ? { ...snap } : { date: t, label: first ? 'Point de départ' : 'Point d’étape', text: '' }) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    const ok = await run(async () => {
      const ts = now()
      const metrics = snap ? snap.metrics : await captureMetrics(f.date || t)
      await db.snapshots.put({ id: snap?.id || uid(), date: f.date || t, label: f.label || '', text: f.text || '', image: f.image, metrics, createdAt: snap?.createdAt || ts, updatedAt: ts })
    }, 'Point enregistré')
    if (ok) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={snap ? snap.label || 'Point' : first ? 'Mon point de départ' : 'Nouveau point d’étape'} footer={<div className="flex gap-2">{snap && <Button variant="danger" onClick={async () => { if (await confirm({ title: 'Supprimer ce point ?', danger: true, confirm: 'Supprimer' })) { await run(() => db.snapshots.delete(snap.id)); onClose() } }}><Trash2 size={17} /></Button>}<Button className="flex-1" onClick={save}>Enregistrer</Button></div>}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Titre"><input className="field" value={f.label || ''} onChange={(e) => setF({ ...f, label: e.target.value })} /></Field>
        <Field label="Date"><input className="field" type="date" value={f.date || ''} disabled={!!snap} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
      </div>
      <Field label="Ma situation"><textarea className="field !min-h-[120px]" placeholder="Où j’en suis : corps, habitudes, finances, foi, état d’esprit…" value={f.text || ''} onChange={(e) => setF({ ...f, text: e.target.value })} /></Field>
      <Field label="Photo">
        {f.image ? <div className="relative"><BlobImage blob={f.image} className="max-h-64 w-full rounded-2xl object-cover" /><Button size="sm" variant="outline" className="absolute top-2 right-2 !bg-bg2" onClick={() => setF({ ...f, image: undefined })}>Retirer</Button></div> : <ImagePicker onPick={(image) => setF({ ...f, image })} />}
      </Field>
      {snap ? (
        <Field label="Mesures capturées">
          <div className="space-y-1 text-[13.5px]">{SNAPSHOT_METRICS.filter((m) => snap.metrics[m.key] !== undefined).map((m) => <div key={m.key} className="flex justify-between"><span className="text-muted">{m.label}</span><span className="tabular">{fmtMetric(m.key, snap.metrics[m.key])}</span></div>)}</div>
        </Field>
      ) : (
        <p className="text-[12.5px] text-muted">Les mesures réelles disponibles à cette date (poids, épargne, Hizb, livres…) seront capturées automatiquement.</p>
      )}
    </Sheet>
  )
}
