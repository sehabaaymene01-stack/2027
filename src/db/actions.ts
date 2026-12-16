// Opérations métier qui modifient la base (avec historique et garde-fous)
import { db, uid, now, getKV } from './db'
import type { Task, Goal, DayStatus, Challenge, Priority } from './types'
import { addDays, addMonths, today, YEAR } from '../lib/dates'
import { liberteStats, cleanStats, type LiberteSettings } from '../lib/money'
import { challengeProgress } from '../lib/challenges'

// ---------------- Tâches ----------------
export function makeTask(p: Partial<Task> & { title: string }): Task {
  const t = now()
  return {
    id: uid(),
    notes: '',
    priority: 'moyenne',
    done: false,
    postponeCount: 0,
    recurrence: 'none',
    subtasks: [],
    createdAt: t,
    updatedAt: t,
    ...p,
    title: p.title.trim(),
  }
}

export async function addTask(p: Partial<Task> & { title: string }) {
  if (!p.title.trim()) throw new Error('Le titre de la tâche est obligatoire.')
  const task = makeTask(p)
  await db.tasks.add(task)
  return task
}

function nextOccurrence(date: string, r: Task['recurrence']): string {
  if (r === 'daily') return addDays(date, 1)
  if (r === 'weekly') return addDays(date, 7)
  const m = addMonths(date.slice(0, 7), 1)
  const day = Number(date.slice(8, 10))
  const [y, mm] = m.split('-').map(Number)
  const last = new Date(y, mm, 0).getDate()
  return `${m}-${String(Math.min(day, last)).padStart(2, '0')}`
}

/** Coche / décoche une tâche. Une tâche récurrente cochée génère l'occurrence suivante (une seule fois). */
export async function toggleTask(id: string) {
  return db.transaction('rw', db.tasks, async () => {
    const t = await db.tasks.get(id)
    if (!t) return
    const done = !t.done
    await db.tasks.update(id, { done, doneAt: done ? now() : undefined, updatedAt: now() })
    if (done && t.recurrence !== 'none' && t.date) {
      const nextDate = nextOccurrence(t.date, t.recurrence)
      const exists = await db.tasks.where('date').equals(nextDate).filter((x) => x.title === t.title && x.recurrence === t.recurrence).count()
      if (!exists) {
        await db.tasks.add(makeTask({ ...t, id: uid(), date: nextDate, done: false, doneAt: undefined, postponeCount: 0, subtasks: t.subtasks.map((s) => ({ ...s, done: false })) }))
      }
    }
  })
}

/** Reporte une tâche (par défaut au lendemain). Ne supprime jamais rien. */
export async function postponeTask(id: string, toDate?: string) {
  const t = await db.tasks.get(id)
  if (!t) return
  const target = toDate || addDays(t.date && t.date >= today() ? t.date : today(), 1)
  await db.tasks.update(id, { date: target, postponeCount: (t.postponeCount || 0) + 1, updatedAt: now() })
}

/** Déplace toutes les tâches non terminées d'avant aujourd'hui vers aujourd'hui. */
export async function rollOverdueToToday() {
  const t = today()
  const overdue = await db.tasks.where('date').below(t).filter((x) => !x.done).toArray()
  await db.transaction('rw', db.tasks, async () => {
    for (const x of overdue) await db.tasks.update(x.id, { date: t, postponeCount: (x.postponeCount || 0) + 1, updatedAt: now() })
  })
  return overdue.length
}

export async function setTaskPriority(id: string, priority: Priority) {
  await db.tasks.update(id, { priority, updatedAt: now() })
}

// ---------------- Habitudes ----------------
/** Fixe l'état d'une habitude pour un jour. status=null efface l'enregistrement. */
export async function setHabitStatus(habitId: string, date: string, status: DayStatus | null) {
  const existing = await db.habitRecords.where('[habitId+date]').equals([habitId, date]).first()
  if (status === null) {
    if (existing) await db.habitRecords.delete(existing.id)
    return
  }
  if (existing) await db.habitRecords.update(existing.id, { status, updatedAt: now() })
  else await db.habitRecords.add({ id: uid(), habitId, date, status, updatedAt: now() })
}

/** Cycle simple : vide → accompli → non accompli → non applicable → vide */
export function nextStatus(s: DayStatus | undefined): DayStatus | null {
  if (!s) return 'done'
  if (s === 'done') return 'missed'
  if (s === 'missed') return 'na'
  return null
}

export async function deleteHabit(id: string) {
  await db.transaction('rw', db.habits, db.habitRecords, db.goals, async () => {
    await db.habitRecords.where('habitId').equals(id).delete()
    await db.habits.delete(id)
    // Les objectifs liés sont conservés : on retire seulement le lien.
    const linked = await db.goals.filter((g) => g.linkedHabitId === id).toArray()
    for (const g of linked) await db.goals.update(g.id, { linkedHabitId: undefined, updatedAt: now() })
  })
}

// ---------------- Objectifs ----------------
export async function logGoal(goalId: string, kind: 'progress' | 'status' | 'milestone' | 'note', text: string, value?: number) {
  await db.goalLogs.add({ id: uid(), goalId, date: today(), kind, text, value, createdAt: now() })
}

export async function setGoalCurrent(goal: Goal, current: number, note = '') {
  const prev = goal.current || 0
  await db.goals.update(goal.id, { current, updatedAt: now() })
  if (current !== prev) await logGoal(goal.id, 'progress', note || `${prev} → ${current}${goal.unit ? ' ' + goal.unit : ''}`, current)
}

export async function setGoalStatus(goal: Goal, status: Goal['status']) {
  await db.goals.update(goal.id, { status, completedAt: status === 'completed' ? now() : undefined, updatedAt: now() })
  await logGoal(goal.id, 'status', `Statut : ${status}`)
}

export async function toggleMilestone(id: string) {
  const m = await db.goalMilestones.get(id)
  if (!m) return
  const done = !m.done
  await db.goalMilestones.update(id, { done, doneAt: done ? now() : undefined })
  await logGoal(m.goalId, 'milestone', `${done ? 'Jalon atteint' : 'Jalon rouvert'} : ${m.title}`)
}

/** Supprime un objectif et ses sous-objectifs ; les tâches liées sont conservées (lien retiré). */
export async function deleteGoal(id: string) {
  await db.transaction('rw', db.goals, db.goalMilestones, db.goalLogs, db.tasks, async () => {
    const all = await db.goals.toArray()
    const ids = new Set<string>([id])
    let added = true
    while (added) {
      added = false
      for (const g of all) if (g.parentId && ids.has(g.parentId) && !ids.has(g.id)) {
        ids.add(g.id)
        added = true
      }
    }
    for (const gid of ids) {
      await db.goalMilestones.where('goalId').equals(gid).delete()
      await db.goalLogs.where('goalId').equals(gid).delete()
      const tasks = await db.tasks.where('goalId').equals(gid).toArray()
      for (const t of tasks) await db.tasks.update(t.id, { goalId: undefined })
      await db.goals.delete(gid)
    }
  })
}

// ---------------- Défis ----------------
export async function startChallenge(c: Challenge, startDate = today()) {
  const scheduled = startDate > today()
  await db.challenges.update(c.id, {
    status: scheduled ? 'scheduled' : 'active',
    plannedStart: startDate,
    startDate,
    completedAt: undefined,
    // Une nouvelle tentative démarre un historique séparé ; les anciennes tentatives sont conservées.
    attempts: c.status === 'completed' || c.status === 'abandoned' ? (c.attempts || 1) + 1 : Math.max(1, c.attempts || 1),
    updatedAt: now(),
  })
}

export async function setChallengeDay(c: Challenge, date: string, status: DayStatus | null, value?: number, note?: string) {
  const rec = await db.challengeRecords.where('[challengeId+date+attempt]').equals([c.id, date, c.attempts]).first()
  if (status === null) {
    if (rec) await db.challengeRecords.delete(rec.id)
  } else if (rec) await db.challengeRecords.update(rec.id, { status, value, note, updatedAt: now() })
  else await db.challengeRecords.add({ id: uid(), challengeId: c.id, date, status, value, note, attempt: c.attempts, updatedAt: now() })
  await maybeCompleteChallenge(c.id)
}

export async function maybeCompleteChallenge(id: string) {
  const c = await db.challenges.get(id)
  if (!c) return false
  const recs = await db.challengeRecords.where('challengeId').equals(id).toArray()
  const p = challengeProgress(c, recs)
  if (p.shouldComplete) {
    await db.challenges.update(id, { status: 'completed', completedAt: now(), updatedAt: now() })
    return true
  }
  return false
}

/** Active les défis planifiés dont la date de début est arrivée. */
export async function activateScheduledChallenges() {
  const t = today()
  const list = await db.challenges.where('status').equals('scheduled').toArray()
  for (const c of list) if ((c.startDate || '') <= t) await db.challenges.update(c.id, { status: 'active', updatedAt: now() })
}

// ---------------- Synchronisation des objectifs automatiques ----------------
export async function syncAutoGoals() {
  const goals = await db.goals.filter((g) => !!g.seedKey).toArray()
  const byKey = new Map(goals.map((g) => [g.seedKey!, g]))
  const upd = async (key: string, value: number) => {
    const g = byKey.get(key)
    if (g && g.type === 'numeric' && (g.current || 0) !== value) await setGoalCurrent(g, value, 'Synchronisation automatique')
  }
  const hizb = await db.hizb.toArray()
  await upd('hizb20', Math.round((hizb.reduce((s, h) => s + h.quarters, 0) / 4) * 100) / 100)
  const lib = await getKV<LiberteSettings | null>('liberte', null)
  if (lib) await upd('tabac', liberteStats(lib, await db.smoking.toArray()).smokeFreeDays)
  await upd('clean', cleanStats(await db.clean.toArray()).totalClean)
  await upd('livres', await db.books.filter((b) => b.status === 'termine' && (b.finishedAt || '').startsWith(String(YEAR))).count())
  await upd('espagnol', await db.vocab.count())
}
