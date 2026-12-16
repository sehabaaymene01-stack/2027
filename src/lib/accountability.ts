// Moteur de responsabilisation — 100 % local, basé uniquement sur les données saisies.
import type { AdminItem, GoalLog } from '../db/types'
import type { DataSet } from './analytics'
import { habitsRate } from './analytics'
import { currentStreak, habitsForDay } from './habits'
import { addDays, diffDays, today as todayISO, isoWeek, weekday } from './dates'
import { PRIORITY_RANK } from './goals'

export interface Insight {
  id: string
  tone: 'info' | 'warning' | 'success'
  text: string
  link?: string
}

export interface NextAction {
  id: string
  title: string
  reason: string
  kind: 'task' | 'habit' | 'goal' | 'admin' | 'review'
  refId?: string
  link: string
  score: number
}

export interface AccountabilityInput extends DataSet {
  goalLogs: GoalLog[]
  admin: AdminItem[]
  weeklyReviewIds: string[]
}

const PRIO_SCORE = [80, 60, 40, 20]

export function nextActions(d: AccountabilityInput, dismissed: string[] = [], ref = todayISO()): NextAction[] {
  const out: NextAction[] = []
  for (const t of d.tasks) {
    if (t.done || !t.date || t.date > ref) continue
    const base = PRIO_SCORE[PRIORITY_RANK[t.priority]]
    const overdue = t.date < ref
    out.push({
      id: 'task:' + t.id,
      title: t.title,
      reason: overdue ? `En retard depuis ${diffDays(t.date, ref)} jour(s)` : t.goalId ? 'Fait avancer un objectif' : `Priorité ${t.priority}`,
      kind: 'task',
      refId: t.id,
      link: '/planner',
      score: base + (overdue ? 25 : 0) + (t.goalId ? 10 : 0),
    })
  }
  for (const a of d.admin) {
    if (a.status === 'termine') continue
    const days = a.deadline ? diffDays(ref, a.deadline) : null
    if (a.critical || (days !== null && days <= 14)) {
      out.push({
        id: 'admin:' + a.id,
        title: a.nextAction ? a.nextAction : `Définir la prochaine étape : ${a.title}`,
        reason: days !== null ? (days < 0 ? `Échéance dépassée de ${-days} j` : `Échéance dans ${days} j`) : 'Priorité critique',
        kind: 'admin',
        refId: a.id,
        link: '/documents',
        score: (a.critical ? 75 : 50) + (days !== null ? Math.max(0, 30 - days) : 0),
      })
    }
  }
  const recByHabit = new Map<string, typeof d.habitRecords>()
  for (const r of d.habitRecords) {
    const l = recByHabit.get(r.habitId) || []
    l.push(r)
    recByHabit.set(r.habitId, l)
  }
  for (const h of habitsForDay(d.habits, ref)) {
    const recs = recByHabit.get(h.id) || []
    if (recs.some((r) => r.date === ref)) continue
    const streak = currentStreak(h, recs, ref)
    out.push({
      id: 'habit:' + h.id,
      title: h.name,
      reason: streak >= 2 ? `Protège ta série de ${streak} jours` : 'Habitude prévue aujourd’hui',
      kind: 'habit',
      refId: h.id,
      link: '/habits',
      score: 30 + Math.min(30, streak * 3),
    })
  }
  const weekAgo = addDays(ref, -7)
  for (const g of d.goals) {
    if (g.level !== 'ambition' || g.status !== 'active' || PRIORITY_RANK[g.priority] > 0) continue
    const recentLog = d.goalLogs.some((l) => l.goalId === g.id && l.date >= weekAgo)
    const pending = d.tasks.some((t) => t.goalId === g.id && !t.done)
    if (!recentLog && !pending) {
      out.push({
        id: 'goal:' + g.id,
        title: `Planifier une petite action : ${g.title}`,
        reason: 'Objectif critique sans action prévue',
        kind: 'goal',
        refId: g.id,
        link: '/goals/' + g.id,
        score: 45,
      })
    }
  }
  return out.filter((a) => !dismissed.includes(a.id)).sort((a, b) => b.score - a.score)
}

export function insights(d: AccountabilityInput, ref = todayISO()): Insight[] {
  const out: Insight[] = []
  const weekAgo = addDays(ref, -7)

  // Étape franchie récemment
  const recentMilestone = d.goalLogs.find((l) => l.kind === 'milestone' && l.text.startsWith('Jalon atteint') && l.date >= addDays(ref, -2))
  const recentGoal = d.goals.find((g) => g.status === 'completed' && g.completedAt && g.completedAt >= Date.now() - 3 * 86400000)
  if (recentMilestone || recentGoal) out.push({ id: 'milestone', tone: 'success', text: 'Excellent travail. Tu viens de franchir une étape importante.' })

  // Objectif important sans progrès
  const stale = d.goals
    .filter((g) => g.level === 'ambition' && g.status === 'active' && PRIORITY_RANK[g.priority] <= 1)
    .filter((g) => {
      const goalCreated = g.createdAt < Date.now() - 7 * 86400000
      const logged = d.goalLogs.some((l) => l.goalId === g.id && l.date >= weekAgo)
      const taskDone = d.tasks.some((t) => t.goalId === g.id && t.done && t.doneAt && t.doneAt >= Date.now() - 7 * 86400000)
      return goalCreated && !logged && !taskDone
    })
    .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority])
  if (stale.length) out.push({ id: 'stale:' + stale[0].id, tone: 'warning', text: `Tu n’as pas avancé sur « ${stale[0].title} » cette semaine. Quelle petite action peux-tu réaliser aujourd’hui ?`, link: '/goals/' + stale[0].id })

  // Régularité en baisse
  const evaluable = d.habitRecords.filter((r) => r.date >= weekAgo && r.date < ref && r.status !== 'na').length
  const rate = habitsRate(d.habits, d.habitRecords, weekAgo, addDays(ref, -1), ref)
  if (rate !== null && evaluable >= 4 && rate < 0.5) out.push({ id: 'habits-low', tone: 'warning', text: 'Ta régularité diminue. Réduis temporairement tes objectifs et retrouve ton rythme.', link: '/habits' })

  // Programme surchargé
  const todayOpen = d.tasks.filter((t) => t.date === ref && !t.done).length
  if (todayOpen > 8) out.push({ id: 'overload', tone: 'warning', text: `Ton programme est trop chargé (${todayOpen} tâches). Identifie les trois priorités essentielles.`, link: '/planner' })

  // Tâche reportée régulièrement
  const postponed = d.tasks.filter((t) => !t.done && (t.postponeCount || 0) >= 3).sort((a, b) => b.postponeCount - a.postponeCount)[0]
  if (postponed) out.push({ id: 'postponed:' + postponed.id, tone: 'info', text: `« ${postponed.title} » revient régulièrement (${postponed.postponeCount} reports). Est-elle toujours importante pour toi ?`, link: '/planner' })

  // Administration critique sans prochaine étape
  const crit = d.admin.find((a) => a.critical && a.status !== 'termine' && !a.nextAction.trim())
  if (crit) out.push({ id: 'admin:' + crit.id, tone: 'warning', text: `« ${crit.title} » est critique mais n’a pas de prochaine étape définie.`, link: '/documents' })

  // Bilan hebdomadaire
  const wd = weekday(ref)
  if (wd === 0 || wd === 1) {
    const lastWeek = wd === 0 ? isoWeek(ref) : isoWeek(addDays(ref, -1))
    if (!d.weeklyReviewIds.includes(lastWeek)) out.push({ id: 'review', tone: 'info', text: 'C’est le moment de faire ton bilan hebdomadaire.', link: '/reviews' })
  }
  return out
}
