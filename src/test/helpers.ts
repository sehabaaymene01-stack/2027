import { db } from '../db/db'
import type { Habit, HabitRecord, DayStatus } from '../db/types'

export async function resetDb() {
  db.close()
  await db.delete()
  await db.open()
}

export function habit(p: Partial<Habit> = {}): Habit {
  return { id: 'h1', name: 'Test', category: 'sante', frequency: 'daily', weekdays: [0,1,2,3,4,5,6], timesPerWeek: 3, startDate: '2027-01-01', target: '', archived: false, order: 0, createdAt: 0, updatedAt: 0, ...p }
}

export function recs(habitId: string, entries: Record<string, DayStatus>): HabitRecord[] {
  return Object.entries(entries).map(([date, status], i) => ({ id: habitId + i, habitId, date, status, updatedAt: 0 }))
}
