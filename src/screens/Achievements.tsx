import { useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { motion } from 'framer-motion'
import { CalendarCheck, Flame, CalendarRange, Trophy, BookOpen, Moon, Wind, TrendingUp, Briefcase, Shield, Target, Sparkles, Gem, ShoppingBag, PenLine, Repeat, Lock, Award, type LucideIcon } from 'lucide-react'
import { db } from '../db/db'
import { ACHIEVEMENTS, computeAchievementStats } from '../lib/achievements'
import { Page, Card, ProgressBar, cx } from '../components/ui'
import { fmtDate, toISO } from '../lib/dates'

export const ACH_ICONS: Record<string, LucideIcon> = { CalendarCheck, Flame, CalendarRange, Trophy, BookOpen, Moon, Wind, TrendingUp, Briefcase, Shield, Target, Sparkles, Gem, ShoppingBag, PenLine, Repeat }

export default function Achievements() {
  const unlocked = useLiveQuery(() => db.achievements.toArray()) || []
  const stats = useLiveQuery(() => computeAchievementStats())
  const map = new Map(unlocked.map((a) => [a.key, a]))
  useEffect(() => {
    const unseen = unlocked.filter((a) => !a.seen)
    if (unseen.length) db.achievements.bulkPut(unseen.map((a) => ({ ...a, seen: true })))
  }, [unlocked])
  const n = ACHIEVEMENTS.filter((a) => map.has(a.key)).length
  return (
    <Page backTo="/progress" eyebrow="Succès" title="Accomplissements" subtitle="Débloqués uniquement à partir de tes données réelles. Un succès obtenu reste acquis.">
      <Card>
        <div className="flex items-center gap-3">
          <Award size={28} className="text-accent" />
          <div className="flex-1"><div className="text-2xl font-bold tabular">{n} / {ACHIEVEMENTS.length}</div><div className="text-[13px] text-muted">succès débloqués</div></div>
        </div>
        <ProgressBar value={n / ACHIEVEMENTS.length} className="mt-3" />
      </Card>
      <div className="grid grid-cols-2 gap-2.5">
        {ACHIEVEMENTS.map((a, i) => {
          const u = map.get(a.key)
          const I = ACH_ICONS[a.icon] || Award
          const ok = !!u || (stats ? a.check(stats) : false)
          return (
            <motion.div key={a.key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.025 }} className="card flex flex-col p-3.5">
              <span className={cx('mb-2.5 grid h-11 w-11 place-items-center rounded-2xl', ok ? 'bg-accent text-accent-ink' : 'bg-card2 text-muted')}>{ok ? <I size={21} /> : <Lock size={18} />}</span>
              <div className={cx('text-[14px] leading-snug font-semibold', !ok && 'text-muted')}>{a.title}</div>
              <div className="mt-1 flex-1 text-[12px] leading-snug text-muted">{a.description}</div>
              {u && <div className="mt-2 text-[11.5px] font-medium text-accent">Obtenu le {fmtDate(toISO(new Date(u.unlockedAt)))}</div>}
            </motion.div>
          )
        })}
      </div>
    </Page>
  )
}
