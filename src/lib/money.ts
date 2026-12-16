import type { BusinessTransaction, PersonalTransaction, SavingsGoal, SmokingRecord, CleanRecord } from '../db/types'
import { addDays, diffDays, daysBetween, today as todayISO } from './dates'

export function fmtDA(n: number): string {
  const v = Math.round(n)
  return v.toLocaleString('fr-FR').replace(/ | /g, ' ') + ' DA'
}

export function round2(n: number) {
  return Math.round(n * 100) / 100
}

// ---------------- Business ----------------
export interface BizSummary {
  grossSales: number
  refunds: number
  revenue: number // ventes - remboursements
  expenses: number
  netProfit: number
  margin: number | null // profit / revenu
  orders: number
  items: number
  avgOrder: number | null
  expenseByCategory: Record<string, number>
}

export function bizSummary(tx: BusinessTransaction[]): BizSummary {
  let grossSales = 0
  let refunds = 0
  let expenses = 0
  let orders = 0
  let items = 0
  const expenseByCategory: Record<string, number> = {}
  for (const t of tx) {
    const amt = Math.max(0, Number(t.amount) || 0)
    if (t.type === 'sale') {
      grossSales += amt
      orders++
      items += Math.max(0, t.quantity || 0)
    } else if (t.type === 'refund') refunds += amt
    else {
      expenses += amt
      expenseByCategory[t.category] = (expenseByCategory[t.category] || 0) + amt
    }
  }
  const revenue = grossSales - refunds
  const netProfit = revenue - expenses
  return {
    grossSales,
    refunds,
    revenue,
    expenses,
    netProfit,
    margin: revenue > 0 ? netProfit / revenue : null,
    orders,
    items,
    avgOrder: orders > 0 ? grossSales / orders : null,
    expenseByCategory,
  }
}

export function txInRange<T extends { date: string }>(tx: T[], from: string, to: string): T[] {
  return tx.filter((t) => t.date >= from && t.date <= to)
}

// ---------------- Finances personnelles ----------------
export interface PersonalSummary {
  income: number
  expenses: number
  saved: number
  balance: number // revenus - dépenses - épargne
  byCategory: Record<string, number>
}

export function personalSummary(tx: PersonalTransaction[]): PersonalSummary {
  let income = 0
  let expenses = 0
  let saved = 0
  const byCategory: Record<string, number> = {}
  for (const t of tx) {
    const amt = Math.max(0, Number(t.amount) || 0)
    if (t.type === 'income') income += amt
    else if (t.type === 'expense') {
      expenses += amt
      byCategory[t.category] = (byCategory[t.category] || 0) + amt
    } else saved += amt
  }
  return { income, expenses, saved, balance: income - expenses - saved, byCategory }
}

export function savingsProgress(goal: SavingsGoal, tx: PersonalTransaction[]) {
  const saved = tx.filter((t) => t.type === 'saving' && t.savingsGoalId === goal.id).reduce((s, t) => s + Math.max(0, t.amount), 0)
  return { saved, ratio: goal.target > 0 ? Math.min(1, saved / goal.target) : 0, remaining: Math.max(0, goal.target - saved) }
}

/** Épargne mensuelle nécessaire pour atteindre l'objectif avant l'échéance. */
export function monthlyNeeded(remaining: number, deadline: string | undefined, ref = todayISO()): number | null {
  if (!deadline || remaining <= 0) return null
  const days = diffDays(ref, deadline)
  if (days <= 0) return remaining
  return remaining / Math.max(1, days / 30.44)
}

// ---------------- Liberté (tabac) ----------------
export interface LiberteSettings {
  quitDate?: string
  cigsPerDay: number
  packPrice: number
  cigsPerPack: number
  motivations: string[]
}

export interface LiberteStats {
  started: boolean
  currentStreak: number
  longestStreak: number
  smokeFreeDays: number
  cigarettesAvoided: number | null
  moneySaved: number | null
  relapses: number
}

/**
 * Règles :
 * - Un jour avec rechute n'est pas un jour sans tabac.
 * - Série actuelle = jours depuis le lendemain de la dernière rechute (ou depuis la date d'arrêt), aujourd'hui inclus.
 * - Cigarettes évitées = jours sans tabac × consommation de référence (+ écart les jours de rechute si inférieur).
 * - Économies = cigarettes évitées × (prix du paquet / cigarettes par paquet).
 */
export function liberteStats(s: LiberteSettings, relapses: SmokingRecord[], ref = todayISO()): LiberteStats {
  if (!s.quitDate || s.quitDate > ref) {
    return { started: false, currentStreak: 0, longestStreak: 0, smokeFreeDays: 0, cigarettesAvoided: null, moneySaved: null, relapses: 0 }
  }
  const rel = relapses.filter((r) => r.date >= s.quitDate! && r.date <= ref)
  const relDays = new Map<string, number>()
  for (const r of rel) relDays.set(r.date, (relDays.get(r.date) || 0) + Math.max(0, r.count || 0))
  let run = 0
  let longest = 0
  let free = 0
  let avoided = 0
  for (const d of daysBetween(s.quitDate, ref)) {
    if (relDays.has(d)) {
      run = 0
      const smoked = relDays.get(d)!
      avoided += Math.max(0, s.cigsPerDay - smoked)
    } else {
      run++
      free++
      longest = Math.max(longest, run)
      avoided += s.cigsPerDay
    }
  }
  const hasBaseline = s.cigsPerDay > 0
  const pricePerCig = s.cigsPerPack > 0 && s.packPrice > 0 ? s.packPrice / s.cigsPerPack : null
  return {
    started: true,
    currentStreak: run,
    longestStreak: longest,
    smokeFreeDays: free,
    cigarettesAvoided: hasBaseline ? avoided : null,
    moneySaved: hasBaseline && pricePerCig !== null ? round2(avoided * pricePerCig) : null,
    relapses: rel.length,
  }
}

export const LIBERTE_MILESTONES = [1, 3, 7, 14, 21, 30, 60, 90, 180, 270, 365]

// ---------------- Propreté ----------------
export interface CleanStats {
  currentStreak: number
  bestStreak: number
  totalClean: number
  totalNonClean: number
  checkedDays: number
}

/** Série actuelle = jours « clean » consécutifs jusqu'à aujourd'hui (ou hier si aujourd'hui non renseigné). */
export function cleanStats(records: CleanRecord[], ref = todayISO()): CleanStats {
  const map = new Map(records.filter((r) => r.date <= ref).map((r) => [r.date, r.status]))
  let cur = ref
  if (!map.has(cur)) cur = addDays(cur, -1)
  let current = 0
  while (map.get(cur) === 'clean') {
    current++
    cur = addDays(cur, -1)
  }
  const dates = [...map.keys()].sort()
  let best = 0
  let run = 0
  let prev: string | null = null
  let totalClean = 0
  let totalNonClean = 0
  for (const d of dates) {
    const s = map.get(d)
    if (s === 'clean') {
      totalClean++
      run = prev && diffDays(prev, d) === 1 && map.get(prev) === 'clean' ? run + 1 : 1
      best = Math.max(best, run)
    } else {
      totalNonClean++
      run = 0
    }
    prev = d
  }
  return { currentStreak: current, bestStreak: best, totalClean, totalNonClean, checkedDays: dates.length }
}

export const CLEAN_MILESTONES = [1, 3, 7, 14, 30, 60, 90, 180, 365]
