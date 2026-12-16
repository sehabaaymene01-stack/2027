import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { motion } from 'framer-motion'
import { Plus, PenLine, Receipt, ShoppingBag, ClipboardCheck, Smile, Repeat, Zap, Check, ArrowRight, X, ChevronRight, Info, Settings as Cog, Sparkles, AlertTriangle, PartyPopper, Quote } from 'lucide-react'
import { db, getKV, setKV } from '../db/db'
import { useAccountabilityInput, useKV, useToday } from '../app/hooks'
import { navigate } from '../app/router'
import { Card, Section, Ring, ProgressBar, Stat, List, DayStatusButton, Button, IconButton, useAction, cx, Empty } from '../components/ui'
import { TaskRow, TaskSheet } from '../components/TaskSheet'
import { HabitSheet } from '../components/HabitSheet'
import { MoodSheet, JournalSheet, MoneySheet, BizTxSheet } from '../components/QuickSheets'
import { computeScores, SCORE_LABELS, SCORE_DEFINITION, pct, habitsRate, tasksRate, type ScoreKey } from '../lib/analytics'
import { nextActions, insights, type NextAction } from '../lib/accountability'
import { currentStreak, habitsForDay } from '../lib/habits'
import { fmtLong, yearInfo, startOfWeek, monthKey, addDays } from '../lib/dates'
import { DEFAULT_PROFILE, DEFAULT_DASHBOARD, QUOTES, greeting, type Profile, type DashboardSettings } from '../lib/settings'
import { setHabitStatus, nextStatus, toggleTask, postponeTask, rollOverdueToToday } from '../db/actions'
import { PRIORITY_RANK } from '../lib/goals'
import { liberteStats, cleanStats, bizSummary, fmtDA, type LiberteSettings } from '../lib/money'
import type { Task } from '../db/types'

type QuickSheet = null | 'task' | 'habit' | 'journal' | 'daily' | 'expense' | 'sale' | 'mood'

export default function Home() {
  const t = useToday()
  const data = useAccountabilityInput()
  const profile = useKV<Profile>('profile', DEFAULT_PROFILE)
  const dash = useKV<DashboardSettings>('dashboard', DEFAULT_DASHBOARD)
  const [sheet, setSheet] = useState<QuickSheet>(null)
  const [editTask, setEditTask] = useState<Task>()
  const run = useAction()
  const yi = yearInfo(t)

  const extra = useLiveQuery(async () => {
    const lib = await getKV<LiberteSettings | null>('liberte', null)
    const month = monthKey(t)
    const biz = await db.bizTx.where('date').between(`${month}-01`, `${month}-31`, true, true).toArray()
    return {
      liberte: lib ? liberteStats(lib, await db.smoking.toArray(), t) : null,
      clean: (await db.clean.count()) ? cleanStats(await db.clean.toArray(), t) : null,
      biz: biz.length ? bizSummary(biz) : null,
      dismissed: await getKV<{ date: string; ids: string[] }>('nbaDismissed', { date: '', ids: [] }),
      customQuotes: await getKV<string[]>('customQuotes', []),
    }
  }, [t])

  const scores = useMemo(() => (data ? computeScores(data, t) : null), [data, t])
  const actions = useMemo(() => (data && extra ? nextActions(data, extra.dismissed.date === t ? extra.dismissed.ids : [], t) : []), [data, extra, t])
  const msgs = useMemo(() => (data ? insights(data, t) : []), [data, t])

  if (!data || !profile || !dash || !extra) return <div className="h-screen" />

  const todayTasks = data.tasks
    .filter((x) => x.date && (x.date === t || (x.date < t && !x.done)))
    .sort((a, b) => Number(a.done) - Number(b.done) || PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || (a.time || '99').localeCompare(b.time || '99'))
  const overdueCount = todayTasks.filter((x) => x.date! < t).length
  const habits = habitsForDay(data.habits, t)
  const recToday = new Map(data.habitRecords.filter((r) => r.date === t).map((r) => [r.habitId, r.status]))
  const habitsDone = habits.filter((h) => recToday.get(h.id) === 'done').length
  const tasksDoneToday = data.tasks.filter((x) => x.date === t && x.done).length
  const streaks = data.habits.filter((h) => !h.archived).map((h) => ({ h, s: currentStreak(h, data.habitRecords.filter((r) => r.habitId === h.id), t) }))
  const best = streaks.sort((a, b) => b.s - a.s)[0]
  const ws = startOfWeek(t)
  const weekRate = (() => {
    const hr = habitsRate(data.habits, data.habitRecords, ws, t, t)
    const tr = tasksRate(data.tasks, ws, t, t)
    const v = [hr, tr].filter((x): x is number => x !== null)
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
  })()
  const quotes = [...QUOTES, ...extra.customQuotes]
  const quote = quotes[(Number(t.replace(/-/g, '')) + quotes.length) % quotes.length]
  const nba = actions[0]

  const acceptAction = async (a: NextAction) => {
    if (a.kind === 'task' && a.refId) await run(() => toggleTask(a.refId!), 'Bravo, c’est fait.')
    else if (a.kind === 'habit' && a.refId) await run(() => setHabitStatus(a.refId!, t, 'done'), 'Habitude accomplie')
    else navigate(a.link)
  }
  const dismissAction = async (a: NextAction) => {
    const cur = await getKV<{ date: string; ids: string[] }>('nbaDismissed', { date: '', ids: [] })
    await setKV('nbaDismissed', { date: t, ids: [...(cur.date === t ? cur.ids : []), a.id] })
  }
  const rescheduleAction = async (a: NextAction) => {
    if (a.kind === 'task' && a.refId) await run(() => postponeTask(a.refId!, addDays(t, 1)), 'Reportée à demain')
    else await dismissAction(a)
  }

  return (
    <div className="mx-auto w-full max-w-xl px-4 pt-safe pb-nav">
      {/* En-tête */}
      <header className="flex items-start justify-between pt-2">
        <div>
          <div className="eyebrow">{fmtLong(t)}</div>
          <h1 className="mt-1.5 text-[28px] leading-tight font-bold tracking-tight">{greeting(profile.name)}</h1>
          <p className="mt-1 text-[15px] text-muted">Une nouvelle journée pour construire ton avenir.</p>
        </div>
        <IconButton label="Paramètres" onClick={() => navigate('/settings')}>
          <Cog size={19} />
        </IconButton>
      </header>

      <Card className="mt-5 overflow-hidden" padded={false}>
        <div className="p-4">
          <div className="flex items-end justify-between">
            <div>
              <div className="eyebrow">{yi.phase === 'before' ? 'Avant le début' : yi.phase === 'after' ? 'Année terminée' : 'Année 2027'}</div>
              <div className="mt-1 text-[34px] leading-none font-black tracking-tighter tabular">
                {yi.phase === 'before' ? `J-${yi.daysUntilStart}` : yi.phase === 'after' ? '2027 ✓' : yi.daysRemaining}
                <span className="ml-1.5 text-[14px] font-semibold tracking-normal text-muted">{yi.phase === 'before' ? 'avant 2027' : yi.phase === 'during' ? 'jours restants' : ''}</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[22px] font-bold text-accent tabular">{Math.round(yi.progress * 100)} %</div>
              <div className="text-[12px] text-muted">de l’année écoulée</div>
            </div>
          </div>
          <div className="mt-3 flex gap-[3px]">
            {Array.from({ length: 12 }).map((_, m) => {
              const filled = Math.max(0, Math.min(1, yi.progress * 12 - m))
              return (
                <div key={m} className="h-1.5 flex-1 overflow-hidden rounded-full bg-card2">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${filled * 100}%` }} />
                </div>
              )
            })}
          </div>
          {yi.phase === 'after' && (
            <Button variant="soft" size="sm" className="mt-3" onClick={() => navigate('/year-end')}>
              Voir mon bilan 2027
            </Button>
          )}
        </div>
      </Card>

      <div className="mt-5 space-y-5">
        {/* Prochaine action */}
        {dash.showNextAction && (
          <Section title="Ta prochaine action">
            {nba ? (
              <motion.div layout className="card relative overflow-hidden p-4" style={{ background: 'linear-gradient(135deg, var(--accent-soft), transparent 60%), var(--card)' }}>
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-accent text-accent-ink">
                    <Zap size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[17px] leading-snug font-semibold">{nba.title}</div>
                    <div className="mt-0.5 text-[13px] text-muted">{nba.reason}</div>
                  </div>
                </div>
                <div className="mt-4 flex gap-2">
                  <Button size="sm" onClick={() => acceptAction(nba)}>
                    <Check size={15} /> {nba.kind === 'task' || nba.kind === 'habit' ? 'C’est fait' : 'J’y vais'}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => rescheduleAction(nba)}>
                    <ArrowRight size={15} /> {nba.kind === 'task' ? 'Demain' : 'Plus tard'}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => dismissAction(nba)}>
                    <X size={15} /> Ignorer
                  </Button>
                </div>
              </motion.div>
            ) : (
              <Card>
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-2xl bg-card2 text-accent">
                    <Sparkles size={20} />
                  </span>
                  <div className="text-[14px] text-muted">Rien d’urgent. Ajoute une tâche liée à un objectif pour avancer.</div>
                </div>
              </Card>
            )}
          </Section>
        )}

        {msgs.length > 0 && (
          <div className="space-y-2">
            {msgs.slice(0, 2).map((m) => (
              <button key={m.id} onClick={() => m.link && navigate(m.link)} className={cx('card flex w-full items-start gap-3 p-3.5 text-left text-[14px]')}>
                <span className={cx('mt-0.5', m.tone === 'warning' ? 'text-warn' : m.tone === 'success' ? 'text-accent' : 'text-info')}>
                  {m.tone === 'warning' ? <AlertTriangle size={17} /> : m.tone === 'success' ? <PartyPopper size={17} /> : <Info size={17} />}
                </span>
                <span className="flex-1">{m.text}</span>
              </button>
            ))}
          </div>
        )}

        {/* Priorités du jour */}
        <Section
          title="Priorités du jour"
          action={
            <button onClick={() => setSheet('task')} className="flex items-center gap-1 text-[13px] font-semibold text-accent">
              <Plus size={15} /> Ajouter
            </button>
          }
        >
          {todayTasks.length ? (
            <List>
              {todayTasks.slice(0, 7).map((x) => (
                <TaskRow key={x.id} task={x} onEdit={setEditTask} showDate={x.date !== t} />
              ))}
              {(todayTasks.length > 7 || overdueCount > 0) && (
                <div className="flex items-center justify-between px-4 py-2.5 text-[13px]">
                  {overdueCount > 0 ? (
                    <button className="font-semibold text-warn" onClick={() => run(rollOverdueToToday, 'Tâches en retard déplacées à aujourd’hui')}>
                      Déplacer {overdueCount} en retard à aujourd’hui
                    </button>
                  ) : (
                    <span />
                  )}
                  <button className="flex items-center text-muted" onClick={() => navigate('/planner')}>
                    Tout voir <ChevronRight size={15} />
                  </button>
                </div>
              )}
            </List>
          ) : (
            <Empty title="Aucune tâche aujourd’hui" text="Choisis les trois actions qui feront avancer ta vie aujourd’hui." action={<Button size="sm" onClick={() => setSheet('task')}>Ajouter une tâche</Button>} />
          )}
        </Section>

        {/* Habitudes */}
        <Section
          title={`Habitudes · ${habitsDone}/${habits.length}`}
          action={
            <button onClick={() => navigate('/habits')} className="flex items-center text-[13px] font-semibold text-accent">
              Gérer <ChevronRight size={15} />
            </button>
          }
        >
          {habits.length ? (
            <List>
              {habits.map((h) => {
                const s = recToday.get(h.id)
                const streak = streaks.find((x) => x.h.id === h.id)?.s || 0
                return (
                  <div key={h.id} className="flex items-center gap-3 px-4 py-3">
                    <DayStatusButton status={s} onClick={() => run(() => setHabitStatus(h.id, t, nextStatus(s)))} label={`État de ${h.name}`} />
                    <button className="min-w-0 flex-1 text-left" onClick={() => navigate('/habits/' + h.id)}>
                      <div className={cx('truncate text-[15px] font-medium', s === 'done' && 'text-muted')}>{h.name}</div>
                      <div className="text-[12px] text-muted">
                        {h.target && `${h.target} · `}
                        {streak > 0 ? `🔥 ${streak} ${h.frequency === 'weekly' ? 'sem.' : 'j'}` : 'Pas de série en cours'}
                      </div>
                    </button>
                  </div>
                )
              })}
              <div className="px-4 py-2 text-[11.5px] text-muted">Touche pour alterner : accompli → non accompli → non applicable.</div>
            </List>
          ) : (
            <Empty icon={<Repeat size={22} />} title="Aucune habitude prévue" text="Crée tes habitudes pour construire ta discipline." action={<Button size="sm" onClick={() => setSheet('habit')}>Créer une habitude</Button>} />
          )}
        </Section>

        {/* Score de transformation */}
        {dash.showScore && scores && <ScoreCard scores={scores} />}

        {/* Statistiques rapides */}
        {dash.showStats && (
          <Section title="En un coup d’œil">
            <div className="grid grid-cols-2 gap-2.5">
              <Stat label="Habitudes aujourd’hui" value={habits.length ? `${habitsDone}/${habits.length}` : '—'} />
              <Stat label="Tâches terminées" value={tasksDoneToday} hint="aujourd’hui" />
              {best && best.s > 0 && <Stat label="Meilleure série en cours" value={`${best.s} ${best.h.frequency === 'weekly' ? 'sem.' : 'j'}`} hint={best.h.name} accent />}
              {weekRate !== null && <Stat label="Réalisation de la semaine" value={pct(weekRate)} hint="habitudes et tâches" />}
              {extra.liberte?.started && <Stat label="Jours sans tabac" value={extra.liberte.currentStreak} hint={extra.liberte.moneySaved !== null ? `${fmtDA(extra.liberte.moneySaved)} économisés` : undefined} accent />}
              {extra.clean && <Stat label="Série clean" value={`${extra.clean.currentStreak} j`} hint={`Meilleure : ${extra.clean.bestStreak} j`} />}
              {extra.biz && <Stat label="Business ce mois" value={fmtDA(extra.biz.revenue)} hint={`Bénéfice net : ${fmtDA(extra.biz.netProfit)}`} />}
            </div>
          </Section>
        )}

        {/* Motivation */}
        {dash.showMotivation && (
          <Card className="relative overflow-hidden">
            <Quote className="absolute -top-1 right-2 text-accent opacity-15" size={70} />
            <div className="eyebrow">Motivation du jour</div>
            <p className="mt-2 text-[17px] leading-snug font-semibold">« {quote} »</p>
            <button onClick={() => navigate('/settings?tab=motivation')} className="mt-3 text-[13px] font-semibold text-accent">
              Écrire mes propres messages
            </button>
          </Card>
        )}

        {/* Actions rapides */}
        <Section title="Actions rapides">
          <div className="grid grid-cols-4 gap-2">
            {(
              [
                ['task', 'Tâche', Plus],
                ['habit', 'Habitude', Repeat],
                ['journal', 'Journal', PenLine],
                ['expense', 'Dépense', Receipt],
                ['sale', 'Vente', ShoppingBag],
                ['daily', 'Bilan du jour', ClipboardCheck],
                ['mood', 'État du jour', Smile],
              ] as const
            ).map(([k, label, I]) => (
              <button key={k} onClick={() => setSheet(k)} className="card flex flex-col items-center gap-1.5 px-1 py-3 text-[11.5px] font-medium active:scale-95">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent-soft text-accent">
                  <I size={18} />
                </span>
                {label}
              </button>
            ))}
            <button onClick={() => navigate('/future')} className="card flex flex-col items-center gap-1.5 px-1 py-3 text-[11.5px] font-medium active:scale-95">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-accent-ink">
                <Sparkles size={18} />
              </span>
              Futur moi
            </button>
          </div>
        </Section>

        <p className="pt-2 text-center text-[12px] tracking-wide text-muted">DREAM BIG. WORK HARD. — 2027 · NOUVELLE ÈRE</p>
      </div>

      <TaskSheet open={sheet === 'task' || !!editTask} task={editTask} onClose={() => { setSheet(null); setEditTask(undefined) }} />
      <HabitSheet open={sheet === 'habit'} onClose={() => setSheet(null)} />
      <JournalSheet open={sheet === 'journal' || sheet === 'daily'} defaults={sheet === 'daily' ? { type: 'quotidien' } : undefined} onClose={() => setSheet(null)} />
      <MoneySheet open={sheet === 'expense'} onClose={() => setSheet(null)} />
      <BizTxSheet open={sheet === 'sale'} onClose={() => setSheet(null)} />
      <MoodSheet open={sheet === 'mood'} onClose={() => setSheet(null)} />
    </div>
  )
}

function ScoreCard({ scores }: { scores: ReturnType<typeof computeScores> }) {
  const [info, setInfo] = useState(false)
  return (
    <Section
      title="Score de transformation"
      action={
        <button onClick={() => setInfo(!info)} className="flex items-center gap-1 text-[13px] text-muted" aria-label="Définition du score">
          <Info size={14} /> Définition
        </button>
      }
    >
      <Card>
        <div className="flex items-center gap-4">
          <Ring value={scores.overall} size={96} stroke={9}>
            <div className="text-center">
              <div className="text-[22px] font-bold tabular">{scores.overall === null ? '—' : Math.round(scores.overall * 100)}</div>
              <div className="text-[10px] text-muted">/ 100</div>
            </div>
          </Ring>
          <div className="flex-1 text-[13.5px] text-muted">
            {scores.overall === null ? 'Ton score apparaîtra dès que tu auras enregistré des progrès sur tes objectifs ou tes habitudes.' : 'Progression réelle de tes grands objectifs, combinée à ta régularité.'}
          </div>
        </div>
        {info && <p className="mt-3 rounded-xl bg-card2 p-3 text-[12.5px] text-muted">{SCORE_DEFINITION}</p>}
        <div className="mt-4 space-y-2.5">
          {(Object.keys(SCORE_LABELS) as ScoreKey[]).map((k) => {
            const v = scores.byKey[k]
            return (
              <div key={k}>
                <div className="mb-1 flex justify-between text-[13px]">
                  <span>{SCORE_LABELS[k]}</span>
                  <span className="text-muted tabular">{v.score === null ? 'Pas de données' : `${Math.round(v.score * 100)} %`}</span>
                </div>
                <ProgressBar value={v.score} />
              </div>
            )
          })}
        </div>
      </Card>
    </Section>
  )
}
