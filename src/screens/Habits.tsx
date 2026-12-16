import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, ChevronLeft, ChevronRight, Pencil, Flame, Repeat } from 'lucide-react'
import { db } from '../db/db'
import type { Habit, HabitRecord, DayStatus } from '../db/types'
import { useRoute, navigate } from '../app/router'
import { useToday } from '../app/hooks'
import { Page, Card, Section, List, Empty, IconButton, Button, Stat, DayStatusButton, Chips, Chip, useAction, cx, Segmented } from '../components/ui'
import { HabitSheet } from '../components/HabitSheet'
import { setHabitStatus, nextStatus } from '../db/actions'
import { currentStreak, bestStreak, completionRate, isScheduled, recordMap } from '../lib/habits'
import { addDays, startOfWeek, DAYS_SHORT, weekday, fmtMonth, addMonths, monthKey, startOfMonth, endOfMonth, daysBetween, fmtShort, fmtDate, YEAR } from '../lib/dates'
import { CATEGORY_LABELS } from '../lib/goals'
import { pct, groupBy } from '../lib/analytics'

export default function Habits() {
  const { parts } = useRoute()
  if (parts[1]) return <HabitDetail id={parts[1]} />
  return <HabitList />
}

const FREQ = (h: Habit) => (h.frequency === 'daily' ? 'Chaque jour' : h.frequency === 'weekly' ? `${h.timesPerWeek}× / semaine` : h.weekdays.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'][d]).join(' · '))

function HabitList() {
  const t = useToday()
  const run = useAction()
  const [adding, setAdding] = useState(false)
  const [view, setView] = useState<'semaine' | 'mois'>('semaine')
  const [showArchived, setShowArchived] = useState(false)
  const [cat, setCat] = useState('all')
  const data = useLiveQuery(async () => ({ habits: await db.habits.orderBy('id').toArray(), records: await db.habitRecords.toArray() }))
  if (!data) return null
  const byHabit = groupBy(data.records, (r) => r.habitId)
  const list = data.habits.filter((h) => h.archived === showArchived).filter((h) => cat === 'all' || h.category === cat).sort((a, b) => a.order - b.order)
  const cats = [...new Set(data.habits.map((h) => h.category))]
  const ws = startOfWeek(t)
  const week = Array.from({ length: 7 }, (_, i) => addDays(ws, i))
  const active = data.habits.filter((h) => !h.archived)
  const todayScheduled = active.filter((h) => isScheduled(h, t))
  const todayDone = todayScheduled.filter((h) => byHabit.get(h.id)?.some((r) => r.date === t && r.status === 'done')).length
  const rates = active.map((h) => completionRate(h, byHabit.get(h.id) || [], addDays(t, -29), t, t)).filter((x): x is number => x !== null)
  const avg30 = rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : null

  return (
    <Page
      eyebrow="Mes habitudes"
      title="Discipline quotidienne"
      subtitle="Petites actions, répétées chaque jour."
      actions={
        <IconButton label="Nouvelle habitude" onClick={() => setAdding(true)} active>
          <Plus size={20} />
        </IconButton>
      }
    >
      <div className="grid grid-cols-2 gap-2.5">
        <Stat label="Aujourd’hui" value={todayScheduled.length ? `${todayDone}/${todayScheduled.length}` : '—'} />
        <Stat label="Régularité 30 jours" value={pct(avg30)} />
      </div>
      <Segmented value={view} onChange={setView} options={[{ value: 'semaine', label: 'Semaine' }, { value: 'mois', label: 'Carte du mois' }]} />
      {cats.length > 1 && (
        <Chips>
          <Chip active={cat === 'all'} onClick={() => setCat('all')}>
            Toutes
          </Chip>
          {cats.map((c) => (
            <Chip key={c} active={cat === c} onClick={() => setCat(c)}>
              {CATEGORY_LABELS[c]}
            </Chip>
          ))}
        </Chips>
      )}

      {list.length === 0 ? (
        <Empty icon={<Repeat size={22} />} title={showArchived ? 'Aucune habitude archivée' : 'Aucune habitude'} text="Commence par une ou deux habitudes simples." action={!showArchived && <Button size="sm" onClick={() => setAdding(true)}>Créer une habitude</Button>} />
      ) : view === 'semaine' ? (
        <List>
          <div className="flex items-center gap-2 px-4 pt-3 pb-1">
            <span className="flex-1" />
            {week.map((d) => (
              <span key={d} className={cx('w-8 text-center text-[11px] font-semibold', d === t ? 'text-accent' : 'text-muted')}>
                {DAYS_SHORT[weekday(d)]}
                <br />
                {Number(d.slice(8))}
              </span>
            ))}
          </div>
          {list.map((h) => {
            const recs = byHabit.get(h.id) || []
            const map = recordMap(recs)
            const streak = currentStreak(h, recs, t)
            return (
              <div key={h.id} className="flex items-center gap-2 px-4 py-3">
                <button className="min-w-0 flex-1 text-left" onClick={() => navigate('/habits/' + h.id)}>
                  <div className="truncate text-[14.5px] font-medium">{h.name}</div>
                  <div className="truncate text-[11.5px] text-muted">{streak > 0 ? <span className="text-accent">🔥 {streak} </span> : null}{FREQ(h)}</div>
                </button>
                {week.map((d) => (
                  <span key={d} className="grid w-8 place-items-center">
                    {isScheduled(h, d) && d <= t ? (
                      <DayStatusButton size={28} status={map.get(d)} onClick={() => run(() => setHabitStatus(h.id, d, nextStatus(map.get(d))))} label={`${h.name} ${d}`} />
                    ) : (
                      <span className="h-1.5 w-1.5 rounded-full bg-card2" />
                    )}
                  </span>
                ))}
              </div>
            )
          })}
        </List>
      ) : (
        <div className="space-y-3">
          {list.map((h) => (
            <Card key={h.id} onClick={() => navigate('/habits/' + h.id)}>
              <div className="mb-2 flex justify-between text-[14px] font-medium">
                <span>{h.name}</span>
                <span className="text-muted tabular">{pct(completionRate(h, byHabit.get(h.id) || [], startOfMonth(monthKey(t)), t, t))}</span>
              </div>
              <MiniMonth habit={h} records={byHabit.get(h.id) || []} month={monthKey(t)} today={t} />
            </Card>
          ))}
        </div>
      )}
      <p className="px-1 text-[12px] text-muted">Touche une case pour alterner : accompli → non accompli → non applicable → vide. Un jour passé non renseigné compte comme non accompli.</p>
      <button className="w-full py-2 text-[13px] text-muted" onClick={() => setShowArchived(!showArchived)}>
        {showArchived ? 'Voir les habitudes actives' : 'Voir les habitudes archivées'}
      </button>
      <HabitSheet open={adding} onClose={() => setAdding(false)} />
    </Page>
  )
}

const CELL: Record<DayStatus | 'none' | 'off', string> = {
  done: 'bg-accent',
  missed: 'bg-danger/60',
  na: 'bg-card2 border border-line',
  none: 'bg-card2',
  off: 'bg-transparent',
}

function MiniMonth({ habit, records, month, today }: { habit: Habit; records: HabitRecord[]; month: string; today: string }) {
  const map = recordMap(records)
  const days = daysBetween(startOfMonth(month), endOfMonth(month))
  const lead = (weekday(days[0]) + 6) % 7
  return (
    <div className="grid grid-cols-7 gap-1">
      {Array.from({ length: lead }).map((_, i) => (
        <span key={'l' + i} />
      ))}
      {days.map((d) => {
        const s = map.get(d)
        const sched = isScheduled(habit, d)
        const cls = !sched ? 'off' : s || (d < today ? 'none' : 'off')
        return <span key={d} title={d} className={cx('aspect-square rounded-[5px]', CELL[cls as keyof typeof CELL], !sched && 'border border-dashed border-line/60', d === today && 'ring-1 ring-accent')} />
      })}
    </div>
  )
}

function HabitDetail({ id }: { id: string }) {
  const t = useToday()
  const run = useAction()
  const [edit, setEdit] = useState(false)
  const [month, setMonth] = useState(monthKey(t))
  const habit = useLiveQuery(() => db.habits.get(id), [id])
  const records = useLiveQuery(() => db.habitRecords.where('habitId').equals(id).toArray(), [id]) || []
  if (habit === undefined) return null
  if (!habit) return <Page title="Habitude introuvable" backTo="/habits">{null}</Page>
  const map = recordMap(records)
  const days = daysBetween(startOfMonth(month), endOfMonth(month))
  const lead = (weekday(days[0]) + 6) % 7
  const sortedHist = [...records].sort((a, b) => b.date.localeCompare(a.date))

  return (
    <Page
      backTo="/habits"
      eyebrow={CATEGORY_LABELS[habit.category]}
      title={habit.name}
      subtitle={`${FREQ(habit)}${habit.target ? ' · ' + habit.target : ''}${habit.archived ? ' · archivée' : ''}`}
      actions={
        <IconButton label="Modifier" onClick={() => setEdit(true)}>
          <Pencil size={17} />
        </IconButton>
      }
    >
      <div className="grid grid-cols-2 gap-2.5">
        <Stat label="Série actuelle" value={<span className="flex items-center gap-1.5"><Flame size={20} className="text-accent" /> {currentStreak(habit, records, t)}</span>} hint={habit.frequency === 'weekly' ? 'semaines' : 'jours'} />
        <Stat label="Meilleure série" value={bestStreak(habit, records, t)} hint={habit.frequency === 'weekly' ? 'semaines' : 'jours'} />
        <Stat label="7 derniers jours" value={pct(completionRate(habit, records, addDays(t, -6), t, t))} />
        <Stat label="30 derniers jours" value={pct(completionRate(habit, records, addDays(t, -29), t, t))} />
        <Stat label="Depuis le début" value={pct(completionRate(habit, records, habit.startDate, t, t))} hint={`depuis le ${fmtDate(habit.startDate)}`} />
        <Stat label="Total accompli" value={records.filter((r) => r.status === 'done').length} hint="jours" />
      </div>

      <Section title="Calendrier mensuel">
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
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: lead }).map((_, i) => (
              <span key={'l' + i} />
            ))}
            {days.map((d) => {
              const sched = isScheduled(habit, d)
              const s = map.get(d)
              return (
                <button
                  key={d}
                  disabled={!sched || d > t}
                  onClick={() => run(() => setHabitStatus(habit.id, d, nextStatus(s)))}
                  className={cx(
                    'aspect-square rounded-xl text-[13px] font-medium tabular transition',
                    s === 'done' && 'bg-accent text-accent-ink',
                    s === 'missed' && 'bg-danger/20 text-danger',
                    s === 'na' && 'bg-card2 text-muted line-through',
                    !s && sched && d <= t && 'bg-card2',
                    (!sched || d > t) && !s && 'text-muted/40',
                    d === t && 'ring-2 ring-accent',
                  )}
                >
                  {Number(d.slice(8))}
                </button>
              )
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-[11.5px] text-muted">
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-accent" /> Accompli</span>
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-danger/50" /> Non accompli</span>
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded border border-line bg-card2" /> Non applicable</span>
          </div>
        </Card>
      </Section>

      <Section title={`Carte de l’année ${YEAR}`}>
        <Card>
          <YearHeatmap habit={habit} map={map} today={t} />
        </Card>
      </Section>

      <Section title="Historique">
        {sortedHist.length ? (
          <List>
            {sortedHist.slice(0, 40).map((r) => (
              <div key={r.id} className="flex items-center justify-between px-4 py-2.5 text-[14px]">
                <span>{fmtShort(r.date)} {r.date.slice(0, 4)}</span>
                <span className={cx(r.status === 'done' ? 'text-accent' : r.status === 'missed' ? 'text-danger' : 'text-muted')}>{r.status === 'done' ? 'Accompli' : r.status === 'missed' ? 'Non accompli' : 'Non applicable'}</span>
              </div>
            ))}
          </List>
        ) : (
          <p className="px-1 text-[14px] text-muted">Aucun enregistrement.</p>
        )}
      </Section>
      <HabitSheet open={edit} onClose={() => setEdit(false)} habit={habit} />
    </Page>
  )
}

function YearHeatmap({ habit, map, today }: { habit: Habit; map: Map<string, DayStatus>; today: string }) {
  const start = startOfWeek(`${YEAR}-01-01`)
  const weeks = Array.from({ length: 53 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)))
  return (
    <div className="no-scrollbar overflow-x-auto">
      <div className="flex gap-[3px]">
        {weeks.map((wk, i) => (
          <div key={i} className="flex flex-col gap-[3px]">
            {wk.map((d) => {
              const inYear = d.startsWith(String(YEAR))
              const s = map.get(d)
              const sched = isScheduled(habit, d)
              return <span key={d} title={d} className={cx('h-[10px] w-[10px] rounded-[2.5px]', !inYear ? 'opacity-0' : s === 'done' ? 'bg-accent' : s === 'missed' ? 'bg-danger/55' : s === 'na' ? 'bg-muted/30' : sched && d < today ? 'bg-card2' : 'bg-card2/50')} />
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
