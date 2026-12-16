import { describe, it, expect, beforeEach } from 'vitest'
import Dexie from 'dexie'
import { db, NEDatabase, SCHEMA_V1, uid } from '../db/db'
import { seedIfNeeded, SEED_CHALLENGES, SEED_GOALS } from '../db/seed'
import { addTask, toggleTask, postponeTask, setHabitStatus, deleteGoal, startChallenge, setChallengeDay, syncAutoGoals, deleteHabit } from '../db/actions'
import { createBackup, validateBackup, restoreBackup } from '../lib/backup'
import { encryptJSON, decryptJSON, hashPin, verifyPin } from '../lib/crypto'
import { _setNow } from '../lib/dates'
import { resetDb, habit } from './helpers'

beforeEach(async () => {
  _setNow(new Date(2027, 0, 10))
  await resetDb()
})

describe('données de départ', () => {
  it('précharge ambitions et défis une seule fois', async () => {
    await seedIfNeeded()
    await seedIfNeeded()
    expect(await db.challenges.count()).toBe(SEED_CHALLENGES.length)
    expect(SEED_CHALLENGES.length).toBe(54)
    const amb = await db.goals.where('level').equals('ambition').count()
    expect(amb).toBe(SEED_GOALS.length)
    expect(await db.challenges.where('status').equals('active').count()).toBe(0)
    const mil = await db.goals.filter((g) => g.seedKey === 'militaire').first()
    expect(mil?.critical).toBe(true)
    expect(await db.hizb.count()).toBe(60)
  })
})

describe('tâches', () => {
  it('création, validation, report', async () => {
    await expect(addTask({ title: '   ' })).rejects.toThrow()
    const t = await addTask({ title: 'Appeler le fournisseur', date: '2027-01-10', priority: 'haute' })
    await toggleTask(t.id)
    expect((await db.tasks.get(t.id))?.done).toBe(true)
    await toggleTask(t.id)
    expect((await db.tasks.get(t.id))?.done).toBe(false)
    await postponeTask(t.id)
    const p = await db.tasks.get(t.id)
    expect(p?.date).toBe('2027-01-11')
    expect(p?.postponeCount).toBe(1)
    expect(await db.tasks.count()).toBe(1)
  })
  it('récurrence : crée l’occurrence suivante sans doublon', async () => {
    const t = await addTask({ title: 'Revue', date: '2027-01-10', recurrence: 'weekly' })
    await toggleTask(t.id)
    await toggleTask(t.id)
    await toggleTask(t.id)
    const next = await db.tasks.where('date').equals('2027-01-17').toArray()
    expect(next.length).toBe(1)
    expect(next[0].done).toBe(false)
  })
})

describe('habitudes', () => {
  it('un seul enregistrement par jour, effaçable', async () => {
    await db.habits.add(habit())
    await setHabitStatus('h1', '2027-01-10', 'done')
    await setHabitStatus('h1', '2027-01-10', 'missed')
    expect(await db.habitRecords.count()).toBe(1)
    expect((await db.habitRecords.toArray())[0].status).toBe('missed')
    await setHabitStatus('h1', '2027-01-10', null)
    expect(await db.habitRecords.count()).toBe(0)
  })
  it('supprimer une habitude conserve les objectifs liés', async () => {
    await db.habits.add(habit())
    await db.goals.add({ id: 'g', title: 'x', description: '', category: 'sante', priority: 'haute', type: 'habit', level: 'ambition', status: 'active', notes: '', linkedHabitId: 'h1', createdAt: 0, updatedAt: 0 })
    await deleteHabit('h1')
    const g = await db.goals.get('g')
    expect(g).toBeTruthy()
    expect(g?.linkedHabitId).toBeUndefined()
  })
})

describe('objectifs', () => {
  it('supprimer un objectif supprime ses sous-objectifs mais garde les tâches', async () => {
    const base = { description: '', category: 'business' as const, priority: 'haute' as const, type: 'milestone' as const, status: 'active' as const, notes: '', createdAt: 0, updatedAt: 0 }
    await db.goals.bulkAdd([
      { ...base, id: 'a', title: 'A', level: 'ambition' },
      { ...base, id: 'b', title: 'B', level: 'year', parentId: 'a' },
      { ...base, id: 'c', title: 'C', level: 'quarter', parentId: 'b' },
      { ...base, id: 'z', title: 'Z', level: 'ambition' },
    ])
    const t = await addTask({ title: 'Action', goalId: 'c' })
    await deleteGoal('a')
    expect(await db.goals.count()).toBe(1)
    const tt = await db.tasks.get(t.id)
    expect(tt).toBeTruthy()
    expect(tt?.goalId).toBeUndefined()
  })
  it('synchronise les objectifs automatiques', async () => {
    await seedIfNeeded()
    await db.hizb.update('hizb-1', { quarters: 4 })
    await db.hizb.update('hizb-2', { quarters: 2 })
    await syncAutoGoals()
    const g = await db.goals.filter((x) => x.seedKey === 'hizb20').first()
    expect(g?.current).toBe(1.5)
    expect(await db.goalLogs.where('goalId').equals(g!.id).count()).toBe(1)
  })
})

describe('défis', () => {
  it('démarrage, suivi et complétion automatique', async () => {
    const id = uid()
    await db.challenges.add({ id, title: 'Test', group: 'A', category: 'discipline', description: '', kind: 'daily', durationDays: 2, requiredDays: 2, countTarget: 0, unit: 'jours', target: '', status: 'library', notes: '', custom: true, attempts: 1, createdAt: 0, updatedAt: 0 })
    await startChallenge((await db.challenges.get(id))!, '2027-01-09')
    let c = (await db.challenges.get(id))!
    expect(c.status).toBe('active')
    await setChallengeDay(c, '2027-01-09', 'done')
    c = (await db.challenges.get(id))!
    await setChallengeDay(c, '2027-01-10', 'done')
    c = (await db.challenges.get(id))!
    expect(c.status).toBe('completed')
    // Relancer crée une nouvelle tentative sans effacer l'historique
    await startChallenge(c, '2027-01-10')
    c = (await db.challenges.get(id))!
    expect(c.attempts).toBe(2)
    expect(c.status).toBe('active')
    expect(await db.challengeRecords.count()).toBe(2)
  })
  it('un défi à date future est planifié, pas actif', async () => {
    const id = uid()
    await db.challenges.add({ id, title: 'Futur', group: 'A', category: 'discipline', description: '', kind: 'daily', durationDays: 30, requiredDays: 30, countTarget: 0, unit: 'jours', target: '', status: 'library', notes: '', custom: true, attempts: 1, createdAt: 0, updatedAt: 0 })
    await startChallenge((await db.challenges.get(id))!, '2027-03-01')
    expect((await db.challenges.get(id))?.status).toBe('scheduled')
  })
})

describe('sauvegarde', () => {
  it('export, validation, restauration (avec photo)', async () => {
    await seedIfNeeded()
    await addTask({ title: 'Garder' })
    await db.journal.add({ id: 'j1', date: '2027-01-10', type: 'libre', title: 'Photo', content: 'x', gratitude: [], prompts: {}, photos: [new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' })], tags: [], private: false, createdAt: 0, updatedAt: 0 })
    const b = await createBackup()
    const json = JSON.parse(JSON.stringify(b))
    await db.tasks.clear()
    await db.journal.clear()
    const v = await validateBackup(json)
    expect(v.ok).toBe(true)
    expect(v.alreadyImported).toBe(false)
    await restoreBackup(v.backup!)
    expect(await db.tasks.count()).toBe(1)
    const j = await db.journal.get('j1')
    expect(j?.photos[0]).toBeInstanceOf(Blob)
    expect(new Uint8Array(await j!.photos[0].arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]))
    // Protection contre les imports en double
    const v2 = await validateBackup(json)
    expect(v2.alreadyImported).toBe(true)
  })
  it('rejette un fichier altéré ou étranger', async () => {
    const b = JSON.parse(JSON.stringify(await createBackup()))
    b.tables.tasks.push({ id: 'hack', title: 'x' })
    expect((await validateBackup(b)).ok).toBe(false)
    expect((await validateBackup({ foo: 1 })).ok).toBe(false)
    expect((await validateBackup(null)).ok).toBe(false)
  })
  it('chiffrement AES-GCM et PIN', async () => {
    const enc = await encryptJSON({ a: 1 }, 'secret')
    expect(await decryptJSON(enc, 'secret')).toEqual({ a: 1 })
    await expect(decryptJSON(enc, 'faux')).rejects.toThrow()
    const pin = await hashPin('1234')
    expect(await verifyPin('1234', pin)).toBe(true)
    expect(await verifyPin('0000', pin)).toBe(false)
  })
})

describe('migrations', () => {
  it('v1 → v2 normalise les tâches existantes sans perte', async () => {
    db.close()
    await Dexie.delete('migration-test')
    const v1 = new Dexie('migration-test')
    v1.version(1).stores(SCHEMA_V1)
    await v1.open()
    await v1.table('tasks').add({ id: 'old', title: 'Ancienne tâche', date: '2027-01-01', done: false, priority: 'haute', createdAt: 0, updatedAt: 0 })
    await v1.table('goals').add({ id: 'g', title: 'But', level: 'ambition', status: 'active', category: 'business' })
    v1.close()
    const v2 = new NEDatabase('migration-test')
    await v2.open()
    expect(v2.verno).toBe(2)
    const t = await v2.tasks.get('old')
    expect(t?.title).toBe('Ancienne tâche')
    expect(t?.postponeCount).toBe(0)
    expect(t?.subtasks).toEqual([])
    expect(t?.recurrence).toBe('none')
    expect(await v2.goals.count()).toBe(1)
    await v2.tasks.add({ ...t!, id: 'n', businessId: 'b1' })
    expect(await v2.tasks.where('businessId').equals('b1').count()).toBe(1)
    v2.close()
    await db.open()
  })
})
