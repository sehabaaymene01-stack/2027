import { useEffect, useState } from 'react'
import { db, now } from '../db/db'
import type { Habit, Category } from '../db/types'
import { newHabit } from '../db/seed'
import { deleteHabit } from '../db/actions'
import { Sheet, Field, Button, Segmented, useAction, useUI, cx } from './ui'
import { CategorySelect } from './meta'
import { today, DAYS_SHORT } from '../lib/dates'
import { Trash2, Archive } from 'lucide-react'

export function HabitSheet({ open, onClose, habit }: { open: boolean; onClose: () => void; habit?: Habit }) {
  const run = useAction()
  const { confirm } = useUI()
  const [f, setF] = useState<Partial<Habit>>({})
  useEffect(() => {
    if (open) setF(habit ? { ...habit } : { name: '', category: 'discipline', frequency: 'daily', weekdays: [1, 2, 3, 4, 5], timesPerWeek: 3, startDate: today(), target: '' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  const set = (p: Partial<Habit>) => setF((x) => ({ ...x, ...p }))
  const save = async () => {
    const ok = await run(async () => {
      if (!f.name?.trim()) throw new Error('Donne un nom à l’habitude.')
      if (f.frequency === 'custom' && !f.weekdays?.length) throw new Error('Choisis au moins un jour.')
      if (f.endDate && f.startDate && f.endDate < f.startDate) throw new Error('La date de fin doit suivre la date de début.')
      if (habit) await db.habits.update(habit.id, { ...f, name: f.name.trim(), updatedAt: now() })
      else await db.habits.add(newHabit({ ...(f as Habit), name: f.name.trim() }, f.startDate || today()))
    }, habit ? 'Habitude modifiée' : 'Habitude créée')
    if (ok) onClose()
  }
  const remove = async () => {
    if (!habit) return
    if (await confirm({ title: 'Supprimer cette habitude ?', text: 'Son historique sera supprimé. Pour le conserver, archive-la plutôt.', confirm: 'Supprimer', danger: true })) {
      await run(() => deleteHabit(habit.id), 'Habitude supprimée')
      onClose()
    }
  }
  const archive = async () => {
    if (!habit) return
    await run(() => db.habits.update(habit.id, { archived: !habit.archived, updatedAt: now() }), habit.archived ? 'Habitude réactivée' : 'Habitude archivée')
    onClose()
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={habit ? 'Modifier l’habitude' : 'Nouvelle habitude'}
      footer={
        <div className="flex gap-2">
          {habit && (
            <>
              <Button variant="danger" onClick={remove} aria-label="Supprimer">
                <Trash2 size={18} />
              </Button>
              <Button variant="outline" onClick={archive}>
                <Archive size={18} /> {habit.archived ? 'Réactiver' : 'Archiver'}
              </Button>
            </>
          )}
          <Button className="flex-1" onClick={save}>
            Enregistrer
          </Button>
        </div>
      }
    >
      <input className="field text-[17px] font-medium" placeholder="Nom de l’habitude" value={f.name || ''} onChange={(e) => set({ name: e.target.value })} />
      <Field label="Catégorie">
        <CategorySelect value={(f.category as Category) || 'discipline'} onChange={(category) => set({ category })} />
      </Field>
      <Field label="Fréquence">
        <Segmented
          value={f.frequency || 'daily'}
          onChange={(frequency) => set({ frequency })}
          options={[
            { value: 'daily', label: 'Quotidienne' },
            { value: 'weekly', label: 'Hebdo' },
            { value: 'custom', label: 'Jours choisis' },
          ]}
        />
      </Field>
      {f.frequency === 'custom' && (
        <div className="flex justify-between gap-1">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => {
            const on = f.weekdays?.includes(d)
            return (
              <button
                key={d}
                onClick={() => set({ weekdays: on ? f.weekdays!.filter((x) => x !== d) : [...(f.weekdays || []), d] })}
                className={cx('h-10 w-10 rounded-full text-[14px] font-semibold', on ? 'bg-accent text-accent-ink' : 'bg-card2 text-muted')}
              >
                {DAYS_SHORT[d]}
              </button>
            )
          })}
        </div>
      )}
      {f.frequency === 'weekly' && (
        <Field label="Nombre de fois par semaine">
          <input className="field" type="number" min={1} max={7} value={f.timesPerWeek || 1} onChange={(e) => set({ timesPerWeek: Math.max(1, Math.min(7, Number(e.target.value) || 1)) })} />
        </Field>
      )}
      <Field label="Cible (facultatif)" hint="Ex. : 20 pages, 30 min, 5 prières…">
        <input className="field" value={f.target || ''} onChange={(e) => set({ target: e.target.value })} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Début">
          <input className="field" type="date" value={f.startDate || ''} onChange={(e) => set({ startDate: e.target.value })} />
        </Field>
        <Field label="Fin (facultatif)">
          <input className="field" type="date" value={f.endDate || ''} onChange={(e) => set({ endDate: e.target.value || undefined })} />
        </Field>
      </div>
      <Field label="Rappel (facultatif)" hint="Rappel dans l’application si les rappels sont activés.">
        <input className="field" type="time" value={f.reminderTime || ''} onChange={(e) => set({ reminderTime: e.target.value || undefined })} />
      </Field>
    </Sheet>
  )
}
