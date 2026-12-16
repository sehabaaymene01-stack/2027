// Modèles de données — 2027 Nouvelle Ère
// Toutes les dates « jour » sont des chaînes ISO locales "YYYY-MM-DD".

export type ID = string

export type Category =
  | 'spiritualite'
  | 'sante'
  | 'business'
  | 'education'
  | 'independance'
  | 'relations'
  | 'famille'
  | 'developpement'
  | 'administration'
  | 'discipline'
  | 'finances'

export type Priority = 'critique' | 'haute' | 'moyenne' | 'basse'

export interface Timestamps {
  createdAt: number
  updatedAt: number
}

// ---------- Objectifs ----------
export type GoalType = 'numeric' | 'binary' | 'milestone' | 'habit' | 'financial' | 'time'
export type GoalLevel = 'ambition' | 'year' | 'quarter' | 'month' | 'week'
export type GoalStatus = 'active' | 'paused' | 'postponed' | 'completed' | 'archived'

export interface Goal extends Timestamps {
  id: ID
  title: string
  description: string
  category: Category
  priority: Priority
  type: GoalType
  level: GoalLevel
  parentId?: ID
  period?: string // ex: 2027-Q1, 2027-03, 2027-W05
  startDate?: string
  deadline?: string
  status: GoalStatus
  target?: number
  current?: number
  unit?: string
  linkedHabitId?: ID
  notes: string
  critical?: boolean
  completedAt?: number
  seedKey?: string
  order?: number
}

export interface GoalMilestone {
  id: ID
  goalId: ID
  title: string
  done: boolean
  doneAt?: number
  order: number
}

export interface GoalLog {
  id: ID
  goalId: ID
  date: string
  kind: 'progress' | 'status' | 'milestone' | 'note'
  value?: number
  text: string
  createdAt: number
}

// ---------- Tâches ----------
export interface SubTask {
  id: ID
  title: string
  done: boolean
}

export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly'

export interface Task extends Timestamps {
  id: ID
  title: string
  notes: string
  date?: string // undefined = à planifier
  time?: string
  priority: Priority
  category?: Category
  goalId?: ID
  businessId?: ID
  projectId?: ID
  done: boolean
  doneAt?: number
  postponeCount: number
  recurrence: Recurrence
  subtasks: SubTask[]
  reminder?: boolean
}

// ---------- Habitudes ----------
export type HabitFrequency = 'daily' | 'weekly' | 'custom'
export type DayStatus = 'done' | 'missed' | 'na'

export interface Habit extends Timestamps {
  id: ID
  name: string
  category: Category
  frequency: HabitFrequency
  weekdays: number[] // 0=dimanche ... pour 'custom'
  timesPerWeek: number // pour 'weekly'
  startDate: string
  endDate?: string
  target: string
  reminderTime?: string
  archived: boolean
  order: number
}

export interface HabitRecord {
  id: ID
  habitId: ID
  date: string
  status: DayStatus
  updatedAt: number
}

// ---------- Défis ----------
export type ChallengeKind = 'daily' | 'count' | 'oneoff'
export type ChallengeStatus = 'library' | 'scheduled' | 'active' | 'completed' | 'abandoned'

export interface Challenge extends Timestamps {
  id: ID
  key?: string
  title: string
  group: string // A..I ou 'perso'
  category: Category
  description: string
  kind: ChallengeKind
  durationDays: number
  requiredDays: number // jours réussis nécessaires
  countTarget: number // pour 'count'
  unit: string
  target: string
  safetyNote?: string
  status: ChallengeStatus
  plannedStart?: string
  startDate?: string
  completedAt?: number
  notes: string
  custom: boolean
  attempts: number
}

export interface ChallengeRecord {
  id: ID
  challengeId: ID
  date: string
  status: DayStatus
  value?: number
  note?: string
  attempt: number
  updatedAt: number
}

// ---------- Journal & humeur ----------
export type JournalType = 'quotidien' | 'libre' | 'gratitude' | 'reflexion' | 'lecon' | 'souvenir' | 'spirituel' | 'relation' | 'famille' | 'proprete'

export interface JournalEntry extends Timestamps {
  id: ID
  date: string
  type: JournalType
  title: string
  content: string
  mood?: number
  gratitude: string[]
  prompts: Record<string, string>
  photos: Blob[]
  tags: string[]
  private: boolean
}

export interface MoodRecord {
  id: ID
  date: string
  mood: number // 1..5
  energy: number // 1..5
  note: string
  updatedAt: number
}

// ---------- Liberté / Propreté ----------
export interface SmokingRecord {
  id: ID
  date: string
  count: number
  trigger: string
  note: string
  plan: string
  createdAt: number
}

export interface CleanRecord {
  id: ID
  date: string
  status: 'clean' | 'nonclean'
  triggers: string[]
  note: string
  updatedAt: number
}

// ---------- Business ----------
export interface BusinessProfile extends Timestamps {
  id: ID
  name: string
  description: string
  monthlyTargets: Record<string, number> // "YYYY-MM" -> DA
  defaultMonthlyTarget: number
  archived: boolean
  order: number
  seedKey?: string
}

export type BizTxType = 'sale' | 'expense' | 'refund'

export interface BusinessTransaction {
  id: ID
  businessId: ID
  date: string
  type: BizTxType
  amount: number
  quantity: number
  category: string // dépense: achat_produits, marketing, livraison, autre ; vente: catégorie produit
  note: string
  createdAt: number
}

export interface ProjectMilestone {
  id: ID
  title: string
  done: boolean
}

export interface BusinessProject extends Timestamps {
  id: ID
  businessId: ID
  title: string
  kind: string
  budget: number
  launchDate?: string
  status: 'idee' | 'planifie' | 'en_cours' | 'lance' | 'pause'
  notes: string
  milestones: ProjectMilestone[]
}

export interface BusinessIdea extends Timestamps {
  id: ID
  title: string
  type: 'business' | 'produit' | 'site' | 'logiciel' | 'marketing' | 'opportunite'
  description: string
  status: 'nouvelle' | 'a_etudier' | 'convertie' | 'abandonnee'
  projectId?: ID
}

// ---------- Finances personnelles ----------
export type PersonalTxType = 'income' | 'expense' | 'saving'

export interface PersonalTransaction {
  id: ID
  date: string
  type: PersonalTxType
  amount: number
  category: string
  note: string
  savingsGoalId?: ID
  recurringId?: ID
  createdAt: number
}

export interface SavingsGoal extends Timestamps {
  id: ID
  name: string
  kind: 'moto' | 'voiture' | 'voyage' | 'business' | 'urgence' | 'autre'
  target: number
  deadline?: string
  archived: boolean
}

export interface RecurringItem extends Timestamps {
  id: ID
  name: string
  type: 'income' | 'expense'
  amount: number
  category: string
  dayOfMonth: number
  active: boolean
  appliedMonths: string[]
}

// ---------- Santé ----------
export type WorkoutType = 'musculation' | 'course' | 'natation' | 'velo' | 'marche' | 'mobilite' | 'autre'

export interface WorkoutRecord {
  id: ID
  date: string
  type: WorkoutType
  durationMin: number
  distanceKm?: number
  intensity: 1 | 2 | 3
  note: string
  createdAt: number
}

export interface MetricRecord {
  id: ID
  kind: 'weight' | 'steps' | 'sleep'
  date: string
  value: number
  updatedAt: number
}

export interface NutritionRecord {
  id: ID
  date: string
  meal: 'petit_dej' | 'dejeuner' | 'diner' | 'collation'
  description: string
  calories?: number
  protein?: number
  carbs?: number
  fat?: number
  createdAt: number
}

export interface PersonalRecord {
  id: ID
  name: string
  value: number
  unit: string
  date: string
  createdAt: number
}

// ---------- Spiritualité ----------
export interface HizbProgress {
  id: ID // "hizb-1" ... "hizb-60"
  hizb: number
  quarters: number // 0..4 (rub' mémorisés)
  updatedAt: number
}

export interface QuranSession {
  id: ID
  date: string
  kind: 'lecture' | 'memorisation' | 'revision'
  amount: number // en hizb (peut être fractionnaire)
  durationMin: number
  note: string
  createdAt: number
}

export type PrayerName = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
export type PrayerState = 'heure' | 'retard' | 'manquee'

export interface PrayerRecord {
  id: ID
  date: string
  prayers: Partial<Record<PrayerName, PrayerState>>
  duha?: boolean
  qiyam?: boolean
  updatedAt: number
}

// ---------- Éducation ----------
export interface Book extends Timestamps {
  id: ID
  title: string
  author: string
  status: 'a_lire' | 'en_cours' | 'termine'
  pages: number
  currentPage: number
  startedAt?: string
  finishedAt?: string
  rating?: number
  notes: string
  quotes: string[]
}

export type LearningSubject = 'web' | 'dev' | 'espagnol' | 'lecture' | 'discipline' | 'autre'

export interface LearningSession {
  id: ID
  date: string
  subject: LearningSubject
  durationMin: number
  note: string
  courseId?: ID
  createdAt: number
}

export interface Course extends Timestamps {
  id: ID
  title: string
  provider: string
  subject: LearningSubject
  status: 'a_faire' | 'en_cours' | 'termine'
  progress: number
  notes: string
}

export interface VocabWord {
  id: ID
  es: string
  fr: string
  example: string
  mastered: boolean
  learnedAt: string
  createdAt: number
}

// ---------- Administration ----------
export interface ChecklistItem {
  id: ID
  title: string
  done: boolean
}

export interface AdminItem extends Timestamps {
  id: ID
  title: string
  area: 'militaire' | 'casnos' | 'passeport' | 'visa' | 'autre'
  status: 'a_faire' | 'en_cours' | 'en_attente' | 'termine'
  critical: boolean
  deadline?: string
  appointmentDate?: string
  expiryDate?: string
  nextAction: string
  notes: string
  checklist: ChecklistItem[]
  seedKey?: string
}

// ---------- Relations / Famille ----------
export interface Person extends Timestamps {
  id: ID
  name: string
  relation: 'famille' | 'couple' | 'ami'
  role: string
  importantDates: { id: ID; label: string; date: string }[]
  notes: string
}

export interface ContactLog {
  id: ID
  personId: ID
  date: string
  kind: 'appel' | 'visite' | 'message' | 'activite'
  note: string
  createdAt: number
}

export interface NoteItem extends Timestamps {
  id: ID
  space: string
  title: string
  content: string
  done: boolean
}

// ---------- Vision / Expériences ----------
export interface VisionItem extends Timestamps {
  id: ID
  section: string
  image?: Blob
  caption: string
  affirmation: string
}

export interface Snapshot extends Timestamps {
  id: ID
  date: string
  label: string
  text: string
  image?: Blob
  metrics: Record<string, number>
}

export interface BucketItem extends Timestamps {
  id: ID
  title: string
  description: string
  category: string
  priority: Priority
  targetDate?: string
  done: boolean
  doneAt?: string
  photo?: Blob
  memory: string
}

export interface CalendarEvent extends Timestamps {
  id: ID
  date: string
  title: string
  kind: 'evenement' | 'rdv' | 'anniversaire' | 'accomplissement'
  note: string
}

// ---------- Bilans ----------
export interface WeeklyReview extends Timestamps {
  id: ID // "2027-W05"
  week: string
  answers: Record<string, string>
  priorities: string[]
  stats: Record<string, number | null>
}

export interface MonthlyReview extends Timestamps {
  id: ID // "2027-03"
  month: string
  ratings: Record<string, number>
  answers: Record<string, string>
  priorities: string[]
  stats: Record<string, number | null>
}

export interface Achievement {
  key: string
  unlockedAt: number
  seen: boolean
}

export interface KV {
  key: string
  value: unknown
}
