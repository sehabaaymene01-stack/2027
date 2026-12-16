import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { db } from '../db/db'
import { useDataSet, useToday } from '../app/hooks'
import { navigate } from '../app/router'
import { Page, Card, Segmented, Section, Button, cx } from '../components/ui'
import { dayStats, dayIntensity } from '../lib/analytics'
import { YEAR, toISO, daysBetween, weekday, monthName, DAYS_SHORT, addDays, startOfWeek, fmtShort, dayName, monthKey, addMonths, startOfMonth, endOfMonth, fmtMonth } from '../lib/dates'
import { EventSheet } from './DayView'

const bg = (lv: number) => (lv ? { background: `color-mix(in oklab, var(--accent) ${22 + lv * 19}%, var(--card2))` } : undefined)

export default function LifeCalendar() {
  const t = useToday()
  const ds = useDataSet()
  const ach = useLiveQuery(() => db.achievements.toArray()) || []
  const [view, setView] = useState<'annee' | 'mois' | 'semaine'>('annee')
  const [month, setMonth] = useState(t.startsWith(String(YEAR)) ? monthKey(t) : `${YEAR}-01`)
  const [ref, setRef] = useState(t.startsWith(String(YEAR)) ? t : `${YEAR}-01-04`)
  const [adding, setAdding] = useState(false)
  if (!ds) return null
  const stats = dayStats(ds, `${YEAR}-01-01`, `${YEAR}-12-31`)
  const achDays = new Set(ach.map((a) => toISO(new Date(a.unlockedAt))))
  const active = [...stats.values()].filter((s) => dayIntensity(s) > 0).length

  return (
    <Page backTo="/progress" eyebrow="Calendrier de vie" title="365 jours" subtitle={`${active} jour(s) actifs en ${YEAR}. Chaque case est une journée de ta transformation.`} actions={<Button size="sm" variant="soft" onClick={() => setAdding(true)}><Plus size={15} /> Événement</Button>}>
      <Segmented value={view} onChange={setView} options={[{ value: 'annee', label: 'Année' }, { value: 'mois', label: 'Mois' }, { value: 'semaine', label: 'Semaine' }]} />

      {view === 'annee' && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {Array.from({ length: 12 }, (_, m) => {
            const mk = `${YEAR}-${String(m + 1).padStart(2, '0')}`
            const days = daysBetween(startOfMonth(mk), endOfMonth(mk))
            const lead = (weekday(days[0]) + 6) % 7
            return (
              <Card key={m} className="!p-3">
                <button className="mb-2 text-[13px] font-semibold capitalize" onClick={() => { setMonth(mk); setView('mois') }}>
                  {monthName(m)}
                </button>
                <div className="grid grid-cols-7 gap-[3px]">
                  {Array.from({ length: lead }).map((_, i) => (
                    <span key={i} />
                  ))}
                  {days.map((d) => {
                    const s = stats.get(d)
                    const lv = dayIntensity(s)
                    return (
                      <button key={d} onClick={() => navigate('/day/' + d)} title={d} aria-label={d} className={cx('relative aspect-square rounded-[4px]', !lv && 'bg-card2', d === t && 'ring-1 ring-ink', d > t && 'opacity-50')} style={bg(lv)}>
                        {(s?.events || achDays.has(d)) ? <span className="absolute top-0 right-0 h-1 w-1 rounded-full bg-warn" /> : null}
                      </button>
                    )
                  })}
                </div>
              </Card>
            )
          })}
        </div>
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
          <div className="grid grid-cols-7 gap-1.5">
            {(() => {
              const days = daysBetween(startOfMonth(month), endOfMonth(month))
              const lead = (weekday(days[0]) + 6) % 7
              const ds2 = dayStats(ds, days[0], days[days.length - 1])
              return [
                ...Array.from({ length: lead }).map((_, i) => <span key={'l' + i} />),
                ...days.map((d) => {
                  const s = ds2.get(d)!
                  const lv = dayIntensity(s)
                  return (
                    <button key={d} onClick={() => navigate('/day/' + d)} className={cx('flex aspect-square flex-col items-center justify-center rounded-xl text-[13px] tabular', !lv && 'bg-card2', d === t && 'ring-2 ring-accent')} style={bg(lv)}>
                      <span className={cx(lv >= 2 && 'text-accent-ink font-semibold')}>{Number(d.slice(8))}</span>
                      <span className="flex h-1.5 gap-0.5">
                        {s.journal && <span className="h-1 w-1 rounded-full bg-info" />}
                        {s.events > 0 && <span className="h-1 w-1 rounded-full bg-warn" />}
                      </span>
                    </button>
                  )
                }),
              ]
            })()}
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-[11.5px] text-muted">
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded" style={bg(3)} /> Activité</span>
            <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-info" /> Journal</span>
            <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-warn" /> Événement</span>
          </div>
        </Card>
      )}

      {view === 'semaine' && (
        <>
          <div className="flex items-center justify-between">
            <button onClick={() => setRef(addDays(ref, -7))} className="grid h-9 w-9 place-items-center rounded-full bg-card" aria-label="Semaine précédente">
              <ChevronLeft size={18} />
            </button>
            <span className="font-semibold">{fmtShort(startOfWeek(ref))} – {fmtShort(addDays(startOfWeek(ref), 6))}</span>
            <button onClick={() => setRef(addDays(ref, 7))} className="grid h-9 w-9 place-items-center rounded-full bg-card" aria-label="Semaine suivante">
              <ChevronRight size={18} />
            </button>
          </div>
          <Section title="Jour par jour">
            <div className="card divide-y divide-line">
              {Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(ref), i)).map((d) => {
                const s = dayStats(ds, d, d).get(d)!
                return (
                  <button key={d} onClick={() => navigate('/day/' + d)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                    <span className={cx('grid h-10 w-10 place-items-center rounded-xl text-[14px] font-semibold', d === t ? 'bg-accent text-accent-ink' : 'bg-card2')}>{Number(d.slice(8))}</span>
                    <span className="flex-1">
                      <span className="block text-[14.5px] capitalize">{dayName(d)}</span>
                      <span className="block text-[12px] text-muted">
                        {s.tasksDone}/{s.tasksPlanned} tâches · {s.habitsDone} habitudes{s.journal ? ' · journal' : ''}{s.events ? ` · ${s.events} évén.` : ''}
                      </span>
                    </span>
                    <ChevronRight size={16} className="text-muted" />
                  </button>
                )
              })}
            </div>
          </Section>
        </>
      )}
      <EventSheet open={adding} onClose={() => setAdding(false)} date={t} />
    </Page>
  )
}
