import { useMemo, useRef, useState, type PointerEvent as RPointerEvent, type MouseEvent as RMouseEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, ChevronLeft, ChevronRight, Wand2, CalendarClock } from 'lucide-react'
import { db } from '../db/db'
import type { Task } from '../db/types'
import { useToday } from '../app/hooks'
import { Page, Section, List, Empty, IconButton, Button, Segmented, Card, useAction, cx } from '../components/ui'
import { TaskRow, TaskSheet } from '../components/TaskSheet'
import { addDays, startOfWeek, fmtLong, fmtShort, dayName, DAYS_SHORT, weekday, fmtMonth, monthKey, addMonths, startOfMonth, endOfMonth, daysBetween } from '../lib/dates'
import { PRIORITY_RANK } from '../lib/goals'
import { habitsForDay } from '../lib/habits'
import { rollOverdueToToday, addTask } from '../db/actions'

const sortTasks = (a: Task, b: Task) => Number(a.done) - Number(b.done) || PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || (a.time || '99').localeCompare(b.time || '99')

export default function Planner() {
  const t = useToday()
  const run = useAction()
  const [view, setView] = useState<'jour' | 'semaine' | 'mois' | 'inbox'>('jour')
  const [day, setDay] = useState(t)
  const [month, setMonth] = useState(monthKey(t))
  const [sheet, setSheet] = useState<{ task?: Task; defaults?: Partial<Task> } | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  // Déplacement tactile : appui long sur une tâche, puis « Déplacer ici » sur le jour voulu (le glisser-déposer HTML5 n'est pas fiable sur iPhone).
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pressStart = useRef<{ x: number; y: number } | null>(null)
  const justLong = useRef(false)
  const cancelPress = () => {
    if (pressTimer.current) clearTimeout(pressTimer.current)
    pressTimer.current = null
  }
  const longPress = (id: string) => ({
    onPointerDown: (e: RPointerEvent) => {
      if (e.pointerType === 'mouse') return
      pressStart.current = { x: e.clientX, y: e.clientY }
      cancelPress()
      pressTimer.current = setTimeout(() => {
        justLong.current = true
        setDragId(id)
        navigator.vibrate?.(15)
      }, 450)
    },
    onPointerMove: (e: RPointerEvent) => {
      const s0 = pressStart.current
      if (s0 && Math.hypot(e.clientX - s0.x, e.clientY - s0.y) > 8) cancelPress()
    },
    onPointerUp: cancelPress,
    // Après un appui long, le relâchement ne doit pas ouvrir/cocher la tâche.
    onClickCapture: (e: RMouseEvent) => {
      if (justLong.current) {
        justLong.current = false
        e.stopPropagation()
        e.preventDefault()
      }
    },
    onPointerCancel: cancelPress,
  })
  const moveTo = (d: string) => {
    const id = dragId
    setDragId(null)
    // Replanifier n'est pas un report : postponeCount n'est pas modifié.
    if (id) void run(() => db.tasks.update(id, { date: d, updatedAt: Date.now() }), 'Tâche replanifiée')
  }
  const tasks = useLiveQuery(() => db.tasks.toArray()) || []
  const habits = useLiveQuery(() => db.habits.toArray()) || []
  const goals = useLiveQuery(() => db.goals.filter((g) => g.status === 'active').toArray()) || []

  const byDate = useMemo(() => {
    const m = new Map<string, Task[]>()
    for (const x of tasks) if (x.date) m.set(x.date, [...(m.get(x.date) || []), x])
    return m
  }, [tasks])
  const overdue = tasks.filter((x) => !x.done && x.date && x.date < t)
  const inbox = tasks.filter((x) => !x.date && !x.done)

  /** Propose un plan du jour à partir des objectifs actifs et des habitudes (sans rien créer automatiquement). */
  const suggestions = useMemo(() => {
    const out: { title: string; goalId?: string; reason: string }[] = []
    const weekGoals = goals.filter((g) => g.level === 'week' && g.startDate && g.deadline && day >= g.startDate && day <= g.deadline)
    for (const g of weekGoals) if (!tasks.some((x) => x.goalId === g.id && x.date === day)) out.push({ title: g.title, goalId: g.id, reason: 'Objectif de la semaine' })
    for (const g of goals.filter((g) => g.level === 'ambition' && g.priority === 'critique')) {
      if (!tasks.some((x) => x.goalId === g.id && !x.done)) out.push({ title: `Avancer sur : ${g.title}`, goalId: g.id, reason: 'Ambition critique sans action prévue' })
    }
    return out.slice(0, 5)
  }, [goals, tasks, day])

  const dayHabits = habitsForDay(habits, day)
  const DayList = ({ d }: { d: string }) => {
    const list = (byDate.get(d) || []).sort(sortTasks)
    return list.length ? (
      <List>
        {list.map((x) => (
          <TaskRow key={x.id} task={x} onEdit={(task) => setSheet({ task })} />
        ))}
      </List>
    ) : (
      <Empty title="Journée libre" text="Ajoute les actions qui comptent vraiment." action={<Button size="sm" onClick={() => setSheet({ defaults: { date: d } })}>Ajouter une tâche</Button>} />
    )
  }

  const ws = startOfWeek(day)
  const week = Array.from({ length: 7 }, (_, i) => addDays(ws, i))
  const mdays = daysBetween(startOfMonth(month), endOfMonth(month))
  const lead = (weekday(mdays[0]) + 6) % 7

  return (
    <Page
      backTo="/more"
      eyebrow="Planificateur"
      title="Mon programme"
      actions={
        <IconButton label="Nouvelle tâche" onClick={() => setSheet({ defaults: { date: view === 'inbox' ? undefined : day } })} active>
          <Plus size={20} />
        </IconButton>
      }
    >
      <Segmented value={view} onChange={setView} options={[{ value: 'jour', label: 'Jour' }, { value: 'semaine', label: 'Semaine' }, { value: 'mois', label: 'Mois' }, { value: 'inbox', label: `À planifier${inbox.length ? ' · ' + inbox.length : ''}` }]} />

      {overdue.length > 0 && (
        <Card className="!border-warn/40">
          <div className="flex items-center justify-between gap-3">
            <div className="text-[14px]">
              <b>{overdue.length}</b> tâche(s) en retard. Rien n’est supprimé : choisis quand les faire.
            </div>
            <Button size="sm" variant="soft" onClick={() => run(rollOverdueToToday, 'Déplacées à aujourd’hui')}>
              <CalendarClock size={15} /> Aujourd’hui
            </Button>
          </div>
        </Card>
      )}

      {view === 'jour' && (
        <>
          <div className="flex items-center justify-between">
            <button onClick={() => setDay(addDays(day, -1))} className="grid h-9 w-9 place-items-center rounded-full bg-card" aria-label="Jour précédent">
              <ChevronLeft size={18} />
            </button>
            <button onClick={() => setDay(t)} className="text-center">
              <div className="font-semibold capitalize">{fmtLong(day)}</div>
              {day !== t && <div className="text-[12px] text-accent">Revenir à aujourd’hui</div>}
            </button>
            <button onClick={() => setDay(addDays(day, 1))} className="grid h-9 w-9 place-items-center rounded-full bg-card" aria-label="Jour suivant">
              <ChevronRight size={18} />
            </button>
          </div>
          <DayList d={day} />
          {suggestions.length > 0 && (
            <Section title="Plan suggéré">
              <List>
                {suggestions.map((s) => (
                  <div key={s.title} className="flex items-center gap-3 px-4 py-3">
                    <Wand2 size={17} className="shrink-0 text-accent" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[14.5px]">{s.title}</div>
                      <div className="text-[12px] text-muted">{s.reason}</div>
                    </div>
                    <Button size="sm" variant="soft" onClick={() => run(() => addTask({ title: s.title, date: day, goalId: s.goalId, priority: 'haute' }), 'Ajoutée au programme')}>
                      Ajouter
                    </Button>
                  </div>
                ))}
              </List>
            </Section>
          )}
          {dayHabits.length > 0 && (
            <Section title="Habitudes prévues">
              <Card>
                <div className="flex flex-wrap gap-1.5">
                  {dayHabits.map((h) => (
                    <span key={h.id} className="rounded-full bg-card2 px-3 py-1 text-[13px]">
                      {h.name}
                    </span>
                  ))}
                </div>
              </Card>
            </Section>
          )}
        </>
      )}

      {view === 'semaine' && (
        <>
          <div className="flex items-center justify-between">
            <button onClick={() => setDay(addDays(day, -7))} className="grid h-9 w-9 place-items-center rounded-full bg-card" aria-label="Semaine précédente">
              <ChevronLeft size={18} />
            </button>
            <span className="font-semibold">
              {fmtShort(ws)} – {fmtShort(addDays(ws, 6))}
            </span>
            <button onClick={() => setDay(addDays(day, 7))} className="grid h-9 w-9 place-items-center rounded-full bg-card" aria-label="Semaine suivante">
              <ChevronRight size={18} />
            </button>
          </div>
          {dragId ? (
            <div className="sticky top-2 z-20 flex items-center justify-between gap-2 rounded-2xl bg-accent px-4 py-2.5 text-[13.5px] font-semibold text-accent-ink shadow-lg">
              <span>Choisis le jour où déplacer la tâche</span>
              <button className="rounded-full bg-black/15 px-3 py-1 text-[12.5px]" onClick={() => setDragId(null)}>Annuler</button>
            </div>
          ) : (
            <p className="px-1 text-[12px] text-muted">Astuce : appuie longuement sur une tâche (ou fais-la glisser à la souris) pour la déplacer sur un autre jour.</p>
          )}
          {week.map((d) => {
            const list = (byDate.get(d) || []).sort(sortTasks)
            return (
              <div
                key={d}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => moveTo(d)}
              >
                <Section
                  title={`${dayName(d)} ${Number(d.slice(8))}${d === t ? ' · aujourd’hui' : ''}`}
                  action={
                    dragId ? (
                      <button className="rounded-full bg-accent px-3 py-1 text-[12.5px] font-semibold text-accent-ink" onClick={() => moveTo(d)}>
                        Déplacer ici
                      </button>
                    ) : (
                      <button className="text-accent" onClick={() => setSheet({ defaults: { date: d } })} aria-label="Ajouter">
                        <Plus size={16} />
                      </button>
                    )
                  }
                >
                  {list.length ? (
                    <List>
                      {list.map((x) => (
                        <div key={x.id} draggable onDragStart={() => setDragId(x.id)} {...longPress(x.id)} className={cx('select-none [-webkit-touch-callout:none]', dragId === x.id && 'rounded-2xl ring-2 ring-accent')}>
                          <TaskRow task={x} onEdit={(task) => setSheet({ task })} />
                        </div>
                      ))}
                    </List>
                  ) : (
                    <div className={cx('rounded-2xl border border-dashed border-line px-4 py-3 text-[13px] text-muted', dragId && 'border-accent')}>Rien de prévu</div>
                  )}
                </Section>
              </div>
            )
          })}
        </>
      )}

      {view === 'mois' && (
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <button onClick={() => setMonth(addMonths(month, -1))} className="grid h-8 w-8 place-items-center rounded-full bg-card2" aria-label="Mois précédent">
              <ChevronLeft size={16} />
            </button>
            <span className="font-semibold capitalize">{fmtMonth(month)}</span>
            <button onClick={() => setMonth(addMonths(month, 1))} className="grid h-8 w-8 place-items-center rounded-full bg-card2" aria-label="Mois suivant">
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="mb-1 grid grid-cols-7 text-center text-[11px] text-muted">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <span key={d}>{DAYS_SHORT[d]}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: lead }).map((_, i) => (
              <span key={i} />
            ))}
            {mdays.map((d) => {
              const list = byDate.get(d) || []
              const open = list.filter((x) => !x.done).length
              const done = list.length - open
              return (
                <button
                  key={d}
                  onClick={() => {
                    setDay(d)
                    setView('jour')
                  }}
                  className={cx('flex aspect-square flex-col items-center justify-center rounded-xl text-[13px] tabular', d === t ? 'bg-accent text-accent-ink' : 'bg-card2')}
                >
                  {Number(d.slice(8))}
                  {list.length > 0 && (
                    <span className="mt-0.5 flex gap-0.5">
                      {open > 0 && <span className={cx('h-1 w-1 rounded-full', d === t ? 'bg-accent-ink' : d < t ? 'bg-warn' : 'bg-ink')} />}
                      {done > 0 && <span className={cx('h-1 w-1 rounded-full', d === t ? 'bg-accent-ink' : 'bg-accent')} />}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </Card>
      )}

      {view === 'inbox' &&
        (inbox.length ? (
          <List>
            {inbox.sort(sortTasks).map((x) => (
              <TaskRow key={x.id} task={x} onEdit={(task) => setSheet({ task })} />
            ))}
          </List>
        ) : (
          <Empty title="Aucune tâche à planifier" text="Les tâches sans date apparaissent ici." />
        ))}

      <TaskSheet open={!!sheet} onClose={() => setSheet(null)} task={sheet?.task} defaults={sheet?.defaults} />
    </Page>
  )
}
