import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Trash2, PenLine, Smile } from 'lucide-react'
import { db, uid, now } from '../db/db'
import type { CalendarEvent } from '../db/types'
import { useRoute, navigate } from '../app/router'
import { useToday } from '../app/hooks'
import { Page, Section, List, Card, Sheet, Field, Button, Empty, DayStatusButton, useAction, useUI } from '../components/ui'
import { TaskRow, TaskSheet } from '../components/TaskSheet'
import { JournalSheet, MoodSheet, MOODS } from '../components/QuickSheets'
import { fmtLong, addDays, toISO } from '../lib/dates'
import { isScheduled } from '../lib/habits'
import { setHabitStatus, nextStatus } from '../db/actions'
import { ACHIEVEMENTS } from '../lib/achievements'

export function EventSheet({ open, onClose, date, event }: { open: boolean; onClose: () => void; date: string; event?: CalendarEvent }) {
  const run = useAction()
  const [f, setF] = useState<Partial<CalendarEvent>>({})
  useEffect(() => {
    if (open) setF(event ? { ...event } : { date, title: '', kind: 'evenement', note: '' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  const save = async () => {
    const ok = await run(async () => {
      if (!f.title?.trim()) throw new Error('Donne un titre.')
      const t = now()
      await db.events.put({ id: event?.id || uid(), date: f.date || date, title: f.title.trim(), kind: f.kind || 'evenement', note: f.note || '', createdAt: event?.createdAt || t, updatedAt: t })
    }, 'Événement enregistré')
    if (ok) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={event ? 'Modifier l’événement' : 'Nouvel événement'} footer={<Button className="w-full" onClick={save}>Enregistrer</Button>}>
      <input className="field" placeholder="Titre" value={f.title || ''} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date">
          <input className="field" type="date" value={f.date || ''} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </Field>
        <Field label="Type">
          <select className="field" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as CalendarEvent['kind'] })}>
            <option value="evenement">Événement</option>
            <option value="rdv">Rendez-vous</option>
            <option value="anniversaire">Anniversaire</option>
            <option value="accomplissement">Accomplissement</option>
          </select>
        </Field>
      </div>
      <textarea className="field" placeholder="Note" value={f.note || ''} onChange={(e) => setF({ ...f, note: e.target.value })} />
    </Sheet>
  )
}

export default function DayView() {
  const { parts } = useRoute()
  const t = useToday()
  const d = parts[1] || t
  const run = useAction()
  const { confirm } = useUI()
  const [taskSheet, setTaskSheet] = useState<{ task?: import('../db/types').Task } | null>(null)
  const [journal, setJournal] = useState<import('../db/types').JournalEntry | null | 'new'>(null)
  const [event, setEvent] = useState<CalendarEvent | null | 'new'>(null)
  const [mood, setMood] = useState(false)
  const data = useLiveQuery(async () => {
    const [tasks, habits, recs, entries, events, m, ach, workouts, bizTx] = await Promise.all([
      db.tasks.where('date').equals(d).toArray(),
      db.habits.toArray(),
      db.habitRecords.where('date').equals(d).toArray(),
      db.journal.where('date').equals(d).toArray(),
      db.events.where('date').equals(d).toArray(),
      db.moods.where('date').equals(d).first(),
      db.achievements.toArray(),
      db.workouts.where('date').equals(d).toArray(),
      db.bizTx.where('date').equals(d).toArray(),
    ])
    return { tasks, habits, recs, entries, events, m, ach: ach.filter((a) => toISO(new Date(a.unlockedAt)) === d), workouts, bizTx }
  }, [d])
  if (!data) return null
  const recMap = new Map(data.recs.map((r) => [r.habitId, r.status]))
  const habits = data.habits.filter((h) => isScheduled(h, d) && (!h.archived || recMap.has(h.id)))
  return (
    <Page backTo="/calendar" eyebrow="Journée" title={fmtLong(d)} actions={
      <div className="flex gap-1">
        <Button size="sm" variant="outline" onClick={() => navigate('/day/' + addDays(d, -1), true)}>‹</Button>
        <Button size="sm" variant="outline" onClick={() => navigate('/day/' + addDays(d, 1), true)}>›</Button>
      </div>
    }>
      <div className="grid grid-cols-3 gap-2">
        <Button variant="soft" size="sm" onClick={() => setTaskSheet({})}><Plus size={14} /> Tâche</Button>
        <Button variant="soft" size="sm" onClick={() => setJournal('new')}><PenLine size={14} /> Journal</Button>
        <Button variant="soft" size="sm" onClick={() => setMood(true)}><Smile size={14} /> État</Button>
      </div>
      {data.m && (
        <Card>
          <div className="flex items-center gap-3">
            <span className="text-3xl">{MOODS[data.m.mood - 1]}</span>
            <div className="text-[14px]">Énergie {data.m.energy}/5{data.m.note && <div className="text-muted">{data.m.note}</div>}</div>
          </div>
        </Card>
      )}
      {data.ach.length > 0 && (
        <Card>
          {data.ach.map((a) => (
            <div key={a.key} className="text-[14px]">🏆 {ACHIEVEMENTS.find((x) => x.key === a.key)?.title}</div>
          ))}
        </Card>
      )}
      <Section title="Événements" action={<button className="text-accent" onClick={() => setEvent('new')} aria-label="Ajouter un événement"><Plus size={16} /></button>}>
        {data.events.length ? (
          <List>
            {data.events.map((e) => (
              <div key={e.id} className="flex items-center gap-3 px-4 py-3">
                <button className="flex-1 text-left" onClick={() => setEvent(e)}>
                  <div className="text-[15px] font-medium">{e.title}</div>
                  {e.note && <div className="text-[12.5px] text-muted">{e.note}</div>}
                </button>
                <button className="text-muted" aria-label="Supprimer" onClick={async () => (await confirm({ title: 'Supprimer cet événement ?', danger: true, confirm: 'Supprimer' })) && run(() => db.events.delete(e.id))}>
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </List>
        ) : <p className="px-1 text-[13.5px] text-muted">Aucun événement.</p>}
      </Section>
      <Section title={`Tâches · ${data.tasks.filter((x) => x.done).length}/${data.tasks.length}`}>
        {data.tasks.length ? (
          <List>
            {data.tasks.map((x) => <TaskRow key={x.id} task={x} onEdit={(task) => setTaskSheet({ task })} />)}
          </List>
        ) : <p className="px-1 text-[13.5px] text-muted">Aucune tâche ce jour-là.</p>}
      </Section>
      <Section title="Habitudes">
        {habits.length ? (
          <List>
            {habits.map((h) => (
              <div key={h.id} className="flex items-center gap-3 px-4 py-3">
                <DayStatusButton status={recMap.get(h.id)} onClick={() => d <= t && run(() => setHabitStatus(h.id, d, nextStatus(recMap.get(h.id))))} />
                <span className="text-[15px]">{h.name}</span>
              </div>
            ))}
          </List>
        ) : <p className="px-1 text-[13.5px] text-muted">Aucune habitude prévue.</p>}
      </Section>
      {(data.workouts.length > 0 || data.bizTx.length > 0) && (
        <Section title="Autres activités">
          <Card>
            {data.workouts.map((w) => <div key={w.id} className="text-[14px]">🏃 {w.type} · {w.durationMin} min{w.distanceKm ? ` · ${w.distanceKm} km` : ''}</div>)}
            {data.bizTx.filter((x) => x.type === 'sale').length > 0 && <div className="text-[14px]">🛍️ {data.bizTx.filter((x) => x.type === 'sale').length} vente(s)</div>}
          </Card>
        </Section>
      )}
      <Section title="Journal">
        {data.entries.length ? (
          <List>
            {data.entries.map((j) => (
              <button key={j.id} onClick={() => setJournal(j)} className="block w-full px-4 py-3 text-left">
                <div className="text-[15px] font-medium">{j.title || (j.type === 'quotidien' ? 'Bilan quotidien' : 'Entrée')}</div>
                <div className="line-clamp-2 text-[13px] text-muted">{j.content || Object.values(j.prompts).filter(Boolean).join(' · ')}</div>
              </button>
            ))}
          </List>
        ) : <Empty title="Pas d’entrée" text="Ce jour n’a pas encore d’écrit." />}
      </Section>
      <TaskSheet open={!!taskSheet} onClose={() => setTaskSheet(null)} task={taskSheet?.task} defaults={{ date: d }} />
      <JournalSheet open={!!journal} onClose={() => setJournal(null)} entry={journal && journal !== 'new' ? journal : undefined} defaults={{ date: d }} />
      <EventSheet open={!!event} onClose={() => setEvent(null)} date={d} event={event && event !== 'new' ? event : undefined} />
      <MoodSheet open={mood} onClose={() => setMood(false)} date={d} />
    </Page>
  )
}
