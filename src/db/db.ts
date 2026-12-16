import Dexie, { type Table } from 'dexie'
import type * as T from './types'

export const DB_NAME = 'nouvelle-ere-2027'

/** Schéma v1 — conservé tel quel pour que les migrations restent rejouables. */
export const SCHEMA_V1: Record<string, string> = {
  kv: 'key',
  goals: 'id, category, level, parentId, status, seedKey',
  goalMilestones: 'id, goalId',
  goalLogs: 'id, goalId, date',
  tasks: 'id, date, done, goalId, priority',
  habits: 'id, category, archived',
  habitRecords: 'id, &[habitId+date], habitId, date',
  challenges: 'id, key, status, group',
  challengeRecords: 'id, &[challengeId+date+attempt], challengeId, date',
  journal: 'id, date, type',
  moods: 'id, &date',
  smoking: 'id, date',
  clean: 'id, &date',
  businesses: 'id, seedKey',
  bizTx: 'id, businessId, date, type',
  bizProjects: 'id, businessId',
  bizIdeas: 'id, status',
  personalTx: 'id, date, type, savingsGoalId',
  savingsGoals: 'id',
  recurring: 'id',
  workouts: 'id, date, type',
  metrics: 'id, &[kind+date], kind, date',
  nutrition: 'id, date',
  records: 'id',
  hizb: 'id, hizb',
  quranSessions: 'id, date, kind',
  prayers: 'id, &date',
  books: 'id, status',
  learning: 'id, date, subject',
  courses: 'id',
  vocab: 'id, learnedAt',
  admin: 'id, area, seedKey',
  people: 'id, relation',
  contacts: 'id, personId, date',
  notes: 'id, space',
  vision: 'id, section',
  snapshots: 'id, date',
  bucket: 'id, done',
  events: 'id, date',
  weeklyReviews: 'id',
  monthlyReviews: 'id',
  achievements: 'key',
}

/** Schéma v2 — ajoute les index businessId / projectId sur les tâches. */
export const SCHEMA_V2: Record<string, string> = {
  ...SCHEMA_V1,
  tasks: 'id, date, done, goalId, priority, businessId, projectId',
}

export class NEDatabase extends Dexie {
  kv!: Table<T.KV, string>
  goals!: Table<T.Goal, string>
  goalMilestones!: Table<T.GoalMilestone, string>
  goalLogs!: Table<T.GoalLog, string>
  tasks!: Table<T.Task, string>
  habits!: Table<T.Habit, string>
  habitRecords!: Table<T.HabitRecord, string>
  challenges!: Table<T.Challenge, string>
  challengeRecords!: Table<T.ChallengeRecord, string>
  journal!: Table<T.JournalEntry, string>
  moods!: Table<T.MoodRecord, string>
  smoking!: Table<T.SmokingRecord, string>
  clean!: Table<T.CleanRecord, string>
  businesses!: Table<T.BusinessProfile, string>
  bizTx!: Table<T.BusinessTransaction, string>
  bizProjects!: Table<T.BusinessProject, string>
  bizIdeas!: Table<T.BusinessIdea, string>
  personalTx!: Table<T.PersonalTransaction, string>
  savingsGoals!: Table<T.SavingsGoal, string>
  recurring!: Table<T.RecurringItem, string>
  workouts!: Table<T.WorkoutRecord, string>
  metrics!: Table<T.MetricRecord, string>
  nutrition!: Table<T.NutritionRecord, string>
  records!: Table<T.PersonalRecord, string>
  hizb!: Table<T.HizbProgress, string>
  quranSessions!: Table<T.QuranSession, string>
  prayers!: Table<T.PrayerRecord, string>
  books!: Table<T.Book, string>
  learning!: Table<T.LearningSession, string>
  courses!: Table<T.Course, string>
  vocab!: Table<T.VocabWord, string>
  admin!: Table<T.AdminItem, string>
  people!: Table<T.Person, string>
  contacts!: Table<T.ContactLog, string>
  notes!: Table<T.NoteItem, string>
  vision!: Table<T.VisionItem, string>
  snapshots!: Table<T.Snapshot, string>
  bucket!: Table<T.BucketItem, string>
  events!: Table<T.CalendarEvent, string>
  weeklyReviews!: Table<T.WeeklyReview, string>
  monthlyReviews!: Table<T.MonthlyReview, string>
  achievements!: Table<T.Achievement, string>

  constructor(name = DB_NAME) {
    super(name)
    this.version(1).stores(SCHEMA_V1)
    this.version(2)
      .stores(SCHEMA_V2)
      .upgrade(async (tx) => {
        // Normalise les tâches créées avant la v2 (champs ajoutés ultérieurement).
        await tx
          .table('tasks')
          .toCollection()
          .modify((t: Partial<T.Task>) => {
            if (typeof t.postponeCount !== 'number') t.postponeCount = 0
            if (!Array.isArray(t.subtasks)) t.subtasks = []
            if (!t.recurrence) t.recurrence = 'none'
            if (typeof t.notes !== 'string') t.notes = ''
          })
      })
  }
}

export const DB_VERSION = 2

export let db = new NEDatabase()

/** Utilisé par les tests pour repartir d'une base propre. */
export function _setDb(instance: NEDatabase) {
  db = instance
}

export const TABLE_NAMES = Object.keys(SCHEMA_V2)

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

export const now = () => Date.now()

// ---------- Clé / valeur ----------
export async function getKV<V>(key: string, fallback: V): Promise<V> {
  const row = await db.kv.get(key)
  return row ? (row.value as V) : fallback
}

export async function setKV<V>(key: string, value: V) {
  await db.kv.put({ key, value })
}
