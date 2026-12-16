import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Dumbbell, Footprints, Scale, Apple, Medal, ShieldAlert, Trash2 } from 'lucide-react'
import { db, uid, now } from '../db/db'
import type { WorkoutRecord, WorkoutType, NutritionRecord, PersonalRecord, MetricRecord } from '../db/types'
import { useToday } from '../app/hooks'
import { navigate } from '../app/router'
import { Page, Card, Section, Stat, Button, Segmented, List, Empty, Sheet, Field, NumberInput, useAction, useUI, cx } from '../components/ui'
import { Bars, Lines } from '../components/charts'
import { today, addDays, fmtDate, fmtShort, monthKey, startOfMonth, endOfMonth, YEAR, startOfWeek } from '../lib/dates'

const WT: Record<WorkoutType, string> = { musculation: 'Musculation', course: 'Course', natation: 'Natation', velo: 'Vélo', marche: 'Marche', mobilite: 'Mobilité / étirements', autre: 'Autre' }
const MEALS = { petit_dej: 'Petit-déjeuner', dejeuner: 'Déjeuner', diner: 'Dîner', collation: 'Collation' }

export default function Health() {
  const t = useToday()
  const run = useAction()
  const { confirm } = useUI()
  const [tab, setTab] = useState<'sport' | 'corps' | 'nutrition' | 'records'>('sport')
  const [w, setW] = useState<{ r?: WorkoutRecord } | null>(null)
  const [metric, setMetric] = useState<MetricRecord['kind'] | null>(null)
  const [meal, setMeal] = useState<{ r?: NutritionRecord } | null>(null)
  const [pr, setPr] = useState<{ r?: PersonalRecord } | null>(null)
  const workouts = useLiveQuery(() => db.workouts.orderBy('date').reverse().toArray()) || []
  const metrics = useLiveQuery(() => db.metrics.toArray()) || []
  const meals = useLiveQuery(() => db.nutrition.where('date').equals(t).toArray(), [t]) || []
  const records = useLiveQuery(() => db.records.toArray()) || []

  const month = monthKey(t)
  const mw = workouts.filter((x) => x.date >= startOfMonth(month) && x.date <= endOfMonth(month))
  const runKm = workouts.filter((x) => x.type === 'course' && x.date.startsWith(String(YEAR))).reduce((s, x) => s + (x.distanceKm || 0), 0)
  const longestRun = Math.max(0, ...workouts.filter((x) => x.type === 'course').map((x) => x.distanceKm || 0))
  const last7 = workouts.filter((x) => x.date > addDays(t, -7))
  const consecutive = (() => { let n = 0; let d = t; const days = new Set(workouts.map((x) => x.date)); if (!days.has(d)) d = addDays(d, -1); while (days.has(d)) { n++; d = addDays(d, -1) } return n })()
  const weights = metrics.filter((m) => m.kind === 'weight').sort((a, b) => a.date.localeCompare(b.date))
  const steps = metrics.filter((m) => m.kind === 'steps').sort((a, b) => a.date.localeCompare(b.date))
  const weekly = Array.from({ length: 8 }, (_, i) => { const s = addDays(startOfWeek(t), (i - 7) * 7); const ws = workouts.filter((x) => x.date >= s && x.date <= addDays(s, 6)); return { label: fmtShort(s), minutes: ws.reduce((a, x) => a + x.durationMin, 0), km: Math.round(ws.reduce((a, x) => a + (x.distanceKm || 0), 0) * 10) / 10 } })
  const mealTotals = meals.reduce((a, m) => ({ cal: a.cal + (m.calories || 0), p: a.p + (m.protein || 0), c: a.c + (m.carbs || 0), f: a.f + (m.fat || 0) }), { cal: 0, p: 0, c: 0, f: 0 })

  return (
    <Page backTo="/more" eyebrow="Santé & transformation physique" title="Mon corps" subtitle="Progresse à ton rythme. La régularité bat l’intensité.">
      {consecutive >= 6 && (
        <Card className="!border-warn/40">
          <div className="flex gap-3 text-[14px]"><ShieldAlert className="shrink-0 text-warn" size={20} /> {consecutive} jours d’entraînement d’affilée. Pense à un jour de repos ou de récupération active : c’est pendant le repos que le corps progresse.</div>
        </Card>
      )}
      <Segmented value={tab} onChange={setTab} options={[{ value: 'sport', label: 'Sport' }, { value: 'corps', label: 'Mesures' }, { value: 'nutrition', label: 'Nutrition' }, { value: 'records', label: 'Records' }]} />

      {tab === 'sport' && (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <Stat label="Séances ce mois" value={mw.length} hint={`${mw.reduce((a, x) => a + x.durationMin, 0)} min`} />
            <Stat label="7 derniers jours" value={last7.length} hint="séances" />
            <Stat label={`Course ${YEAR}`} value={`${Math.round(runKm * 10) / 10} km`} hint={`Plus longue : ${longestRun} km`} accent />
            <Card onClick={() => navigate('/goals')} className="!p-3.5"><div className="text-[12px] text-muted">Semi-marathon</div><div className="mt-1 text-[22px] font-bold tabular">{longestRun ? `${Math.round((longestRun / 21.1) * 100)} %` : '—'}</div><div className="text-[11.5px] text-muted">plus longue sortie / 21,1 km</div></Card>
          </div>
          {workouts.length > 0 && <Section title="Volume hebdomadaire (minutes)"><Card><Bars data={weekly} keys={['minutes']} names={{ minutes: 'Minutes' }} height={150} /></Card></Section>}
          <Button className="w-full" onClick={() => setW({})}><Plus size={16} /> Enregistrer une séance</Button>
          {workouts.length ? (
            <List>
              {workouts.slice(0, 40).map((x) => (
                <button key={x.id} onClick={() => setW({ r: x })} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                  <Dumbbell size={17} className="text-accent" />
                  <span className="flex-1"><span className="block text-[14.5px] font-medium">{WT[x.type]}</span><span className="block text-[12px] text-muted">{fmtDate(x.date)} · {x.durationMin} min{x.distanceKm ? ` · ${x.distanceKm} km` : ''} · intensité {['', 'légère', 'moyenne', 'forte'][x.intensity]}</span></span>
                </button>
              ))}
            </List>
          ) : <Empty icon={<Dumbbell size={22} />} title="Aucune séance" text="Commence par ce que tu peux faire aujourd’hui : une marche, quelques pompes, une course courte." />}
          <p className="px-1 text-[11.5px] text-muted">Conseils de sécurité : échauffe-toi, augmente le volume progressivement (≈10 % par semaine pour la course), hydrate-toi et arrête en cas de douleur. Consulte un professionnel de santé avant un programme intense.</p>
        </>
      )}

      {tab === 'corps' && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="soft" onClick={() => setMetric('weight')}><Scale size={16} /> Poids</Button>
            <Button variant="soft" onClick={() => setMetric('steps')}><Footprints size={16} /> Pas du jour</Button>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Stat label="Poids actuel" value={weights.length ? `${weights[weights.length - 1].value} kg` : '—'} hint={weights.length > 1 ? `${(weights[weights.length - 1].value - weights[0].value).toFixed(1)} kg depuis le ${fmtDate(weights[0].date)}` : undefined} />
            <Stat label="Pas aujourd’hui" value={steps.find((s) => s.date === t)?.value?.toLocaleString('fr-FR') ?? '—'} hint={steps.length ? `Moyenne 7 j : ${Math.round(steps.filter((s) => s.date > addDays(t, -7)).reduce((a, s) => a + s.value, 0) / Math.max(1, steps.filter((s) => s.date > addDays(t, -7)).length)).toLocaleString('fr-FR')}` : undefined} />
          </div>
          {weights.length > 1 && <Section title="Évolution du poids"><Card><Lines data={weights.slice(-30).map((x) => ({ label: fmtShort(x.date), poids: x.value }))} keys={['poids']} names={{ poids: 'Poids (kg)' }} height={170} /></Card></Section>}
          {steps.length > 1 && <Section title="Pas quotidiens"><Card><Bars data={steps.slice(-21).map((x) => ({ label: `${Number(x.date.slice(8))}`, pas: x.value }))} keys={['pas']} names={{ pas: 'Pas' }} height={150} /></Card></Section>}
          {!weights.length && !steps.length && <Empty icon={<Scale size={22} />} title="Aucune mesure" text="Enregistre ton poids et tes pas pour voir ton évolution." />}
          <p className="px-1 text-[11.5px] text-muted">Pas d’objectif de régime extrême ici : vise une évolution lente et durable.</p>
        </>
      )}

      {tab === 'nutrition' && (
        <>
          <div className="grid grid-cols-4 gap-2">
            {[['kcal', mealTotals.cal], ['Prot.', mealTotals.p], ['Gluc.', mealTotals.c], ['Lip.', mealTotals.f]].map(([l, v]) => <Stat key={l as string} label={l as string} value={Math.round(v as number)} />)}
          </div>
          <Button className="w-full" onClick={() => setMeal({})}><Apple size={16} /> Ajouter un repas</Button>
          {meals.length ? (
            <List>
              {meals.map((m) => (
                <button key={m.id} onClick={() => setMeal({ r: m })} className="block w-full px-4 py-3 text-left">
                  <div className="text-[14.5px] font-medium">{MEALS[m.meal]} · {m.description}</div>
                  <div className="text-[12px] text-muted">{[m.calories && `${m.calories} kcal`, m.protein && `${m.protein} g prot.`, m.carbs && `${m.carbs} g gluc.`, m.fat && `${m.fat} g lip.`].filter(Boolean).join(' · ') || 'Sans valeurs nutritionnelles'}</div>
                </button>
              ))}
            </List>
          ) : <Empty icon={<Apple size={22} />} title="Aucun repas aujourd’hui" text="Note ce que tu manges ; les calories et macros sont facultatives." />}
        </>
      )}

      {tab === 'records' && (
        <>
          {records.length ? (
            <List>
              {records.sort((a, b) => b.date.localeCompare(a.date)).map((r) => (
                <div key={r.id} className="flex items-center gap-3 px-4 py-3">
                  <Medal size={18} className="text-accent" />
                  <span className="flex-1"><span className="block text-[14.5px] font-medium">{r.name}</span><span className="block text-[12px] text-muted">{fmtDate(r.date)}</span></span>
                  <span className="font-bold tabular">{r.value} {r.unit}</span>
                  <button className="text-muted" aria-label="Supprimer" onClick={async () => (await confirm({ title: 'Supprimer ce record ?', danger: true, confirm: 'Supprimer' })) && run(() => db.records.delete(r.id))}><Trash2 size={15} /></button>
                </div>
              ))}
            </List>
          ) : <Empty icon={<Medal size={22} />} title="Aucun record" text="Pompes max, 5 km, développé couché… Note tes records personnels." />}
          <Button className="w-full" onClick={() => setPr({})}><Plus size={16} /> Nouveau record</Button>
        </>
      )}

      <WorkoutSheet open={!!w} onClose={() => setW(null)} r={w?.r} />
      <MetricSheet kind={metric} onClose={() => setMetric(null)} />
      <MealSheet open={!!meal} onClose={() => setMeal(null)} r={meal?.r} />
      <RecordSheet open={!!pr} onClose={() => setPr(null)} />
    </Page>
  )
}

function WorkoutSheet({ open, onClose, r }: { open: boolean; onClose: () => void; r?: WorkoutRecord }) {
  const run = useAction()
  const [f, setF] = useState<Partial<WorkoutRecord>>({})
  useEffect(() => { if (open) setF(r ? { ...r } : { date: today(), type: 'musculation', durationMin: 30, intensity: 2, note: '' }) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    const ok = await run(async () => {
      if (!f.durationMin || f.durationMin <= 0) throw new Error('Indique une durée.')
      await db.workouts.put({ id: r?.id || uid(), date: f.date!, type: f.type!, durationMin: f.durationMin, distanceKm: f.distanceKm, intensity: f.intensity || 2, note: f.note || '', createdAt: r?.createdAt || now() })
    }, 'Séance enregistrée')
    if (ok) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="Séance" footer={<div className="flex gap-2">{r && <Button variant="danger" onClick={async () => { await run(() => db.workouts.delete(r.id)); onClose() }}><Trash2 size={17} /></Button>}<Button className="flex-1" onClick={save}>Enregistrer</Button></div>}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Type"><select className="field" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as WorkoutType })}>{Object.entries(WT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Date"><input className="field" type="date" value={f.date || ''} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Durée (min)"><NumberInput value={f.durationMin} onChange={(v) => setF({ ...f, durationMin: v })} min={0} /></Field>
        {['course', 'natation', 'velo', 'marche'].includes(f.type || '') && <Field label="Distance (km)"><NumberInput value={f.distanceKm} onChange={(v) => setF({ ...f, distanceKm: v })} min={0} /></Field>}
      </div>
      <Field label="Intensité"><Segmented value={String(f.intensity || 2) as '1' | '2' | '3'} onChange={(v) => setF({ ...f, intensity: Number(v) as 1 | 2 | 3 })} options={[{ value: '1', label: 'Légère' }, { value: '2', label: 'Moyenne' }, { value: '3', label: 'Forte' }]} /></Field>
      <textarea className="field" placeholder="Exercices, ressenti…" value={f.note || ''} onChange={(e) => setF({ ...f, note: e.target.value })} />
    </Sheet>
  )
}

function MetricSheet({ kind, onClose }: { kind: MetricRecord['kind'] | null; onClose: () => void }) {
  const run = useAction()
  const [date, setDate] = useState('')
  const [v, setV] = useState<number | undefined>()
  useEffect(() => { if (kind) { setDate(today()); setV(undefined) } }, [kind])
  const save = async () => {
    const ok = await run(async () => {
      if (!v || v <= 0 || !kind) throw new Error('Indique une valeur positive.')
      const ex = await db.metrics.where('[kind+date]').equals([kind, date]).first()
      await db.metrics.put({ id: ex?.id || uid(), kind, date, value: v, updatedAt: now() })
    }, 'Enregistré')
    if (ok) onClose()
  }
  return (
    <Sheet open={!!kind} onClose={onClose} title={kind === 'weight' ? 'Poids' : 'Pas du jour'} footer={<Button className="w-full" onClick={save}>Enregistrer</Button>}>
      <Field label="Date"><input className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label={kind === 'weight' ? 'Poids (kg)' : 'Nombre de pas'}><NumberInput value={v} onChange={setV} min={0} /></Field>
    </Sheet>
  )
}

function MealSheet({ open, onClose, r }: { open: boolean; onClose: () => void; r?: NutritionRecord }) {
  const run = useAction()
  const [f, setF] = useState<Partial<NutritionRecord>>({})
  useEffect(() => { if (open) setF(r ? { ...r } : { date: today(), meal: 'dejeuner', description: '' }) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    const ok = await run(async () => {
      if (!f.description?.trim()) throw new Error('Décris le repas.')
      await db.nutrition.put({ id: r?.id || uid(), date: f.date!, meal: f.meal!, description: f.description.trim(), calories: f.calories, protein: f.protein, carbs: f.carbs, fat: f.fat, createdAt: r?.createdAt || now() })
    }, 'Repas enregistré')
    if (ok) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="Repas" footer={<div className="flex gap-2">{r && <Button variant="danger" onClick={async () => { await run(() => db.nutrition.delete(r.id)); onClose() }}><Trash2 size={17} /></Button>}<Button className="flex-1" onClick={save}>Enregistrer</Button></div>}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Repas"><select className="field" value={f.meal} onChange={(e) => setF({ ...f, meal: e.target.value as NutritionRecord['meal'] })}>{Object.entries(MEALS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Date"><input className="field" type="date" value={f.date || ''} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
      </div>
      <input className="field" placeholder="Qu’as-tu mangé ?" value={f.description || ''} onChange={(e) => setF({ ...f, description: e.target.value })} />
      <div className="grid grid-cols-4 gap-2">
        {(['calories', 'protein', 'carbs', 'fat'] as const).map((k) => <Field key={k} label={{ calories: 'kcal', protein: 'Prot. g', carbs: 'Gluc. g', fat: 'Lip. g' }[k]}><NumberInput value={f[k]} onChange={(v) => setF({ ...f, [k]: v })} min={0} /></Field>)}
      </div>
    </Sheet>
  )
}

function RecordSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const run = useAction()
  const [f, setF] = useState<Partial<PersonalRecord>>({})
  useEffect(() => { if (open) setF({ name: '', unit: '', date: today() }) }, [open])
  return (
    <Sheet open={open} onClose={onClose} title="Record personnel" footer={<Button className="w-full" onClick={async () => (await run(async () => { if (!f.name?.trim() || f.value === undefined) throw new Error('Nom et valeur obligatoires.'); await db.records.add({ id: uid(), name: f.name.trim(), value: f.value, unit: f.unit || '', date: f.date!, createdAt: now() }) }, 'Record enregistré')) && onClose()}>Enregistrer</Button>}>
      <input className="field" placeholder="Ex. Pompes en une série" value={f.name || ''} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <div className="grid grid-cols-3 gap-2">
        <Field label="Valeur"><NumberInput value={f.value} onChange={(v) => setF({ ...f, value: v })} /></Field>
        <Field label="Unité"><input className="field" value={f.unit || ''} onChange={(e) => setF({ ...f, unit: e.target.value })} placeholder="reps, km…" /></Field>
        <Field label="Date"><input className={cx('field')} type="date" value={f.date || ''} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
      </div>
    </Sheet>
  )
}
