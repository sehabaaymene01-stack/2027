import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, uid, now } from '../db/db'
import type { Goal, Category, Priority, GoalType, GoalLevel } from '../db/types'
import { Sheet, Field, Button, NumberInput, useAction } from './ui'
import { CategorySelect, PrioritySelect } from './meta'
import { GOAL_TYPE_LABELS, LEVEL_LABELS } from '../lib/goals'
import { today, quarterKey, monthKey, isoWeek, YEAR } from '../lib/dates'
import { logGoal } from '../db/actions'

export function periodOptions(level: GoalLevel): { value: string; label: string; start: string; end: string }[] {
  if (level === 'quarter')
    return [1, 2, 3, 4].map((q) => ({ value: `${YEAR}-Q${q}`, label: `T${q} ${YEAR}`, start: `${YEAR}-${String((q - 1) * 3 + 1).padStart(2, '0')}-01`, end: [`${YEAR}-03-31`, `${YEAR}-06-30`, `${YEAR}-09-30`, `${YEAR}-12-31`][q - 1] }))
  if (level === 'month')
    return Array.from({ length: 12 }, (_, m) => {
      const mm = String(m + 1).padStart(2, '0')
      const last = new Date(YEAR, m + 1, 0).getDate()
      return { value: `${YEAR}-${mm}`, label: new Date(YEAR, m, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }), start: `${YEAR}-${mm}-01`, end: `${YEAR}-${mm}-${last}` }
    })
  if (level === 'week') {
    const out: { value: string; label: string; start: string; end: string }[] = []
    // Lundi de la semaine 1 de 2027 = 4 janvier 2027
    const d = new Date(YEAR, 0, 4)
    for (let w = 1; w <= 52; w++) {
      const s = new Date(d)
      const e = new Date(d)
      e.setDate(e.getDate() + 6)
      const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
      out.push({ value: `${YEAR}-W${String(w).padStart(2, '0')}`, label: `Semaine ${w} · ${s.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`, start: iso(s), end: iso(e) })
      d.setDate(d.getDate() + 7)
    }
    return out
  }
  return []
}

export function currentPeriod(level: GoalLevel, ref = today()) {
  if (level === 'quarter') return quarterKey(ref)
  if (level === 'month') return monthKey(ref)
  if (level === 'week') return isoWeek(ref)
  return undefined
}

export function GoalSheet({ open, onClose, goal, parent, level }: { open: boolean; onClose: () => void; goal?: Goal; parent?: Goal; level?: GoalLevel }) {
  const run = useAction()
  const habits = useLiveQuery(() => db.habits.filter((h) => !h.archived).toArray(), []) || []
  const [f, setF] = useState<Partial<Goal>>({})
  useEffect(() => {
    if (!open) return
    if (goal) setF({ ...goal })
    else {
      const lv = level || 'ambition'
      const per = currentPeriod(lv)
      const opt = periodOptions(lv).find((o) => o.value === per) || periodOptions(lv)[0]
      setF({
        title: '',
        description: '',
        category: parent?.category || 'developpement',
        priority: parent?.priority || 'moyenne',
        type: 'milestone',
        level: lv,
        parentId: parent?.id,
        period: opt?.value,
        startDate: opt?.start || today(),
        deadline: opt?.end || `${YEAR}-12-31`,
        status: 'active',
        notes: '',
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  const set = (p: Partial<Goal>) => setF((x) => ({ ...x, ...p }))
  const periods = periodOptions((f.level as GoalLevel) || 'ambition')
  const needsTarget = f.type === 'numeric' || f.type === 'financial' || f.type === 'time' || f.type === 'habit'

  const save = async () => {
    const ok = await run(async () => {
      if (!f.title?.trim()) throw new Error('Donne un nom à l’objectif.')
      if (needsTarget && (!f.target || f.target <= 0)) throw new Error('Indique une cible positive.')
      if (f.type === 'habit' && !f.linkedHabitId) throw new Error('Choisis l’habitude liée.')
      if (f.startDate && f.deadline && f.deadline < f.startDate) throw new Error('L’échéance doit suivre la date de début.')
      const t = now()
      if (goal) {
        await db.goals.update(goal.id, { ...f, title: f.title.trim(), updatedAt: t })
        if (goal.deadline !== f.deadline) await logGoal(goal.id, 'note', `Échéance modifiée : ${f.deadline || 'aucune'}`)
      } else {
        const id = uid()
        await db.goals.add({ ...(f as Goal), id, title: f.title.trim(), current: needsTarget ? f.current || 0 : undefined, createdAt: t, updatedAt: t, order: t })
        await logGoal(id, 'status', 'Objectif créé')
      }
    }, goal ? 'Objectif modifié' : 'Objectif créé')
    if (ok) onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={goal ? 'Modifier l’objectif' : `Nouvel objectif${f.level && f.level !== 'ambition' ? ' ' + LEVEL_LABELS[f.level].toLowerCase() : ''}`} footer={<Button className="w-full" onClick={save}>Enregistrer</Button>}>
      {parent && <div className="rounded-xl bg-card2 px-3 py-2 text-[13px] text-muted">Rattaché à : <span className="text-ink">{parent.title}</span></div>}
      <input className="field text-[17px] font-medium" placeholder="Nom de l’objectif" value={f.title || ''} onChange={(e) => set({ title: e.target.value })} />
      <textarea className="field !min-h-[70px]" placeholder="Description (facultatif)" value={f.description || ''} onChange={(e) => set({ description: e.target.value })} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Catégorie">
          <CategorySelect value={(f.category as Category) || 'developpement'} onChange={(category) => set({ category })} />
        </Field>
        <Field label="Priorité">
          <PrioritySelect value={(f.priority as Priority) || 'moyenne'} onChange={(priority) => set({ priority })} />
        </Field>
      </div>
      {!goal && !parent && (
        <Field label="Niveau">
          <select className="field" value={f.level} onChange={(e) => set({ level: e.target.value as GoalLevel })}>
            {(Object.keys(LEVEL_LABELS) as GoalLevel[]).map((l) => (
              <option key={l} value={l}>
                {LEVEL_LABELS[l]}
              </option>
            ))}
          </select>
        </Field>
      )}
      {periods.length > 0 && (
        <Field label="Période">
          <select
            className="field"
            value={f.period || ''}
            onChange={(e) => {
              const o = periods.find((x) => x.value === e.target.value)
              set({ period: o?.value, startDate: o?.start, deadline: o?.end })
            }}
          >
            {periods.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field label="Type de mesure">
        <select className="field" value={f.type} onChange={(e) => set({ type: e.target.value as GoalType })}>
          {(Object.keys(GOAL_TYPE_LABELS) as GoalType[]).map((t) => (
            <option key={t} value={t}>
              {GOAL_TYPE_LABELS[t]}
            </option>
          ))}
        </select>
      </Field>
      {f.type === 'habit' && (
        <Field label="Habitude liée" hint="La progression = jours accomplis depuis le début / cible.">
          <select className="field" value={f.linkedHabitId || ''} onChange={(e) => set({ linkedHabitId: e.target.value || undefined })}>
            <option value="">Choisir…</option>
            {habits.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      {needsTarget && (
        <div className="grid grid-cols-2 gap-3">
          <Field label={f.type === 'habit' ? 'Cible (jours)' : f.type === 'financial' ? 'Cible (DA)' : f.type === 'time' ? 'Cible (heures)' : 'Cible'}>
            <NumberInput value={f.target} onChange={(target) => set({ target })} min={0} />
          </Field>
          {f.type === 'numeric' ? (
            <Field label="Unité">
              <input className="field" value={f.unit || ''} onChange={(e) => set({ unit: e.target.value })} placeholder="ex. kg, km, hizb" />
            </Field>
          ) : f.type !== 'habit' ? (
            <Field label="Valeur actuelle">
              <NumberInput value={f.current} onChange={(current) => set({ current })} min={0} />
            </Field>
          ) : null}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Début">
          <input className="field" type="date" value={f.startDate || ''} onChange={(e) => set({ startDate: e.target.value || undefined })} />
        </Field>
        <Field label="Échéance">
          <input className="field" type="date" value={f.deadline || ''} onChange={(e) => set({ deadline: e.target.value || undefined })} />
        </Field>
      </div>
    </Sheet>
  )
}
