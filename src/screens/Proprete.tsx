import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { motion, AnimatePresence } from 'framer-motion'
import { ShieldCheck, LifeBuoy, X, Check } from 'lucide-react'
import { db, uid, now } from '../db/db'
import type { CleanRecord } from '../db/types'
import { useToday } from '../app/hooks'
import { navigate } from '../app/router'
import { useLock } from '../app/Lock'
import { Page, Card, Section, Stat, Button, Field, Sheet, Ring, useAction, cx } from '../components/ui'
import { cleanStats, CLEAN_MILESTONES } from '../lib/money'
import { addDays, startOfWeek, daysBetween, monthKey, startOfMonth, endOfMonth, fmtDate, fmtMonth, weekday, DAYS_SHORT } from '../lib/dates'

// Vocabulaire volontairement limité : Clean, Non clean, Série actuelle, Meilleure série, Objectif, Reprendre le contrôle.
const TRIGGERS = ['Stress', 'Ennui', 'Solitude', 'Réseaux sociaux', 'Manque de sommeil', 'Autre']
const PLAN = [
  'Éloigne ton téléphone.',
  'Change immédiatement d’environnement.',
  'Sors marcher quelques minutes.',
  'Prends un moment pour prier ou réfléchir.',
  'Occupe-toi avec une activité constructive.',
  'Reviens consulter tes objectifs.',
]

export default function Proprete() {
  const t = useToday()
  const run = useAction()
  const { lock } = useLock()
  const records = useLiveQuery(() => db.clean.toArray()) || []
  const [sos, setSos] = useState(false)
  const [edit, setEdit] = useState<{ date: string; rec?: CleanRecord } | null>(null)
  const st = cleanStats(records, t)
  const map = new Map(records.map((r) => [r.date, r]))
  const todayRec = map.get(t)
  const goal = CLEAN_MILESTONES.find((m) => m > st.currentStreak) || 365
  const ws = startOfWeek(t)
  const week = daysBetween(ws, addDays(ws, 6)).filter((d) => d <= t)
  const weekClean = week.filter((d) => map.get(d)?.status === 'clean').length
  const month = monthKey(t)
  const mdays = daysBetween(startOfMonth(month), endOfMonth(month))
  const mClean = mdays.filter((d) => map.get(d)?.status === 'clean').length
  const mNon = mdays.filter((d) => map.get(d)?.status === 'nonclean').length
  const trig: Record<string, number> = {}
  records.filter((r) => r.status === 'nonclean').forEach((r) => r.triggers.forEach((x) => (trig[x] = (trig[x] || 0) + 1)))

  const quick = (status: 'clean' | 'nonclean') => {
    if (status === 'nonclean') setEdit({ date: t, rec: { ...(todayRec || { id: '', date: t, triggers: [], note: '', updatedAt: 0 }), status } })
    else void run(() => db.clean.put({ id: todayRec?.id || uid(), date: t, status, triggers: [], note: todayRec?.note || '', updatedAt: now() }), 'Journée clean ✓')
  }

  return (
    <Page backTo="/more" eyebrow="Espace privé" title="Propreté" subtitle="Ton engagement personnel. Discret, protégé, sans jugement." actions={<Button size="sm" variant="ghost" onClick={() => { lock(); navigate('/more', true) }}>Verrouiller</Button>}>
      <button onClick={() => setSos(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-danger py-4 text-[15px] font-bold tracking-wide text-white active:scale-[0.98]">
        <LifeBuoy size={20} /> J’AI BESOIN DE REPRENDRE LE CONTRÔLE
      </button>

      <Card>
        <div className="flex items-center gap-5">
          <Ring value={st.currentStreak / goal} size={110} stroke={9}>
            <div className="text-center">
              <div className="text-[30px] leading-none font-black tabular">{st.currentStreak}</div>
              <div className="text-[11px] text-muted">jours</div>
            </div>
          </Ring>
          <div>
            <div className="eyebrow">Série actuelle</div>
            <div className="mt-1 text-[15px]">Objectif : {goal} jours</div>
            <div className="text-[13px] text-muted">Meilleure série : {st.bestStreak} jours</div>
          </div>
        </div>
      </Card>

      <Section title="Aujourd’hui">
        <div className="grid grid-cols-2 gap-2.5">
          <button onClick={() => quick('clean')} className={cx('card flex items-center justify-center gap-2 py-5 text-[16px] font-semibold', todayRec?.status === 'clean' && '!border-accent text-accent')}>
            <ShieldCheck size={20} /> Clean
          </button>
          <button onClick={() => quick('nonclean')} className={cx('card flex items-center justify-center gap-2 py-5 text-[16px] font-semibold', todayRec?.status === 'nonclean' && '!border-warn text-warn')}>
            Non clean
          </button>
        </div>
        {todayRec?.status === 'nonclean' && <p className="px-1 text-[13px] text-muted">Ce n’est pas la fin. Ton total de jours clean reste acquis ({st.totalClean} jours). Demain est une nouvelle série.</p>}
      </Section>

      <div className="grid grid-cols-2 gap-2.5">
        <Stat label="Total de jours clean" value={st.totalClean} hint="jamais effacé" accent />
        <Stat label="Cette semaine" value={`${weekClean}/${week.length}`} hint="jours clean" />
        <Stat label={`Mois · ${fmtMonth(month)}`} value={`${mClean} clean`} hint={`${mNon} non clean`} />
        <Stat label="Jours renseignés" value={st.checkedDays} />
      </div>

      <Section title="Étapes">
        <div className="flex flex-wrap gap-2">
          {CLEAN_MILESTONES.map((m) => <span key={m} className={cx('rounded-full px-3 py-1.5 text-[13px] font-semibold', st.bestStreak >= m ? 'bg-accent text-accent-ink' : 'bg-card2 text-muted')}>{m} j</span>)}
        </div>
      </Section>

      <Section title="Calendrier du mois">
        <Card>
          <div className="mb-1 grid grid-cols-7 text-center text-[11px] text-muted">{[1, 2, 3, 4, 5, 6, 0].map((d) => <span key={d}>{DAYS_SHORT[d]}</span>)}</div>
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: (weekday(mdays[0]) + 6) % 7 }).map((_, i) => <span key={i} />)}
            {mdays.map((d) => {
              const r = map.get(d)
              return (
                <button key={d} disabled={d > t} onClick={() => setEdit({ date: d, rec: r })} className={cx('aspect-square rounded-xl text-[13px] tabular', r?.status === 'clean' ? 'bg-accent text-accent-ink' : r?.status === 'nonclean' ? 'bg-warn/25 text-warn' : 'bg-card2', d > t && 'opacity-40', d === t && 'ring-2 ring-ink')}>
                  {Number(d.slice(8))}
                </button>
              )
            })}
          </div>
        </Card>
      </Section>

      {Object.keys(trig).length > 0 && (
        <Section title="Déclencheurs identifiés">
          <Card>
            {Object.entries(trig).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
              <div key={k} className="flex justify-between py-1 text-[14px]"><span>{k}</span><span className="text-muted tabular">{v}×</span></div>
            ))}
          </Card>
        </Section>
      )}

      <Section title="Journal privé">
        <div className="space-y-2">
          {records.filter((r) => r.note).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20).map((r) => (
            <Card key={r.id} onClick={() => setEdit({ date: r.date, rec: r })}>
              <div className="text-[12px] text-muted">{fmtDate(r.date)} · {r.status === 'clean' ? 'Clean' : 'Non clean'}</div>
              <p className="mt-1 text-[14px]">{r.note}</p>
            </Card>
          ))}
          <p className="px-1 text-[12.5px] text-muted">Touche un jour du calendrier pour ajouter une note privée.</p>
        </div>
      </Section>

      <AnimatePresence>
        {sos && (
          <motion.div className="fixed inset-0 z-[60] overflow-y-auto bg-bg px-6 pt-safe pb-safe" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="mx-auto max-w-md py-6">
              <div className="flex justify-end"><button onClick={() => setSos(false)} className="grid h-10 w-10 place-items-center rounded-full bg-card2" aria-label="Fermer"><X size={18} /></button></div>
              <h2 className="mt-2 text-[26px] leading-tight font-black">Reprendre le contrôle</h2>
              <p className="mt-2 text-muted">Respire. Ce moment va passer. Suis ces étapes maintenant.</p>
              <ol className="mt-6 space-y-3">
                {PLAN.map((p, i) => (
                  <motion.li key={p} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.12 * i }} className="card flex items-center gap-4 p-4 text-[16px] font-medium">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent font-bold text-accent-ink">{i + 1}</span>
                    {p}
                  </motion.li>
                ))}
              </ol>
              <Button size="lg" className="mt-6 w-full" onClick={() => { setSos(false); navigate('/goals') }}>Voir mes objectifs</Button>
              <Button size="lg" variant="outline" className="mt-2 w-full" onClick={() => { setSos(false); navigate('/future') }}>Voir mon futur moi</Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <DaySheet edit={edit} onClose={() => setEdit(null)} />
    </Page>
  )
}

function DaySheet({ edit, onClose }: { edit: { date: string; rec?: CleanRecord } | null; onClose: () => void }) {
  const run = useAction()
  const [f, setF] = useState<Partial<CleanRecord>>({})
  const [key, setKey] = useState('')
  if (edit && key !== edit.date + (edit.rec?.status || '')) {
    setKey(edit.date + (edit.rec?.status || ''))
    setF(edit.rec ? { ...edit.rec } : { status: 'clean', triggers: [], note: '' })
  }
  if (!edit && key) setKey('')
  const save = async () => {
    if (!edit) return
    const ok = await run(async () => {
      if (!f.status) throw new Error('Choisis Clean ou Non clean.')
      const existing = await db.clean.where('date').equals(edit.date).first()
      await db.clean.put({ id: existing?.id || uid(), date: edit.date, status: f.status, triggers: f.status === 'nonclean' ? f.triggers || [] : [], note: f.note || '', updatedAt: now() })
    }, 'Enregistré')
    if (ok) onClose()
  }
  const remove = async () => {
    if (!edit) return
    const existing = await db.clean.where('date').equals(edit.date).first()
    if (existing) await run(() => db.clean.delete(existing.id), 'Effacé')
    onClose()
  }
  return (
    <Sheet open={!!edit} onClose={onClose} title={edit ? fmtDate(edit.date) : ''} footer={<div className="flex gap-2">{edit?.rec && <Button variant="outline" onClick={remove}>Effacer</Button>}<Button className="flex-1" onClick={save}>Enregistrer</Button></div>}>
      <div className="grid grid-cols-2 gap-2">
        {(['clean', 'nonclean'] as const).map((s) => (
          <button key={s} onClick={() => setF({ ...f, status: s })} className={cx('flex items-center justify-center gap-2 rounded-2xl py-3.5 font-semibold', f.status === s ? (s === 'clean' ? 'bg-accent text-accent-ink' : 'bg-warn text-white') : 'bg-card2 text-muted')}>
            {f.status === s && <Check size={16} />} {s === 'clean' ? 'Clean' : 'Non clean'}
          </button>
        ))}
      </div>
      {f.status === 'nonclean' && (
        <>
          <Field label="Déclencheurs possibles">
            <div className="flex flex-wrap gap-2">
              {TRIGGERS.map((x) => {
                const on = f.triggers?.includes(x)
                return <button key={x} onClick={() => setF({ ...f, triggers: on ? f.triggers!.filter((y) => y !== x) : [...(f.triggers || []), x] })} className={cx('rounded-full px-3 py-1.5 text-[13px]', on ? 'bg-ink text-bg' : 'bg-card2 text-muted')}>{x}</button>
              })}
            </div>
          </Field>
          <p className="rounded-xl bg-accent-soft p-3 text-[13.5px]">Reprendre le contrôle commence maintenant. Ton historique reste acquis : tu repars avec tout ce que tu as déjà construit.</p>
        </>
      )}
      <Field label="Note privée"><textarea className="field" value={f.note || ''} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
    </Sheet>
  )
}
