import { describe, it, expect, beforeEach } from 'vitest'
import { db, uid, setKV } from '../db/db'
import { nextOccurrence, _setNow } from '../lib/dates'
import { sessionStreak } from '../lib/habits'
import { computePeriodStats, loadPeriodExtra } from '../lib/periodStats'
import { captureMetrics } from '../lib/snapshot'
import type { DataSet } from '../lib/analytics'
import { habit, recs, resetDb } from './helpers'

const emptyDs = (p: Partial<DataSet> = {}): DataSet => ({ goals: [], milestones: [], habits: [], habitRecords: [], tasks: [], challenges: [], challengeRecords: [], journal: [], prayers: [], events: [], ...p })

describe('dates importantes', () => {
  it('renvoie la prochaine occurrence annuelle', () => {
    expect(nextOccurrence('1998-05-12', '2027-03-01')).toBe('2027-05-12')
    expect(nextOccurrence('1998-01-12', '2027-03-01')).toBe('2028-01-12')
    expect(nextOccurrence('1998-03-01', '2027-03-01')).toBe('2027-03-01')
  })
  it('gère le 29 février', () => {
    expect(nextOccurrence('2000-02-29', '2027-01-10')).toBe('2027-03-01')
    expect(nextOccurrence('2000-02-29', '2027-12-10')).toBe('2028-02-29')
  })
})

describe('série d’apprentissage', () => {
  it('compte les jours consécutifs, en partant d’hier si aujourd’hui manque', () => {
    expect(sessionStreak(new Set(['2027-01-08', '2027-01-09']), '2027-01-10')).toBe(2)
    expect(sessionStreak(new Set(['2027-01-08', '2027-01-09', '2027-01-10']), '2027-01-10')).toBe(3)
    expect(sessionStreak(new Set(['2027-01-07']), '2027-01-10')).toBe(0)
  })
})

describe('statistiques de période', () => {
  const extra = { moods: [], workouts: [], learning: [], bizTx: [], personalTx: [], smoking: [], clean: [], smokingStarted: false }
  it('renvoie null pour les mesures sans donnée (pas de chiffres inventés)', () => {
    const s = computePeriodStats(emptyDs(), extra, '2027-01-01', '2027-01-07', '2027-01-10')
    expect(s.habitsRate).toBeNull()
    expect(s.tasksRate).toBeNull()
    expect(s.bizRevenue).toBeNull()
    expect(s.expenses).toBeNull()
    expect(s.smokeRelapses).toBeNull()
    expect(s.moodAvg).toBeNull()
  })
  it('calcule les mesures réelles de la période uniquement', () => {
    const h = habit({ startDate: '2027-01-01' })
    const ds = emptyDs({
      habits: [h],
      habitRecords: recs('h1', { '2027-01-01': 'done', '2027-01-02': 'done', '2027-01-03': 'missed', '2027-01-04': 'na', '2027-01-09': 'done' }),
      tasks: [
        { id: 't1', title: 'a', date: '2027-01-02', done: true } as DataSet['tasks'][number],
        { id: 't2', title: 'b', date: '2027-01-03', done: false } as DataSet['tasks'][number],
      ],
    })
    const s = computePeriodStats(ds, {
      ...extra,
      moods: [{ date: '2027-01-02', mood: 4 }, { date: '2027-01-03', mood: 2 }, { date: '2027-02-01', mood: 1 }],
      workouts: [{ date: '2027-01-02', durationMin: 45 }, { date: '2027-01-05', durationMin: 30 }],
      bizTx: [
        { id: 'a', businessId: 'b', date: '2027-01-02', type: 'sale', amount: 10000, quantity: 1, category: '', note: '', createdAt: 0 },
        { id: 'b', businessId: 'b', date: '2027-01-03', type: 'refund', amount: 2000, quantity: 1, category: '', note: '', createdAt: 0 },
        { id: 'c', businessId: 'b', date: '2027-01-04', type: 'expense', amount: 3000, quantity: 0, category: 'marketing', note: '', createdAt: 0 },
        { id: 'd', businessId: 'b', date: '2027-01-20', type: 'sale', amount: 99999, quantity: 1, category: '', note: '', createdAt: 0 },
      ],
      smokingStarted: true,
      smoking: [{ date: '2027-01-03' }],
      clean: [{ date: '2027-01-02', status: 'clean' }, { date: '2027-01-03', status: 'nonclean' }],
    }, '2027-01-01', '2027-01-07', '2027-01-10')
    // 7 jours prévus, 1 « non applicable » → 2 accomplis sur 6 évaluables (le 9 est hors période)
    expect(s.habitsRate).toBeCloseTo(2 / 6, 5)
    expect(s.tasksRate).toBe(0.5)
    expect(s.tasksDone).toBe(1)
    expect(s.moodAvg).toBe(3)
    expect(s.workouts).toBe(2)
    expect(s.workoutMin).toBe(75)
    expect(s.bizRevenue).toBe(8000)
    expect(s.bizProfit).toBe(5000)
    expect(s.smokeRelapses).toBe(1)
    expect(s.cleanDays).toBe(1)
  })
})

describe('instantané « futur moi »', () => {
  beforeEach(async () => {
    _setNow(new Date(2027, 0, 10))
    await resetDb()
  })
  it('capture uniquement les mesures disponibles', async () => {
    const m0 = await captureMetrics('2027-01-10')
    expect(m0.weight).toBeUndefined()
    expect(m0.smokeFreeDays).toBeUndefined()
    expect(m0.savings).toBeUndefined()
    await db.metrics.add({ id: uid(), kind: 'weight', date: '2027-01-05', value: 82, updatedAt: 0 })
    await db.metrics.add({ id: uid(), kind: 'weight', date: '2027-01-09', value: 81.4, updatedAt: 0 })
    await db.metrics.add({ id: uid(), kind: 'weight', date: '2027-01-20', value: 70, updatedAt: 0 })
    await setKV('liberte', { quitDate: '2027-01-06', cigsPerDay: 10, packPrice: 0, cigsPerPack: 20, motivations: [] })
    const m = await captureMetrics('2027-01-10')
    expect(m.weight).toBe(81.4)
    expect(m.smokeFreeDays).toBe(5)
  })
  it('charge les données complémentaires des bilans', async () => {
    const x = await loadPeriodExtra()
    expect(x.smokingStarted).toBe(false)
    await setKV('liberte', { quitDate: '2027-01-06', cigsPerDay: 10, packPrice: 0, cigsPerPack: 20, motivations: [] })
    expect((await loadPeriodExtra()).smokingStarted).toBe(true)
  })
})
