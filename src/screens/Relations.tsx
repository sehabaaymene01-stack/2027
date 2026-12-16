import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Heart, Users, Phone, Trash2, Gift, Lightbulb, Check, CalendarHeart } from 'lucide-react'
import { db, uid, now } from '../db/db'
import type { ContactLog, NoteItem, Person } from '../db/types'
import { useToday } from '../app/hooks'
import { Page, Card, Section, Button, IconButton, Segmented, Sheet, Field, Empty, Badge, List, useAction, useUI, cx } from '../components/ui'
import { fmtDate, diffDays, addDays, nextOccurrence } from '../lib/dates'

const REL: Record<Person['relation'], string> = { famille: 'Famille', couple: 'Couple', ami: 'Ami·e' }
const KIND: Record<ContactLog['kind'], string> = { appel: 'Appel', visite: 'Visite', message: 'Message', activite: 'Activité ensemble' }
const SPACES = [
  { key: 'relations-idees', label: 'Idées d’activités en famille', icon: Lightbulb },
  { key: 'relations-cadeaux', label: 'Idées de cadeaux', icon: Gift },
  { key: 'relations-notes', label: 'Notes sur mes relations', icon: Heart },
]

export default function Relations() {
  const t = useToday()
  const [tab, setTab] = useState<'personnes' | 'idees'>('personnes')
  const people = useLiveQuery(() => db.people.toArray()) || []
  const contacts = useLiveQuery(() => db.contacts.toArray()) || []
  const [pSheet, setPSheet] = useState<{ p?: Person } | null>(null)
  const [log, setLog] = useState<Person | null>(null)
  const lastContact = (id: string) => contacts.filter((c) => c.personId === id).sort((a, b) => b.date.localeCompare(a.date))[0]
  const upcoming = people.flatMap((p) => p.importantDates.map((d) => ({ p, d, next: nextOccurrence(d.date, t) }))).map((x) => ({ ...x, n: diffDays(t, x.next) })).filter((x) => x.n <= 45).sort((a, b) => a.n - b.n)
  const monthContacts = contacts.filter((c) => c.date >= addDays(t, -29)).length
  return (
    <Page backTo="/more" eyebrow="Relations" title="Famille & relations" subtitle="Être présent pour ceux qui comptent. Espace privé." actions={tab === 'personnes' ? <IconButton label="Ajouter une personne" onClick={() => setPSheet({})} active><Plus size={20} /></IconButton> : undefined}>
      <Segmented value={tab} onChange={setTab} options={[{ value: 'personnes', label: 'Personnes' }, { value: 'idees', label: 'Idées & notes' }]} />
      {tab === 'personnes' ? (
        <>
          <Card className="!py-3 text-[14px]"><span className="font-semibold tabular">{monthContacts}</span> <span className="text-muted">moment(s) de contact enregistré(s) sur 30 jours</span></Card>
          {upcoming.length > 0 && (
            <Section title="Dates importantes à venir">
              <List>{upcoming.map((u) => (
                <div key={u.d.id} className="flex items-center gap-3 px-4 py-3">
                  <CalendarHeart size={18} className={u.n <= 7 ? 'text-accent' : 'text-muted'} />
                  <span className="flex-1 text-[14px]">{u.d.label} · {u.p.name}</span>
                  <span className="text-[12.5px] text-muted">{u.n === 0 ? 'aujourd’hui' : `${fmtDate(u.next)} · J-${u.n}`}</span>
                </div>
              ))}</List>
            </Section>
          )}
          {people.length === 0 ? (
            <Empty icon={<Users size={22} />} title="Aucune personne" text="Ajoute ta famille, tes sœurs, tes proches, pour noter les moments partagés et les dates importantes." action={<Button size="sm" onClick={() => setPSheet({})}>Ajouter</Button>} />
          ) : (
            people.sort((a, b) => a.name.localeCompare(b.name)).map((p) => {
              const lc = lastContact(p.id)
              const days = lc ? diffDays(lc.date, t) : null
              return (
                <Card key={p.id}>
                  <button className="flex w-full items-center gap-3 text-left" onClick={() => setPSheet({ p })}>
                    <span className="grid h-11 w-11 place-items-center rounded-full bg-accent-soft text-[16px] font-bold text-accent">{p.name.slice(0, 1).toUpperCase()}</span>
                    <span className="flex-1"><span className="block font-semibold">{p.name}</span><span className="text-[12.5px] text-muted">{REL[p.relation]}{p.role ? ` · ${p.role}` : ''}</span></span>
                  </button>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className={cx('text-[12.5px]', days !== null && days > 14 ? 'text-warn' : 'text-muted')}>{days === null ? 'Aucun contact enregistré' : days === 0 ? 'Contact aujourd’hui' : `Dernier contact il y a ${days} j (${KIND[lc!.kind].toLowerCase()})`}</span>
                    <Button size="sm" variant="soft" onClick={() => setLog(p)}><Phone size={14} /> Noter</Button>
                  </div>
                </Card>
              )
            })
          )}
        </>
      ) : (
        <Ideas />
      )}
      <PersonSheet open={!!pSheet} onClose={() => setPSheet(null)} p={pSheet?.p} contacts={contacts} />
      <ContactSheet person={log} onClose={() => setLog(null)} />
    </Page>
  )
}

function PersonSheet({ open, onClose, p, contacts }: { open: boolean; onClose: () => void; p?: Person; contacts: ContactLog[] }) {
  const run = useAction()
  const { confirm } = useUI()
  const [f, setF] = useState<Partial<Person>>({})
  const [d, setD] = useState({ label: '', date: '' })
  useEffect(() => { if (open) { setF(p ? { ...p } : { name: '', relation: 'famille', role: '', importantDates: [], notes: '' }); setD({ label: '', date: '' }) } }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    const ok = await run(async () => {
      if (!f.name?.trim()) throw new Error('Indique un prénom.')
      const ts = now()
      await db.people.put({ ...(f as Person), id: p?.id || uid(), name: f.name.trim(), importantDates: f.importantDates || [], createdAt: p?.createdAt || ts, updatedAt: ts })
    }, 'Enregistré')
    if (ok) onClose()
  }
  const history = p ? contacts.filter((c) => c.personId === p.id).sort((a, b) => b.date.localeCompare(a.date)) : []
  return (
    <Sheet open={open} onClose={onClose} title={p ? p.name : 'Nouvelle personne'} footer={<div className="flex gap-2">{p && <Button variant="danger" onClick={async () => { if (await confirm({ title: `Supprimer ${p.name} ?`, text: 'Son historique de contacts sera aussi supprimé.', danger: true, confirm: 'Supprimer' })) { await run(async () => { await db.contacts.where('personId').equals(p.id).delete(); await db.people.delete(p.id) }); onClose() } }}><Trash2 size={17} /></Button>}<Button className="flex-1" onClick={save}>Enregistrer</Button></div>}>
      <input className="field font-medium" placeholder="Prénom" value={f.name || ''} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Relation"><select className="field" value={f.relation} onChange={(e) => setF({ ...f, relation: e.target.value as Person['relation'] })}>{Object.entries(REL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Rôle"><input className="field" placeholder="Sœur, mère…" value={f.role || ''} onChange={(e) => setF({ ...f, role: e.target.value })} /></Field>
      </div>
      <Field label="Dates importantes">
        <div className="space-y-1.5">
          {(f.importantDates || []).map((x) => <div key={x.id} className="flex items-center gap-2 text-[14px]"><span className="flex-1">{x.label} · {fmtDate(x.date)}</span><button className="text-muted" aria-label="Retirer" onClick={() => setF({ ...f, importantDates: f.importantDates!.filter((y) => y.id !== x.id) })}><Trash2 size={14} /></button></div>)}
          <div className="flex gap-2">
            <input className="field" placeholder="Anniversaire…" value={d.label} onChange={(e) => setD({ ...d, label: e.target.value })} />
            <input className="field !w-40" type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} />
            <Button variant="soft" onClick={() => { if (d.label.trim() && d.date) { setF({ ...f, importantDates: [...(f.importantDates || []), { id: uid(), label: d.label.trim(), date: d.date }] }); setD({ label: '', date: '' }) } }}><Plus size={17} /></Button>
          </div>
        </div>
      </Field>
      <Field label="Notes"><textarea className="field" placeholder="Ce qui compte pour cette personne, comment l’aider…" value={f.notes || ''} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      {history.length > 0 && (
        <Field label="Historique">
          <div className="space-y-1">{history.slice(0, 15).map((c) => <div key={c.id} className="flex items-center gap-2 text-[13.5px]"><span className="flex-1">{fmtDate(c.date)} · {KIND[c.kind]}{c.note ? ` — ${c.note}` : ''}</span><button className="text-muted" aria-label="Supprimer" onClick={() => db.contacts.delete(c.id)}><Trash2 size={13} /></button></div>)}</div>
        </Field>
      )}
    </Sheet>
  )
}

function ContactSheet({ person, onClose }: { person: Person | null; onClose: () => void }) {
  const run = useAction()
  const t = useToday()
  const [kind, setKind] = useState<ContactLog['kind']>('appel')
  const [date, setDate] = useState(t)
  const [note, setNote] = useState('')
  useEffect(() => { if (person) { setKind('appel'); setDate(t); setNote('') } }, [person]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    const ok = await run(() => db.contacts.add({ id: uid(), personId: person!.id, date, kind, note, createdAt: now() }), 'Moment enregistré')
    if (ok) onClose()
  }
  return (
    <Sheet open={!!person} onClose={onClose} title={person ? `Contact avec ${person.name}` : ''} footer={<Button className="w-full" onClick={save}>Enregistrer</Button>}>
      <div className="grid grid-cols-2 gap-2">{(Object.keys(KIND) as ContactLog['kind'][]).map((k) => <Button key={k} variant={kind === k ? 'primary' : 'soft'} onClick={() => setKind(k)}>{KIND[k]}</Button>)}</div>
      <Field label="Date"><input className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label="Note"><input className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Facultatif" /></Field>
    </Sheet>
  )
}

function Ideas() {
  const notes = useLiveQuery(() => db.notes.where('space').startsWith('relations-').toArray()) || []
  const [space, setSpace] = useState(SPACES[0].key)
  const [text, setText] = useState('')
  const run = useAction()
  const list = notes.filter((n) => n.space === space).sort((a, b) => Number(a.done) - Number(b.done) || b.createdAt - a.createdAt)
  const add = () => run(async () => {
    if (!text.trim()) return
    const ts = now()
    const n: NoteItem = { id: uid(), space, title: text.trim(), content: '', done: false, createdAt: ts, updatedAt: ts }
    await db.notes.add(n)
    setText('')
  })
  const cur = SPACES.find((s) => s.key === space)!
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {SPACES.map((s) => { const I = s.icon; return <button key={s.key} onClick={() => setSpace(s.key)} className={cx('card flex flex-col items-center gap-1.5 px-2 py-3 text-center text-[11.5px] font-medium', space === s.key && '!border-accent text-accent')}><I size={19} />{s.label}</button> })}
      </div>
      <div className="flex gap-2"><input className="field" placeholder={cur.label} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} /><Button onClick={add} aria-label="Ajouter"><Plus size={18} /></Button></div>
      {list.length === 0 ? <Empty title="Rien pour l’instant" text="Note les idées dès qu’elles viennent." /> : (
        <List>{list.map((n) => (
          <div key={n.id} className="flex items-center gap-3 px-4 py-3">
            <button aria-label="Fait" onClick={() => db.notes.update(n.id, { done: !n.done, updatedAt: now() })} className={cx('grid h-6 w-6 shrink-0 place-items-center rounded-full border-2', n.done ? 'border-accent bg-accent text-accent-ink' : 'border-line')}>{n.done && <Check size={13} strokeWidth={3} />}</button>
            <span className={cx('flex-1 text-[14.5px]', n.done && 'text-muted line-through')}>{n.title}</span>
            {n.done && <Badge tone="accent">Fait</Badge>}
            <button className="text-muted" aria-label="Supprimer" onClick={() => db.notes.delete(n.id)}><Trash2 size={15} /></button>
          </div>
        ))}</List>
      )}
    </>
  )
}
