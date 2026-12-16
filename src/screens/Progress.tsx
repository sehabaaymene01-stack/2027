import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarDays, ClipboardList, Award, Flag, ChevronRight, Info } from 'lucide-react'
import { db } from '../db/db'
import { useDataSet, useToday } from '../app/hooks'
import { navigate } from '../app/router'
import { Page, Card, Section, Stat, Segmented, Ring, ProgressBar, Empty, cx } from '../components/ui'
import { Bars, Lines } from '../components/charts'
import { computeScores, SCORE_LABELS, SCORE_DEFINITION, habitsRate, tasksRate, dayStats, dayIntensity, pct, prayerRate, type DataSet, type ScoreKey } from '../lib/analytics'
import { computeAllProgress, CATEGORY_LABELS } from '../lib/goals'
import { addDays, startOfWeek, endOfWeek, monthKey, addMonths, startOfMonth, endOfMonth, fmtMonth, fmtShort, yearInfo, daysBetween, weekday, YEAR, DAYS_SHORT } from '../lib/dates'
import { bizSummary, personalSummary, fmtDA } from '../lib/money'

interface PeriodMetrics {
  habits: number | null
  tasks: number | null
  tasksDone: number
  journal: number
  workouts: number
  learningMin: number
  challengeDays: number
  prayers: number | null
  revenue: number | null
  profit: number | null
  expenses: number | null
}

export default function Progress() {
  const t = useToday()
  const ds = useDataSet()
  const extra = useLiveQuery(() => Promise.all([db.workouts.toArray(), db.learning.toArray(), db.bizTx.toArray(), db.personalTx.toArray()]))
  const [tab, setTab] = useState<'vue' | 'domaines' | 'comparer'>('vue')
  const [info, setInfo] = useState(false)
  const [mA, setMA] = useState(monthKey(addMonths(monthKey(t), -1) + '-01'))
  const [mB, setMB] = useState(monthKey(t))

  const metrics = useMemo(() => {
    if (!ds || !extra) return null
    const [workouts, learning, bizTx, personalTx] = extra
    return (from: string, to: string): PeriodMetrics => {
      const inR = (d: string) => d >= from && d <= to
      const biz = bizTx.filter((x) => inR(x.date))
      const per = personalTx.filter((x) => inR(x.date))
      const bs = bizSummary(biz)
      return {
        habits: habitsRate(ds.habits, ds.habitRecords, from, to, t),
        tasks: tasksRate(ds.tasks, from, to, t),
        tasksDone: ds.tasks.filter((x) => x.done && x.date && inR(x.date)).length,
        journal: ds.journal.filter((j) => inR(j.date)).length,
        workouts: workouts.filter((w) => inR(w.date)).length,
        learningMin: learning.filter((l) => inR(l.date)).reduce((s, l) => s + l.durationMin, 0),
        challengeDays: ds.challengeRecords.filter((r) => r.status === 'done' && inR(r.date)).length,
        prayers: prayerRate(ds.prayers, from, to),
        revenue: biz.length ? bs.revenue : null,
        profit: biz.length ? bs.netProfit : null,
        expenses: per.length ? personalSummary(per).expenses : null,
      }
    }
  }, [ds, extra, t])

  if (!ds || !metrics) return null
  const scores = computeScores(ds, t)
  const yi = yearInfo(t)

  return (
    <Page eyebrow="Progression" title="Où en suis-je ?" subtitle="Chaque chiffre provient de tes données enregistrées.">
      <div className="grid grid-cols-4 gap-2">
        {(
          [
            ['/calendar', 'Calendrier', CalendarDays],
            ['/reviews', 'Bilans', ClipboardList],
            ['/achievements', 'Succès', Award],
            ['/year-end', 'Bilan 2027', Flag],
          ] as const
        ).map(([p, l, I]) => (
          <button key={p} onClick={() => navigate(p)} className="card flex flex-col items-center gap-1.5 px-1 py-3 text-[11.5px] font-medium active:scale-95">
            <I size={20} className="text-accent" />
            {l}
          </button>
        ))}
      </div>
      <Segmented value={tab} onChange={setTab} options={[{ value: 'vue', label: 'Vue d’ensemble' }, { value: 'domaines', label: 'Domaines' }, { value: 'comparer', label: 'Comparer' }]} />
      {tab === 'vue' && <Overview ds={ds} t={t} metrics={metrics} scores={scores} yi={yi} info={info} setInfo={setInfo} />}
      {tab === 'domaines' && <Domains ds={ds} t={t} scores={scores} />}
      {tab === 'comparer' && <Compare t={t} metrics={metrics} mA={mA} mB={mB} setMA={setMA} setMB={setMB} />}
    </Page>
  )
}

function Overview({ ds, t, metrics, scores, yi, info, setInfo }: { ds: DataSet; t: string; metrics: (a: string, b: string) => PeriodMetrics; scores: ReturnType<typeof computeScores>; yi: ReturnType<typeof yearInfo>; info: boolean; setInfo: (v: boolean) => void }) {
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const s = addDays(startOfWeek(t), -7 * (7 - i))
    const m = metrics(s, endOfWeek(s))
    return { label: fmtShort(s), habitudes: m.habits === null ? null : Math.round(m.habits * 100), taches: m.tasks === null ? null : Math.round(m.tasks * 100) }
  })
  const hasWeekly = weeks.some((w) => w.habitudes !== null || w.taches !== null)
  const from30 = addDays(t, -29)
  const stats = dayStats(ds, from30, t)
  const daily = [...stats.values()].map((s) => ({ label: `${Number(s.date.slice(8))}`, actions: s.tasksDone + s.habitsDone + (s.journal ? 1 : 0) + s.challengeDone }))
  const hasDaily = daily.some((d) => d.actions > 0)
  const month = monthKey(t)
  const mStats = dayStats(ds, startOfMonth(month), endOfMonth(month))
  const mdays = daysBetween(startOfMonth(month), endOfMonth(month))
  const lead = (weekday(mdays[0]) + 6) % 7
  const amb = ds.goals.filter((g) => g.level === 'ambition' && g.status !== 'archived')
  const prog = computeAllProgress(ds.goals, ds.milestones, ds.habitRecords)
  const measured = amb.map((g) => prog.get(g.id)).filter((x): x is number => x !== null && x !== undefined)
  const startedCh = ds.challenges.filter((c) => c.status !== 'library')
  const doneCh = ds.challenges.filter((c) => c.status === 'completed')
  const w = metrics(startOfWeek(t), t)
  const m = metrics(startOfMonth(month), t)

  return (
    <>
      <Card>
        <div className="flex items-center gap-4">
          <Ring value={scores.overall} size={92} stroke={8}>
            <span className="text-xl font-bold tabular">{scores.overall === null ? '—' : Math.round(scores.overall * 100)}</span>
          </Ring>
          <div className="flex-1">
            <div className="eyebrow">Score de transformation</div>
            <p className="mt-1 text-[13px] text-muted">Année : {Math.round(yi.progress * 100)} % écoulée · {yi.phase === 'before' ? `commence dans ${yi.daysUntilStart} j` : `${yi.daysRemaining} jours restants`}</p>
            <button className="mt-1.5 flex items-center gap-1 text-[12.5px] text-accent" onClick={() => setInfo(!info)}>
              <Info size={13} /> Comment est-il calculé ?
            </button>
          </div>
        </div>
        {info && <p className="mt-3 rounded-xl bg-card2 p-3 text-[12.5px] text-muted">{SCORE_DEFINITION}</p>}
      </Card>

      <div className="grid grid-cols-2 gap-2.5">
        <Stat label="Habitudes · semaine" value={pct(w.habits)} hint={`Mois : ${pct(m.habits)}`} />
        <Stat label="Tâches · semaine" value={pct(w.tasks)} hint={`${w.tasksDone} terminées`} />
        <Stat label="Grands objectifs" value={`${amb.filter((g) => g.status === 'completed').length}/${amb.length}`} hint={measured.length ? `Progression moyenne ${pct(measured.reduce((a, b) => a + b, 0) / measured.length)}` : 'Aucune mesure encore'} />
        <Stat label="Défis" value={`${doneCh.length}/${startedCh.length}`} hint="accomplis / lancés" />
      </div>

      <Section title="Régularité hebdomadaire (%)">
        <Card>{hasWeekly ? <Lines data={weeks} keys={['habitudes', 'taches']} names={{ habitudes: 'Habitudes', taches: 'Tâches' }} domain={[0, 100]} fmt={(v) => `${v}%`} /> : <p className="py-6 text-center text-[14px] text-muted">Pas encore de données sur les 8 dernières semaines.</p>}</Card>
      </Section>

      <Section title="Activité quotidienne · 30 jours">
        <Card>
          {hasDaily ? <Bars data={daily} keys={['actions']} names={{ actions: 'Actions accomplies' }} height={160} /> : <p className="py-6 text-center text-[14px] text-muted">Aucune action enregistrée sur les 30 derniers jours.</p>}
          <p className="mt-1 text-[11.5px] text-muted">Actions = tâches terminées + habitudes accomplies + entrée de journal + jours de défi réussis.</p>
        </Card>
      </Section>

      <Section title={`Carte de chaleur · ${fmtMonth(month)}`}>
        <Card>
          <div className="mb-1 grid grid-cols-7 text-center text-[11px] text-muted">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <span key={d}>{DAYS_SHORT[d]}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: lead }).map((_, i) => (
              <span key={i} />
            ))}
            {mdays.map((d) => {
              const lv = dayIntensity(mStats.get(d))
              return (
                <button key={d} onClick={() => navigate('/day/' + d)} className={cx('aspect-square rounded-lg text-[11px] tabular', d === t && 'ring-2 ring-accent', lv === 0 ? 'bg-card2 text-muted' : 'text-accent-ink')} style={lv ? { background: `color-mix(in oklab, var(--accent) ${25 + lv * 18}%, var(--card2))` } : undefined}>
                  {Number(d.slice(8))}
                </button>
              )
            })}
          </div>
        </Card>
      </Section>
    </>
  )
}

function Domains({ ds, t, scores }: { ds: DataSet; t: string; scores: ReturnType<typeof computeScores> }) {
  const prog = computeAllProgress(ds.goals, ds.milestones, ds.habitRecords)
  const cats = [...new Set(ds.goals.filter((g) => g.level === 'ambition').map((g) => g.category))]
  const pr = prayerRate(ds.prayers, addDays(t, -29), t)
  return (
    <>
      <Card>
        <div className="space-y-3">
          {(Object.keys(SCORE_LABELS) as ScoreKey[]).map((k) => {
            const v = scores.byKey[k]
            return (
              <div key={k}>
                <div className="mb-1 flex justify-between text-[13.5px]">
                  <span className="font-medium">{SCORE_LABELS[k]}</span>
                  <span className="text-muted tabular">{v.score === null ? 'Pas de données' : `${Math.round(v.score * 100)} %`}</span>
                </div>
                <ProgressBar value={v.score} />
                <div className="mt-1 text-[11.5px] text-muted">
                  Objectifs : {pct(v.goals)} · {k === 'discipline' ? 'Régularité' : 'Habitudes'} 30 j : {pct(v.habits)}
                </div>
              </div>
            )
          })}
        </div>
      </Card>
      {pr !== null && (
        <Card>
          <div className="flex justify-between text-[14px]">
            <span>Prières accomplies (30 j, jours renseignés)</span>
            <b className="tabular">{pct(pr)}</b>
          </div>
        </Card>
      )}
      {cats.map((c) => {
        const goals = ds.goals.filter((g) => g.level === 'ambition' && g.category === c && g.status !== 'archived')
        return (
          <Section key={c} title={CATEGORY_LABELS[c]}>
            <Card>
              <div className="space-y-2.5">
                {goals.map((g) => {
                  const p = prog.get(g.id) ?? null
                  return (
                    <button key={g.id} className="block w-full text-left" onClick={() => navigate('/goals/' + g.id)}>
                      <div className="mb-1 flex justify-between gap-3 text-[13px]">
                        <span className="truncate">{g.title}</span>
                        <span className="shrink-0 text-muted tabular">{p === null ? '—' : `${Math.round(p * 100)} %`}</span>
                      </div>
                      <ProgressBar value={p} height={4} />
                    </button>
                  )
                })}
              </div>
            </Card>
          </Section>
        )
      })}
    </>
  )
}

function Compare({ t, metrics, mA, mB, setMA, setMB }: { t: string; metrics: (a: string, b: string) => PeriodMetrics; mA: string; mB: string; setMA: (v: string) => void; setMB: (v: string) => void }) {
  const ws = startOfWeek(t)
  const thisW = metrics(ws, t)
  const lastW = metrics(addDays(ws, -7), addDays(ws, -1))
  const A = metrics(startOfMonth(mA), endOfMonth(mA))
  const B = metrics(startOfMonth(mB), endOfMonth(mB))
  const yStart = metrics(`${YEAR}-01-01`, `${YEAR}-01-31`)
  const recent = metrics(addDays(t, -29), t)
  const months = Array.from({ length: 14 }, (_, i) => addMonths(`${YEAR - 1}-12`, i))
  const MonthSel = ({ v, on }: { v: string; on: (x: string) => void }) => (
    <select className="field !py-2 text-[14px]" value={v} onChange={(e) => on(e.target.value)}>
      {months.map((m) => (
        <option key={m} value={m}>
          {fmtMonth(m)}
        </option>
      ))}
    </select>
  )
  return (
    <>
      <CompareTable title="Cette semaine vs semaine dernière" a="Sem. dernière" b="Cette semaine" A={lastW} B={thisW} />
      <Section title="Mois contre mois">
        <div className="grid grid-cols-2 gap-2">
          <MonthSel v={mA} on={setMA} />
          <MonthSel v={mB} on={setMB} />
        </div>
      </Section>
      <CompareTable title="" a={fmtMonth(mA)} b={fmtMonth(mB)} A={A} B={B} />
      <CompareTable title="Début d’année vs maintenant" a="Janvier" b="30 derniers jours" A={yStart} B={recent} />
      <Card onClick={() => navigate('/future')}>
        <div className="flex items-center justify-between">
          <span className="text-[14px]">Comparer ma situation initiale et actuelle (photos, notes) dans « Mon Futur Moi »</span>
          <ChevronRight size={18} className="text-muted" />
        </div>
      </Card>
    </>
  )
}

function CompareTable({ title, a, b, A, B }: { title: string; a: string; b: string; A: PeriodMetrics; B: PeriodMetrics }) {
  const rows: [string, number | null, number | null, (v: number) => string][] = [
    ['Habitudes', A.habits, B.habits, (v) => pct(v)],
    ['Tâches planifiées terminées', A.tasks, B.tasks, (v) => pct(v)],
    ['Tâches terminées', A.tasksDone, B.tasksDone, String],
    ['Prières accomplies', A.prayers, B.prayers, (v) => pct(v)],
    ['Entrées de journal', A.journal, B.journal, String],
    ['Séances de sport', A.workouts, B.workouts, String],
    ['Apprentissage', A.learningMin, B.learningMin, (v) => `${Math.round(v / 6) / 10} h`],
    ['Jours de défi réussis', A.challengeDays, B.challengeDays, String],
    ['Chiffre d’affaires', A.revenue, B.revenue, fmtDA],
    ['Bénéfice net', A.profit, B.profit, fmtDA],
    ['Dépenses perso', A.expenses, B.expenses, fmtDA],
  ]
  const visible = rows.filter(([, x, y]) => (x !== null && x !== 0) || (y !== null && y !== 0))
  return (
    <Section title={title || ' '}>
      {visible.length === 0 ? (
        <Empty title="Pas de données à comparer" text="Les comparaisons apparaîtront dès que tu enregistreras des activités sur ces périodes." />
      ) : (
        <div className="card overflow-hidden">
          <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 border-b border-line px-4 py-2 text-[11.5px] font-semibold text-muted">
            <span />
            <span className="w-20 text-right capitalize">{a}</span>
            <span className="w-20 text-right capitalize">{b}</span>
          </div>
          {visible.map(([label, x, y, f]) => {
            const up = x !== null && y !== null && y > x
            const down = x !== null && y !== null && y < x
            return (
              <div key={label} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 border-b border-line px-4 py-2.5 text-[13.5px] last:border-0">
                <span>{label}</span>
                <span className="w-20 text-right text-muted tabular">{x === null ? '—' : f(x)}</span>
                <span className={cx('w-20 text-right font-semibold tabular', up && 'text-accent', down && label !== 'Dépenses perso' && 'text-warn')}>{y === null ? '—' : f(y)}</span>
              </div>
            )
          })}
        </div>
      )}
    </Section>
  )
}
