import { lazy, Suspense, useEffect, useState, type ComponentType } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Home as HomeIcon, Target, Repeat, BarChart3, LayoutGrid } from 'lucide-react'
import { useRoute, navigate } from './app/router'
import { UIProvider, cx } from './components/ui'
import { LockProvider, LockGate } from './app/Lock'
import { useKV } from './app/hooks'
import { seedIfNeeded } from './db/seed'
import { activateScheduledChallenges, syncAutoGoals } from './db/actions'
import { evaluateAchievements, type AchievementDef } from './lib/achievements'
import { DEFAULT_PROFILE, type Profile } from './lib/settings'
import { AchievementCelebration } from './components/Celebration'
import { UpdatePrompt } from './components/UpdatePrompt'
import { ReminderBanner } from './components/Reminders'
import Home from './screens/Home'
import Onboarding from './screens/Onboarding'

const L = (f: () => Promise<{ default: ComponentType }>) => lazy(f)
const screens: Record<string, { C: ComponentType; lock?: string }> = {
  goals: { C: L(() => import('./screens/Goals')) },
  habits: { C: L(() => import('./screens/Habits')) },
  progress: { C: L(() => import('./screens/Progress')) },
  more: { C: L(() => import('./screens/More')) },
  planner: { C: L(() => import('./screens/Planner')) },
  calendar: { C: L(() => import('./screens/LifeCalendar')) },
  future: { C: L(() => import('./screens/FutureMe')) },
  journal: { C: L(() => import('./screens/Journal')), lock: 'journal' },
  business: { C: L(() => import('./screens/Business')) },
  health: { C: L(() => import('./screens/Health')) },
  liberte: { C: L(() => import('./screens/Liberte')), lock: 'liberte' },
  proprete: { C: L(() => import('./screens/Proprete')), lock: 'proprete' },
  finances: { C: L(() => import('./screens/Finances')) },
  spirit: { C: L(() => import('./screens/Spirit')) },
  challenges: { C: L(() => import('./screens/Challenges')) },
  experiences: { C: L(() => import('./screens/Experiences')) },
  documents: { C: L(() => import('./screens/Documents')) },
  library: { C: L(() => import('./screens/Library')) },
  relations: { C: L(() => import('./screens/Relations')), lock: 'relations' },
  reviews: { C: L(() => import('./screens/Reviews')) },
  achievements: { C: L(() => import('./screens/Achievements')) },
  'year-end': { C: L(() => import('./screens/YearEnd')) },
  settings: { C: L(() => import('./screens/Settings')) },
  day: { C: L(() => import('./screens/DayView')) },
}

const TABS = [
  { path: '/', label: 'Accueil', icon: HomeIcon, match: [''] },
  { path: '/goals', label: 'Objectifs', icon: Target, match: ['goals'] },
  { path: '/habits', label: 'Habitudes', icon: Repeat, match: ['habits'] },
  { path: '/progress', label: 'Progression', icon: BarChart3, match: ['progress', 'calendar', 'reviews', 'achievements', 'year-end', 'day'] },
  { path: '/more', label: 'Plus', icon: LayoutGrid, match: Object.keys(screens).filter((k) => !['goals', 'habits', 'progress', 'calendar', 'reviews', 'achievements', 'year-end', 'day'].includes(k)) },
]

function TabBar({ section }: { section: string }) {
  return (
    <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/85 backdrop-blur-xl pb-safe">
      <div className="mx-auto flex max-w-xl">
        {TABS.map((t) => {
          const active = t.match.includes(section)
          const I = t.icon
          return (
            <button key={t.path} onClick={() => navigate(t.path)} className={cx('flex flex-1 flex-col items-center gap-1 pt-2.5 pb-2 text-[10.5px] font-medium transition', active ? 'text-accent' : 'text-muted')}>
              <I size={23} strokeWidth={active ? 2.3 : 1.8} />
              {t.label}
            </button>
          )
        })}
      </div>
    </nav>
  )
}

function Splash() {
  return (
    <div className="grid min-h-[100dvh] place-items-center">
      <div className="text-center">
        <div className="text-5xl font-black tracking-tighter">
          2027<span className="text-accent">.</span>
        </div>
        <div className="eyebrow mt-2">Nouvelle ère</div>
      </div>
    </div>
  )
}

export default function App() {
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [celebrate, setCelebrate] = useState<AchievementDef[]>([])
  const profile = useKV<Profile>('profile', DEFAULT_PROFILE)
  const { parts, path } = useRoute()
  const section = parts[0] || ''

  useEffect(() => {
    ;(async () => {
      try {
        if (navigator.storage?.persist) await navigator.storage.persist().catch(() => false)
        await seedIfNeeded()
        await activateScheduledChallenges()
        await syncAutoGoals()
        setReady(true)
      } catch (e) {
        console.error(e)
        setError(e instanceof Error ? e.message : String(e))
      }
    })()
  }, [])

  // Synchronisation et succès à chaque changement d'écran (peu coûteux, données locales).
  useEffect(() => {
    if (!ready) return
    window.scrollTo(0, 0)
    ;(async () => {
      await syncAutoGoals()
      const fresh = await evaluateAchievements()
      if (fresh.length) setCelebrate(fresh)
    })().catch(console.error)
  }, [path, ready])

  if (error)
    return (
      <div className="grid min-h-[100dvh] place-items-center p-8 text-center">
        <div>
          <h1 className="text-xl font-bold">Impossible d’ouvrir la base de données</h1>
          <p className="mt-2 text-muted">{error}</p>
          <p className="mt-2 text-[13px] text-muted">Vérifie que la navigation privée est désactivée et que le stockage est autorisé pour ce site.</p>
        </div>
      </div>
    )
  if (!ready || !profile) return <Splash />
  if (!profile.onboarded) return <Onboarding />

  const entry = screens[section]
  const Screen = section === '' ? Home : entry?.C
  return (
    <LockGate>
      <ReminderBanner />
      <AnimatePresence mode="wait" initial={false}>
        <motion.main key={section + '/' + (parts[1] || '')} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          <Suspense fallback={<div className="h-[60dvh]" />}>
            {Screen ? (
              entry?.lock ? (
                <LockGate module={entry.lock}>
                  <Screen />
                </LockGate>
              ) : (
                <Screen />
              )
            ) : (
              <NotFound />
            )}
          </Suspense>
        </motion.main>
      </AnimatePresence>
      <TabBar section={section} />
      <AchievementCelebration items={celebrate} onDone={() => setCelebrate([])} />
      <UpdatePrompt />
    </LockGate>
  )
}

function NotFound() {
  return (
    <div className="grid min-h-[70dvh] place-items-center p-8 text-center">
      <div>
        <h1 className="text-xl font-bold">Page introuvable</h1>
        <button className="mt-3 text-accent" onClick={() => navigate('/', true)}>
          Retour à l’accueil
        </button>
      </div>
    </div>
  )
}

export function Root() {
  return (
    <UIProvider>
      <LockProvider>
        <App />
      </LockProvider>
    </UIProvider>
  )
}
