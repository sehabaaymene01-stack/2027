import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Star, Moon, Sun, Lock, ArrowRight } from 'lucide-react'
import { db, setKV, now } from '../db/db'
import { SUGGESTED_HABITS, newHabit } from '../db/seed'
import { Button, Field, Toggle, cx, useAction } from '../components/ui'
import { CATEGORY_LABELS, CATEGORY_NUM } from '../lib/goals'
import { CATEGORY_ICON } from '../components/meta'
import { DEFAULT_PROFILE, DEFAULT_REMINDERS, DEFAULT_SECURITY, type Profile } from '../lib/settings'
import { hashPin } from '../lib/crypto'
import { useTheme } from '../app/hooks'
import type { Category } from '../db/types'

const STEPS = 9

export default function Onboarding() {
  const [step, setStep] = useState(0)
  const [p, setP] = useState<Profile>({ ...DEFAULT_PROFILE })
  const [habits, setHabits] = useState<string[]>([])
  const [custom, setCustom] = useState('')
  const [rem, setRem] = useState({ ...DEFAULT_REMINDERS })
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [starred, setStarred] = useState<string[] | null>(null)
  const [theme, setTheme] = useTheme()
  const goals = useLiveQuery(() => db.goals.where('level').equals('ambition').sortBy('order'), []) || []
  const run = useAction()
  const stars = starred ?? goals.filter((g) => g.priority === 'critique').map((g) => g.id)

  const finish = async () => {
    await run(async () => {
      if (pin && (pin.length < 4 || pin.length > 6 || !/^\d+$/.test(pin))) throw new Error('Le code doit contenir 4 à 6 chiffres.')
      if (pin && pin !== pin2) throw new Error('Les deux codes ne correspondent pas.')
      const start = p.startDate || '2027-01-01'
      for (const name of habits) {
        const s = SUGGESTED_HABITS.find((h) => h.name === name)
        await db.habits.add(newHabit({ name, category: s?.category || 'discipline', target: s?.target || '' }, start))
      }
      if (starred) {
        for (const g of goals) {
          const want = starred.includes(g.id)
          if (want && g.priority !== 'critique') await db.goals.update(g.id, { priority: 'critique', updatedAt: now() })
          if (!want && g.priority === 'critique' && !g.critical) await db.goals.update(g.id, { priority: 'haute', updatedAt: now() })
        }
      }
      await setKV('reminders', rem)
      if (pin) await setKV('security', { ...DEFAULT_SECURITY, pin: await hashPin(pin) })
      await setKV('profile', { ...p, onboarded: true })
    })
  }
  const next = () => (step < STEPS - 1 ? setStep(step + 1) : finish())

  const screens = [
    <div key="0" className="flex flex-1 flex-col justify-center">
      <div className="text-[64px] leading-none font-black tracking-tighter">
        2027<span className="text-accent">.</span>
      </div>
      <div className="eyebrow mt-3">Nouvelle ère</div>
      <h1 className="mt-8 text-[26px] leading-tight font-bold">Dream big. Work hard. Deviens l’homme que tu t’es promis d’être.</h1>
      <p className="mt-4 text-[15px] text-muted">Ton quartier général personnel : vision, objectifs, discipline, business, spiritualité, santé. Tout reste sur ton iPhone, rien n’est envoyé ailleurs.</p>
      <div className="mt-6 space-y-2 text-[14px]">
        {['Qui veux-je devenir ?', 'Où en suis-je maintenant ?', 'Que dois-je faire ensuite ?'].map((q, i) => (
          <div key={q} className="flex items-center gap-3">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-accent-soft text-[12px] font-bold text-accent">{i + 1}</span>
            {q}
          </div>
        ))}
      </div>
    </div>,
    <div key="1">
      <h2 className="text-2xl font-bold">Comment veux-tu que je t’appelle ?</h2>
      <p className="mt-1 text-muted">Ton prénom ou un surnom.</p>
      <input className="field mt-6 text-lg" autoFocus value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} placeholder="Ton prénom" />
    </div>,
    <div key="2" className="space-y-4">
      <h2 className="text-2xl font-bold">Ton point de départ</h2>
      <Field label="Date de début de ta transformation">
        <input className="field" type="date" value={p.startDate} onChange={(e) => setP({ ...p, startDate: e.target.value })} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Réveil">
          <input className="field" type="time" value={p.wakeTime} onChange={(e) => setP({ ...p, wakeTime: e.target.value })} />
        </Field>
        <Field label="Coucher">
          <input className="field" type="time" value={p.sleepTime} onChange={(e) => setP({ ...p, sleepTime: e.target.value })} />
        </Field>
      </div>
    </div>,
    <div key="3">
      <h2 className="text-2xl font-bold">Tes priorités principales</h2>
      <p className="mt-1 text-muted">Choisis les domaines les plus importants pour toi.</p>
      <div className="mt-5 grid grid-cols-2 gap-2">
        {(Object.keys(CATEGORY_NUM) as Category[]).map((c) => {
          const on = p.priorities.includes(c)
          const I = CATEGORY_ICON[c]
          return (
            <button key={c} onClick={() => setP({ ...p, priorities: on ? p.priorities.filter((x) => x !== c) : [...p.priorities, c] })} className={cx('card flex items-center gap-2 p-3 text-left text-[14px] font-medium', on && '!border-accent')}>
              <I size={18} className={on ? 'text-accent' : 'text-muted'} />
              {CATEGORY_LABELS[c]}
            </button>
          )
        })}
      </div>
    </div>,
    <div key="4">
      <h2 className="text-2xl font-bold">Tes objectifs les plus importants</h2>
      <p className="mt-1 text-muted">Tes grandes ambitions 2027 sont préchargées. Marque d’une étoile les plus importantes (priorité critique).</p>
      <div className="mt-4 space-y-1.5">
        {goals.map((g) => {
          const on = stars.includes(g.id)
          return (
            <button key={g.id} onClick={() => setStarred(on ? stars.filter((x) => x !== g.id) : [...stars, g.id])} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-[14px] active:bg-card2">
              <Star size={18} className={on ? 'fill-accent text-accent' : 'text-muted'} />
              <span className="flex-1">{g.title}</span>
            </button>
          )
        })}
      </div>
    </div>,
    <div key="5">
      <h2 className="text-2xl font-bold">Tes habitudes</h2>
      <p className="mt-1 text-muted">Commence petit. Tu pourras en ajouter ou les modifier plus tard.</p>
      <div className="mt-4 space-y-1.5">
        {[...SUGGESTED_HABITS.map((h) => h.name), ...habits.filter((h) => !SUGGESTED_HABITS.some((s) => s.name === h))].map((name) => {
          const on = habits.includes(name)
          return (
            <button key={name} onClick={() => setHabits(on ? habits.filter((x) => x !== name) : [...habits, name])} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left text-[15px] active:bg-card2">
              <span className={cx('grid h-6 w-6 place-items-center rounded-full border-2', on ? 'border-accent bg-accent text-accent-ink' : 'border-line')}>{on && <Check size={14} strokeWidth={3} />}</span>
              {name}
            </button>
          )
        })}
      </div>
      <div className="mt-3 flex gap-2">
        <input className="field" placeholder="Habitude personnalisée" value={custom} onChange={(e) => setCustom(e.target.value)} />
        <Button variant="soft" onClick={() => { if (custom.trim()) { setHabits([...habits, custom.trim()]); setCustom('') } }}>Ajouter</Button>
      </div>
    </div>,
    <div key="6" className="space-y-3">
      <h2 className="text-2xl font-bold">Rappels</h2>
      <p className="text-muted">Facultatifs. Sur iPhone, les rappels s’affichent dans l’application ; les notifications système ne sont possibles que lorsque l’application est ouverte.</p>
      <div className="card px-4 py-2">
        <Toggle checked={rem.enabled} onChange={(enabled) => setRem({ ...rem, enabled })} label="Activer les rappels" />
      </div>
      {rem.enabled && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Planifier ma journée">
            <input className="field" type="time" value={rem.planning || ''} onChange={(e) => setRem({ ...rem, planning: e.target.value })} />
          </Field>
          <Field label="Écrire mon journal">
            <input className="field" type="time" value={rem.journal || ''} onChange={(e) => setRem({ ...rem, journal: e.target.value })} />
          </Field>
        </div>
      )}
    </div>,
    <div key="7">
      <h2 className="text-2xl font-bold">Ton thème</h2>
      <div className="mt-6 grid grid-cols-2 gap-3">
        {(['dark', 'light'] as const).map((t) => (
          <button key={t} onClick={() => setTheme(t)} className={cx('card flex flex-col items-center gap-2 py-6', theme === t && '!border-accent')}>
            {t === 'dark' ? <Moon /> : <Sun />}
            {t === 'dark' ? 'Sombre' : 'Clair'}
          </button>
        ))}
      </div>
    </div>,
    <div key="8" className="space-y-4">
      <h2 className="text-2xl font-bold">Confidentialité</h2>
      <p className="text-muted">Facultatif : un code PIN protège l’accès aux espaces privés (Propreté par défaut). Il ne chiffre pas la base de données de l’appareil.</p>
      <div className="flex items-center gap-2 text-accent">
        <Lock size={18} /> Code à 4–6 chiffres
      </div>
      <input className="field tracking-[0.5em]" inputMode="numeric" type="password" maxLength={6} placeholder="Code (laisser vide pour ignorer)" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
      {pin && <input className="field tracking-[0.5em]" inputMode="numeric" type="password" maxLength={6} placeholder="Confirme le code" value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, ''))} />}
    </div>,
  ]

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-xl flex-col px-6 pt-safe pb-[max(env(safe-area-inset-bottom),20px)]">
      <div className="flex items-center gap-1 pt-3">
        {Array.from({ length: STEPS }).map((_, i) => (
          <div key={i} className={cx('h-1 flex-1 rounded-full', i <= step ? 'bg-accent' : 'bg-card2')} />
        ))}
      </div>
      <div className="flex justify-between pt-3 text-[14px]">
        {step > 0 ? <button className="text-muted" onClick={() => setStep(step - 1)}>Retour</button> : <span />}
        {step > 0 && step < STEPS - 1 && (
          <button className="text-muted" onClick={next}>
            Passer
          </button>
        )}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={step} className="flex flex-1 flex-col py-6" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.2 }}>
          {screens[step]}
        </motion.div>
      </AnimatePresence>
      <div className="space-y-2">
        <Button size="lg" className="w-full" onClick={next}>
          {step === 0 ? 'Commencer' : step === STEPS - 1 ? 'Entrer dans ma nouvelle ère' : 'Continuer'} <ArrowRight size={18} />
        </Button>
        {step === 0 && (
          <button className="w-full py-2 text-[14px] text-muted" onClick={finish}>
            Passer la configuration
          </button>
        )}
      </div>
    </div>
  )
}
