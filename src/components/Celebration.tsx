import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Award } from 'lucide-react'
import { db } from '../db/db'
import type { AchievementDef } from '../lib/achievements'
import { Button } from './ui'

/** Célébration sobre lors du déblocage d'un succès. */
export function AchievementCelebration({ items, onDone }: { items: AchievementDef[]; onDone: () => void }) {
  const [i, setI] = useState(0)
  useEffect(() => setI(0), [items])
  const cur = items[i]
  const next = async () => {
    if (cur) await db.achievements.update(cur.key, { seen: true })
    if (i + 1 < items.length) setI(i + 1)
    else onDone()
  }
  return (
    <AnimatePresence>
      {cur && (
        <div className="fixed inset-0 z-[90] grid place-items-center px-8">
          <motion.div className="absolute inset-0 bg-black/70 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.div key={cur.key} className="relative w-full max-w-xs rounded-[28px] bg-bg2 p-6 text-center" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 22 }}>
            <div className="relative mx-auto mb-4 grid h-24 w-24 place-items-center">
              {[0, 1, 2].map((k) => (
                <motion.span key={k} className="absolute inset-0 rounded-full border border-accent" initial={{ scale: 0.6, opacity: 0.8 }} animate={{ scale: 1.6, opacity: 0 }} transition={{ duration: 1.8, repeat: Infinity, delay: k * 0.6 }} />
              ))}
              <motion.div className="grid h-20 w-20 place-items-center rounded-full bg-accent text-accent-ink" initial={{ rotate: -30 }} animate={{ rotate: 0 }} transition={{ type: 'spring', stiffness: 200 }}>
                <Award size={38} />
              </motion.div>
            </div>
            <div className="eyebrow">Succès débloqué</div>
            <h3 className="mt-1 text-xl font-bold">{cur.title}</h3>
            <p className="mt-1.5 text-[14px] text-muted">{cur.description}</p>
            <Button className="mt-5 w-full" onClick={next}>Continuer</Button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
