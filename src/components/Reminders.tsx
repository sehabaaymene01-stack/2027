import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Bell, X } from 'lucide-react'
import { db, getKV, setKV } from '../db/db'
import { useKV, useToday } from '../app/hooks'
import { DEFAULT_REMINDERS, type ReminderSettings } from '../lib/settings'
import { navigate } from '../app/router'
import { diffDays, endOfMonth, weekday } from '../lib/dates'
import { habitsForDay } from '../lib/habits'

export interface DueReminder {
  id: string
  time: string // HH:MM
  text: string
  link: string
}

const PRAYER_LABELS: Record<string, string> = { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' }

/** Construit la liste des rappels du jour à partir des réglages et des données. */
export function useTodayReminders(): DueReminder[] {
  const t = useToday()
  const settings = useKV<ReminderSettings>('reminders', DEFAULT_REMINDERS)
  const data = useLiveQuery(async () => {
    const [habits, recs, journal, admin, tasks, events] = await Promise.all([
      db.habits.toArray(),
      db.habitRecords.where('date').equals(t).toArray(),
      db.journal.where('date').equals(t).count(),
      db.admin.toArray(),
      db.tasks.where('date').equals(t).toArray(),
      db.events.where('date').equals(t).toArray(),
    ])
    return { habits, recs, journal, admin, tasks, events }
  }, [t])
  return useMemo(() => {
    if (!settings?.enabled || !data) return []
    const out: DueReminder[] = []
    if (settings.planning) out.push({ id: 'planning', time: settings.planning, text: 'Planifie ta journée : choisis tes trois priorités.', link: '/planner' })
    if (settings.journal && data.journal === 0) out.push({ id: 'journal', time: settings.journal, text: 'Prends 5 minutes pour écrire dans ton journal.', link: '/journal' })
    for (const [p, time] of Object.entries(settings.prayers || {})) if (time) out.push({ id: 'prayer-' + p, time, text: `Rappel de prière : ${PRAYER_LABELS[p] || p}`, link: '/spirit' })
    const done = new Set(data.recs.map((r) => r.habitId))
    for (const h of habitsForDay(data.habits, t)) if (h.reminderTime && !done.has(h.id)) out.push({ id: 'habit-' + h.id, time: h.reminderTime, text: `Habitude : ${h.name}`, link: '/habits' })
    for (const task of data.tasks) if (task.reminder && task.time && !task.done) out.push({ id: 'task-' + task.id, time: task.time, text: `Tâche : ${task.title}`, link: '/planner' })
    if (settings.weeklyReview && weekday(t) === 0) out.push({ id: 'weekly', time: '18:00', text: 'C’est dimanche : fais ton bilan hebdomadaire.', link: '/reviews' })
    if (settings.monthlyReview && endOfMonth(t.slice(0, 7)) === t) out.push({ id: 'monthly', time: '18:00', text: 'Dernier jour du mois : fais ton bilan mensuel.', link: '/reviews' })
    if (settings.deadlines) {
      for (const a of data.admin) {
        if (a.status === 'termine') continue
        for (const [label, d] of [['Échéance', a.deadline], ['Rendez-vous', a.appointmentDate]] as const) {
          if (!d) continue
          const n = diffDays(t, d)
          if (n >= 0 && n <= 3) out.push({ id: `admin-${a.id}-${label}`, time: '08:00', text: `${label} ${n === 0 ? 'aujourd’hui' : `dans ${n} j`} : ${a.title}`, link: '/documents' })
        }
      }
      for (const e of data.events) out.push({ id: 'event-' + e.id, time: '08:00', text: `Aujourd’hui : ${e.title}`, link: '/calendar' })
    }
    return out.sort((a, b) => a.time.localeCompare(b.time))
  }, [settings, data, t])
}

const nowHM = () => {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/**
 * Bandeau de rappels dans l'application + notification système pendant que l'app est ouverte (si autorisée).
 * Limite iOS : une PWA ne peut pas programmer de notification locale en arrière-plan sans serveur push.
 */
export function ReminderBanner() {
  const t = useToday()
  const all = useTodayReminders()
  const [hm, setHm] = useState(nowHM())
  const dismissed = useKV<{ date: string; ids: string[] }>('remindersDismissed', { date: '', ids: [] })
  useEffect(() => {
    const id = setInterval(() => setHm(nowHM()), 30_000)
    return () => clearInterval(id)
  }, [])
  const ids = dismissed?.date === t ? dismissed.ids : []
  const due = all.filter((r) => r.time <= hm && !ids.includes(r.id))

  // Notifications système (au moment exact) tant que l'app est ouverte
  useEffect(() => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
    const timers = all
      .filter((r) => r.time > nowHM())
      .map((r) => {
        const [h, m] = r.time.split(':').map(Number)
        const at = new Date()
        at.setHours(h, m, 0, 0)
        return setTimeout(async () => {
          try {
            const reg = await navigator.serviceWorker?.getRegistration()
            if (reg) await reg.showNotification('2027 — Nouvelle Ère', { body: r.text, icon: new URL('icons/icon-192.png', document.baseURI).href, tag: r.id })
            else new Notification('2027 — Nouvelle Ère', { body: r.text })
          } catch {
            /* notifications non disponibles */
          }
        }, at.getTime() - Date.now())
      })
    return () => timers.forEach(clearTimeout)
  }, [all])

  const dismiss = async (id: string) => {
    const cur = await getKV<{ date: string; ids: string[] }>('remindersDismissed', { date: '', ids: [] })
    await setKV('remindersDismissed', { date: t, ids: [...(cur.date === t ? cur.ids : []), id] })
  }
  if (!due.length) return null
  const r = due[0]
  return (
    <div className="no-print fixed inset-x-0 top-0 z-40 flex justify-center px-3 pt-safe">
      <div className="card mt-1 flex w-full max-w-md items-center gap-3 p-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
          <Bell size={18} />
        </span>
        <button
          className="flex-1 text-left text-[14px]"
          onClick={() => {
            void dismiss(r.id)
            navigate(r.link)
          }}
        >
          {r.text}
          {due.length > 1 && <span className="ml-1 text-muted">(+{due.length - 1})</span>}
        </button>
        <button onClick={() => dismiss(r.id)} aria-label="Ignorer" className="grid h-8 w-8 place-items-center rounded-full text-muted">
          <X size={16} />
        </button>
      </div>
    </div>
  )
}
