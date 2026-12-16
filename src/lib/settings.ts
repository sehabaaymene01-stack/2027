import { getKV, setKV } from '../db/db'
import type { PinRecord } from './crypto'

export interface Profile {
  name: string
  startDate: string
  priorities: string[]
  wakeTime: string
  sleepTime: string
  onboarded: boolean
}

export interface ReminderSettings {
  enabled: boolean
  planning?: string
  journal?: string
  weeklyReview: boolean
  monthlyReview: boolean
  deadlines: boolean
  prayers: Record<string, string> // fajr -> "05:30" configuré manuellement
}

export interface SecuritySettings {
  pin?: PinRecord
  lockApp: boolean
  lockedModules: string[] // 'proprete' | 'journal' | 'relations' | 'liberte'
  autoLockMinutes: number
}

export interface DashboardSettings {
  showScore: boolean
  showStats: boolean
  showMotivation: boolean
  showNextAction: boolean
}

export const DEFAULT_PROFILE: Profile = { name: '', startDate: '2027-01-01', priorities: [], wakeTime: '06:00', sleepTime: '22:30', onboarded: false }
export const DEFAULT_REMINDERS: ReminderSettings = { enabled: false, planning: '07:00', journal: '21:30', weeklyReview: true, monthlyReview: true, deadlines: true, prayers: {} }
export const DEFAULT_SECURITY: SecuritySettings = { lockApp: false, lockedModules: ['proprete'], autoLockMinutes: 5 }
export const DEFAULT_DASHBOARD: DashboardSettings = { showScore: true, showStats: true, showMotivation: true, showNextAction: true }

export const getProfile = () => getKV<Profile>('profile', DEFAULT_PROFILE)
export const saveProfile = (p: Profile) => setKV('profile', p)

export const QUOTES = [
  'Chaque action compte. Ne négocie pas avec tes objectifs.',
  'Ne cherche pas à changer ta vie en un jour. Change tes actions chaque jour, et ta vie changera.',
  'Dream big. Work hard.',
  'La discipline, c’est choisir ce que tu veux le plus plutôt que ce que tu veux maintenant.',
  'Deviens l’homme que tu t’es promis d’être.',
  'Petits pas, chaque jour. C’est ainsi que les grandes choses se construisent.',
  'Ta future version te remerciera pour ce que tu fais aujourd’hui.',
  'La régularité bat l’intensité.',
  'Tombe sept fois, relève-toi huit.',
  'Ce que tu répètes, tu le deviens.',
  'Ne compte pas les jours, fais que les jours comptent.',
  'Le meilleur moment pour commencer, c’est maintenant.',
]

export function greeting(name: string, hour = new Date().getHours()) {
  const g = hour < 5 ? 'Bonne nuit' : hour < 18 ? 'Bonjour' : 'Bonsoir'
  return name ? `${g}, ${name}.` : `${g}.`
}
