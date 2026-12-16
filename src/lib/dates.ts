// Utilitaires de dates (jours locaux au format YYYY-MM-DD)

export const YEAR = 2027
const DAY = 86400000

const pad = (n: number) => String(n).padStart(2, '0')

export function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function parseISO(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

let _nowOverride: Date | null = null
/** Pour les tests : fige la date courante. */
export function _setNow(d: Date | null) {
  _nowOverride = d
}
export function nowDate(): Date {
  return _nowOverride ? new Date(_nowOverride) : new Date()
}
export function today(): string {
  return toISO(nowDate())
}

export function addDays(iso: string, n: number): string {
  const d = parseISO(iso)
  d.setDate(d.getDate() + n)
  return toISO(d)
}

export function diffDays(a: string, b: string): number {
  // b - a en jours
  return Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / DAY)
}

export function daysBetween(from: string, to: string): string[] {
  const out: string[] = []
  if (from > to) return out
  let cur = from
  while (cur <= to) {
    out.push(cur)
    cur = addDays(cur, 1)
  }
  return out
}

export function weekday(iso: string): number {
  return parseISO(iso).getDay()
}

/** Lundi de la semaine contenant iso. */
export function startOfWeek(iso: string): string {
  const wd = (weekday(iso) + 6) % 7
  return addDays(iso, -wd)
}
export function endOfWeek(iso: string): string {
  return addDays(startOfWeek(iso), 6)
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7)
}
export function startOfMonth(month: string): string {
  return `${month}-01`
}
export function endOfMonth(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return toISO(new Date(y, m, 0))
}
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

/** Semaine ISO "YYYY-Www". */
export function isoWeek(iso: string): string {
  const d = parseISO(iso)
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const dayNum = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1))
  const week = Math.ceil(((t.getTime() - yearStart.getTime()) / DAY + 1) / 7)
  return `${t.getUTCFullYear()}-W${pad(week)}`
}

export function quarterKey(iso: string): string {
  const m = Number(iso.slice(5, 7))
  return `${iso.slice(0, 4)}-Q${Math.ceil(m / 3)}`
}

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
export const DAYS_SHORT = ['D', 'L', 'M', 'M', 'J', 'V', 'S']

export function fmtLong(iso: string): string {
  const d = parseISO(iso)
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}
export function fmtShort(iso: string): string {
  const d = parseISO(iso)
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`
}
export function fmtDate(iso?: string): string {
  if (!iso) return '—'
  const d = parseISO(iso)
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`
}
export function fmtMonth(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return `${MONTHS[m - 1]} ${y}`
}
export function monthName(m: number): string {
  return MONTHS[m]
}
export function dayName(iso: string): string {
  return DAYS[weekday(iso)]
}
export function fmtRelative(iso: string): string {
  const d = diffDays(today(), iso)
  if (d === 0) return "Aujourd'hui"
  if (d === 1) return 'Demain'
  if (d === -1) return 'Hier'
  if (d > 1 && d < 7) return `Dans ${d} jours`
  if (d < -1 && d > -7) return `Il y a ${-d} jours`
  return fmtDate(iso)
}

/** Informations sur l'année 2027 par rapport à aujourd'hui. */
export function yearInfo(ref: string = today()) {
  const start = `${YEAR}-01-01`
  const end = `${YEAR}-12-31`
  const total = diffDays(start, end) + 1
  if (ref < start) {
    return { phase: 'before' as const, daysUntilStart: diffDays(ref, start), daysElapsed: 0, daysRemaining: total, total, progress: 0 }
  }
  if (ref > end) {
    return { phase: 'after' as const, daysUntilStart: 0, daysElapsed: total, daysRemaining: 0, total, progress: 1 }
  }
  const elapsed = diffDays(start, ref) + 1
  return { phase: 'during' as const, daysUntilStart: 0, daysElapsed: elapsed, daysRemaining: total - elapsed, total, progress: elapsed / total }
}

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0

/** Prochaine occurrence annuelle d'une date (anniversaire…) à partir de ref, ref incluse. 29 février → 1er mars les années non bissextiles. */
export function nextOccurrence(date: string, ref: string): string {
  const md = date.slice(5)
  const at = (y: number) => (md === '02-29' && !isLeap(y) ? `${y}-03-01` : `${y}-${md}`)
  const y = Number(ref.slice(0, 4))
  const cand = at(y)
  return cand >= ref ? cand : at(y + 1)
}
