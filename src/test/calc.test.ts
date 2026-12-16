import { describe, it, expect } from 'vitest'
import { habit, recs } from './helpers'
import { currentStreak, bestStreak, completionRate } from '../lib/habits'
import { bizSummary, personalSummary, liberteStats, cleanStats, savingsProgress } from '../lib/money'
import { goalProgress, computeAllProgress } from '../lib/goals'
import { challengeProgress } from '../lib/challenges'
import { computeScores, tasksRate } from '../lib/analytics'
import { yearInfo, isoWeek, addDays, startOfWeek } from '../lib/dates'
import { longestRun } from '../lib/achievements'
import type { Goal, Challenge, BusinessTransaction, Task } from '../db/types'

describe('dates', () => {
  it('compte les jours restants en 2027', () => {
    expect(yearInfo('2026-12-16').phase).toBe('before')
    expect(yearInfo('2026-12-16').daysUntilStart).toBe(16)
    expect(yearInfo('2027-01-01').daysRemaining).toBe(364)
    expect(yearInfo('2027-12-31').daysRemaining).toBe(0)
    expect(yearInfo('2028-01-01').phase).toBe('after')
  })
  it('semaine ISO et début de semaine (lundi)', () => {
    expect(isoWeek('2027-01-04')).toBe('2027-W01')
    expect(isoWeek('2027-01-01')).toBe('2026-W53')
    expect(startOfWeek('2027-01-07')).toBe('2027-01-04')
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01')
  })
})

describe('habitudes — séries', () => {
  const h = habit()
  it('série actuelle, aujourd’hui non renseigné => compte depuis hier', () => {
    const r = recs('h1', { '2027-01-01': 'done', '2027-01-02': 'done', '2027-01-03': 'done' })
    expect(currentStreak(h, r, '2027-01-04')).toBe(3)
  })
  it('un jour manqué casse la série', () => {
    const r = recs('h1', { '2027-01-01': 'done', '2027-01-02': 'missed', '2027-01-03': 'done', '2027-01-04': 'done' })
    expect(currentStreak(h, r, '2027-01-04')).toBe(2)
    expect(bestStreak(h, r, '2027-01-04')).toBe(2)
  })
  it('« non applicable » ne casse pas et ne compte pas', () => {
    const r = recs('h1', { '2027-01-01': 'done', '2027-01-02': 'na', '2027-01-03': 'done' })
    expect(currentStreak(h, r, '2027-01-03')).toBe(2)
    expect(completionRate(h, r, '2027-01-01', '2027-01-03', '2027-01-03')).toBe(1)
  })
  it('jour non renseigné dans le passé = non accompli', () => {
    const r = recs('h1', { '2027-01-01': 'done', '2027-01-03': 'done' })
    expect(currentStreak(h, r, '2027-01-03')).toBe(1)
    expect(completionRate(h, r, '2027-01-01', '2027-01-03', '2027-01-03')).toBeCloseTo(2 / 3)
  })
  it('habitude personnalisée : jours non prévus ignorés', () => {
    // 2027-01-04 lundi, 2027-01-06 mercredi
    const hc = habit({ frequency: 'custom', weekdays: [1, 3] })
    const r = recs('h1', { '2027-01-04': 'done', '2027-01-06': 'done' })
    expect(currentStreak(hc, r, '2027-01-07')).toBe(2)
  })
  it('habitude hebdomadaire', () => {
    const hw = habit({ frequency: 'weekly', timesPerWeek: 2 })
    const r = recs('h1', { '2027-01-04': 'done', '2027-01-05': 'done', '2027-01-11': 'done', '2027-01-13': 'done' })
    expect(currentStreak(hw, r, '2027-01-14')).toBe(2)
  })
  it('pas de taux sans donnée évaluable', () => {
    expect(completionRate(h, [], '2027-01-01', '2027-01-01', '2027-01-01')).toBeNull()
  })
})

describe('finances & business', () => {
  const tx = (type: BusinessTransaction['type'], amount: number, quantity = 0, category = 'autre'): BusinessTransaction => ({ id: Math.random() + '', businessId: 'b', date: '2027-01-02', type, amount, quantity, category, note: '', createdAt: 0 })
  it('distingue chiffre d’affaires et bénéfice net', () => {
    const s = bizSummary([tx('sale', 10000, 2), tx('sale', 5000, 1), tx('refund', 2000), tx('expense', 4000, 0, 'achat_produits'), tx('expense', 1000, 0, 'marketing')])
    expect(s.grossSales).toBe(15000)
    expect(s.revenue).toBe(13000)
    expect(s.expenses).toBe(5000)
    expect(s.netProfit).toBe(8000)
    expect(s.margin).toBeCloseTo(8000 / 13000)
    expect(s.orders).toBe(2)
    expect(s.items).toBe(3)
    expect(s.avgOrder).toBe(7500)
    expect(s.expenseByCategory.marketing).toBe(1000)
  })
  it('aucune vente : marge et panier moyen indéfinis', () => {
    const s = bizSummary([tx('expense', 100)])
    expect(s.margin).toBeNull()
    expect(s.avgOrder).toBeNull()
    expect(s.netProfit).toBe(-100)
  })
  it('finances personnelles et épargne', () => {
    const p = personalSummary([
      { id: '1', date: '2027-01-01', type: 'income', amount: 50000, category: 'salaire', note: '', createdAt: 0 },
      { id: '2', date: '2027-01-02', type: 'expense', amount: 12000, category: 'alimentation', note: '', createdAt: 0 },
      { id: '3', date: '2027-01-03', type: 'saving', amount: 8000, category: 'epargne', note: '', savingsGoalId: 'g', createdAt: 0 },
    ])
    expect(p.balance).toBe(30000)
    const sp = savingsProgress({ id: 'g', name: 'Moto', kind: 'moto', target: 16000, archived: false, createdAt: 0, updatedAt: 0 }, [
      { id: '3', date: '2027-01-03', type: 'saving', amount: 8000, category: 'epargne', note: '', savingsGoalId: 'g', createdAt: 0 },
    ])
    expect(sp.ratio).toBe(0.5)
    expect(sp.remaining).toBe(8000)
  })
})

describe('Liberté (tabac)', () => {
  const s = { quitDate: '2027-01-01', cigsPerDay: 10, packPrice: 400, cigsPerPack: 20, motivations: [] }
  it('calcule jours sans tabac, économies et cigarettes évitées', () => {
    const st = liberteStats(s, [], '2027-01-10')
    expect(st.currentStreak).toBe(10)
    expect(st.smokeFreeDays).toBe(10)
    expect(st.cigarettesAvoided).toBe(100)
    expect(st.moneySaved).toBe(2000)
  })
  it('une rechute remet la série à zéro sans effacer l’historique', () => {
    const st = liberteStats(s, [{ id: 'r', date: '2027-01-05', count: 3, trigger: 'stress', note: '', plan: '', createdAt: 0 }], '2027-01-10')
    expect(st.currentStreak).toBe(5)
    expect(st.longestStreak).toBe(5)
    expect(st.smokeFreeDays).toBe(9)
    expect(st.cigarettesAvoided).toBe(97)
  })
  it('sans consommation de référence : pas d’estimation', () => {
    const st = liberteStats({ ...s, cigsPerDay: 0 }, [], '2027-01-10')
    expect(st.moneySaved).toBeNull()
    expect(st.cigarettesAvoided).toBeNull()
  })
})

describe('Propreté', () => {
  it('séries clean et historique conservé', () => {
    const r = (date: string, status: 'clean' | 'nonclean') => ({ id: date, date, status, triggers: [], note: '', updatedAt: 0 })
    const st = cleanStats([r('2027-01-01', 'clean'), r('2027-01-02', 'clean'), r('2027-01-03', 'clean'), r('2027-01-04', 'nonclean'), r('2027-01-05', 'clean')], '2027-01-06')
    expect(st.currentStreak).toBe(1)
    expect(st.bestStreak).toBe(3)
    expect(st.totalClean).toBe(4)
  })
})

describe('objectifs', () => {
  const g = (p: Partial<Goal>): Goal => ({ id: 'g', title: 'x', description: '', category: 'business', priority: 'haute', type: 'numeric', level: 'ambition', status: 'active', notes: '', createdAt: 0, updatedAt: 0, ...p })
  it('numérique', () => expect(goalProgress(g({ target: 20, current: 5 }), { milestones: [] })).toBe(0.25))
  it('binaire', () => {
    expect(goalProgress(g({ type: 'binary' }), { milestones: [] })).toBe(0)
    expect(goalProgress(g({ type: 'binary', status: 'completed' }), { milestones: [] })).toBe(1)
  })
  it('jalons', () => {
    const ms = [
      { id: '1', goalId: 'g', title: 'a', done: true, order: 0 },
      { id: '2', goalId: 'g', title: 'b', done: false, order: 1 },
    ]
    expect(goalProgress(g({ type: 'milestone' }), { milestones: ms })).toBe(0.5)
  })
  it('sans mesure : null (pas de chiffre inventé)', () => expect(goalProgress(g({ type: 'milestone' }), { milestones: [] })).toBeNull())
  it('moyenne des sous-objectifs', () => {
    const parent = g({ id: 'p', type: 'milestone' })
    const c1 = g({ id: 'c1', parentId: 'p', target: 10, current: 10 })
    const c2 = g({ id: 'c2', parentId: 'p', target: 10, current: 0 })
    expect(computeAllProgress([parent, c1, c2], [], []).get('p')).toBe(0.5)
  })
})

describe('défis', () => {
  const ch = (p: Partial<Challenge>): Challenge => ({ id: 'c', title: 't', group: 'A', category: 'discipline', description: '', kind: 'daily', durationDays: 3, requiredDays: 3, countTarget: 0, unit: 'jours', target: '', status: 'active', startDate: '2027-01-01', notes: '', custom: false, attempts: 1, createdAt: 0, updatedAt: 0, ...p })
  const r = (date: string, status: 'done' | 'missed' | 'na', attempt = 1, value?: number) => ({ id: date + attempt, challengeId: 'c', date, status, attempt, value, updatedAt: 0 })
  it('quotidien : progression et complétion', () => {
    const p = challengeProgress(ch({}), [r('2027-01-01', 'done'), r('2027-01-02', 'done'), r('2027-01-03', 'done')], '2027-01-03')
    expect(p.progress).toBe(1)
    expect(p.streak).toBe(3)
    expect(p.shouldComplete).toBe(true)
  })
  it('ne mélange pas les tentatives', () => {
    const p = challengeProgress(ch({ attempts: 2 }), [r('2027-01-01', 'done', 1), r('2027-01-02', 'done', 2)], '2027-01-02')
    expect(p.doneDays).toBe(1)
  })
  it('compteur (ex. 40 jours de jeûne)', () => {
    const p = challengeProgress(ch({ kind: 'count', countTarget: 40 }), [r('2027-01-01', 'done'), r('2027-01-05', 'done')], '2027-01-05')
    expect(p.doneDays).toBe(2)
    expect(p.progress).toBe(0.05)
  })
})

describe('analytique', () => {
  it('aucune donnée => aucun score inventé', () => {
    const s = computeScores({ goals: [], milestones: [], habits: [], habitRecords: [], tasks: [], challenges: [], challengeRecords: [], journal: [], prayers: [], events: [] }, '2027-02-01')
    expect(s.overall).toBeNull()
    expect(s.byKey.business.score).toBeNull()
  })
  it('score de domaine = 70 % objectifs + 30 % habitudes', () => {
    const goal: Goal = { id: 'g', title: 'x', description: '', category: 'sante', priority: 'haute', type: 'numeric', level: 'ambition', status: 'active', target: 10, current: 5, notes: '', createdAt: 0, updatedAt: 0 }
    const h = habit({ category: 'sante', startDate: '2027-01-30' })
    const s = computeScores({ goals: [goal], milestones: [], habits: [h], habitRecords: recs('h1', { '2027-01-30': 'done', '2027-01-31': 'done' }), tasks: [], challenges: [], challengeRecords: [], journal: [], prayers: [], events: [] }, '2027-02-01')
    expect(s.byKey.sante.score).toBeCloseTo(0.5 * 0.7 + 1 * 0.3)
  })
  it('taux de tâches', () => {
    const t = (date: string, done: boolean): Task => ({ id: date + done, title: 'x', notes: '', date, priority: 'moyenne', done, postponeCount: 0, recurrence: 'none', subtasks: [], createdAt: 0, updatedAt: 0 })
    expect(tasksRate([t('2027-01-01', true), t('2027-01-02', false), t('2027-01-03', false)], '2027-01-01', '2027-01-03', '2027-01-03')).toBe(0.5)
  })
  it('plus longue suite de jours', () => {
    expect(longestRun(['2027-01-01', '2027-01-02', '2027-01-04', '2027-01-05', '2027-01-06'])).toBe(3)
  })
})
