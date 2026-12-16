import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { motion } from 'framer-motion'
import { Check, ArrowRight, Trash2, Plus, X, Repeat, Target } from 'lucide-react'
import { db, now, uid } from '../db/db'
import type { Task, Category, Priority, Recurrence } from '../db/types'
import { addTask, toggleTask, postponeTask } from '../db/actions'
import { Sheet, Field, Button, Toggle, useAction, useUI, cx } from './ui'
import { CategorySelect, PrioritySelect, PriorityBadge } from './meta'
import { today, fmtRelative, addDays } from '../lib/dates'

export function TaskSheet({ open, onClose, task, defaults }: { open: boolean; onClose: () => void; task?: Task; defaults?: Partial<Task> }) {
  const run = useAction()
  const { confirm } = useUI()
  const goals = useLiveQuery(() => db.goals.filter((g) => g.status === 'active').toArray(), []) || []
  const businesses = useLiveQuery(() => db.businesses.filter((b) => !b.archived).toArray(), []) || []
  const [f, setF] = useState<Partial<Task>>({})
  const [sub, setSub] = useState('')
  useEffect(() => {
    if (open) setF(task ? { ...task } : { title: '', notes: '', date: today(), priority: 'moyenne', recurrence: 'none', subtasks: [], ...defaults })
    setSub('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  const set = (p: Partial<Task>) => setF((x) => ({ ...x, ...p }))

  const save = async () => {
    const ok = await run(async () => {
      if (!f.title?.trim()) throw new Error('Donne un titre à la tâche.')
      if (task) await db.tasks.update(task.id, { ...f, title: f.title.trim(), updatedAt: now() })
      else await addTask(f as Task)
    }, task ? 'Tâche modifiée' : 'Tâche ajoutée')
    if (ok) onClose()
  }
  const remove = async () => {
    if (!task) return
    if (await confirm({ title: 'Supprimer cette tâche ?', text: task.title, confirm: 'Supprimer', danger: true })) {
      await run(() => db.tasks.delete(task.id), 'Tâche supprimée')
      onClose()
    }
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={task ? 'Modifier la tâche' : 'Nouvelle tâche'}
      footer={
        <div className="flex gap-2">
          {task && (
            <Button variant="danger" onClick={remove} aria-label="Supprimer">
              <Trash2 size={18} />
            </Button>
          )}
          <Button className="flex-1" onClick={save}>
            Enregistrer
          </Button>
        </div>
      }
    >
      <input className="field text-[17px] font-medium" autoFocus={!task} placeholder="Que dois-tu faire ?" value={f.title || ''} onChange={(e) => set({ title: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && save()} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date">
          <input className="field" type="date" value={f.date || ''} onChange={(e) => set({ date: e.target.value || undefined })} />
        </Field>
        <Field label="Heure">
          <input className="field" type="time" value={f.time || ''} onChange={(e) => set({ time: e.target.value || undefined })} />
        </Field>
        <Field label="Priorité">
          <PrioritySelect value={(f.priority as Priority) || 'moyenne'} onChange={(priority) => set({ priority })} />
        </Field>
        <Field label="Récurrence">
          <select className="field" value={f.recurrence || 'none'} onChange={(e) => set({ recurrence: e.target.value as Recurrence })}>
            <option value="none">Aucune</option>
            <option value="daily">Chaque jour</option>
            <option value="weekly">Chaque semaine</option>
            <option value="monthly">Chaque mois</option>
          </select>
        </Field>
      </div>
      <Field label="Objectif lié (action quotidienne)">
        <select className="field" value={f.goalId || ''} onChange={(e) => set({ goalId: e.target.value || undefined })}>
          <option value="">Aucun</option>
          {goals.map((g) => (
            <option key={g.id} value={g.id}>
              {g.title}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Catégorie">
          <CategorySelect value={(f.category as Category) || 'developpement'} onChange={(category) => set({ category })} />
        </Field>
        <Field label="Business">
          <select className="field" value={f.businessId || ''} onChange={(e) => set({ businessId: e.target.value || undefined })}>
            <option value="">—</option>
            {businesses.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Sous-tâches">
        <div className="space-y-2">
          {(f.subtasks || []).map((s) => (
            <div key={s.id} className="flex items-center gap-2">
              <button
                onClick={() => set({ subtasks: f.subtasks!.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)) })}
                className={cx('grid h-6 w-6 shrink-0 place-items-center rounded-md border', s.done ? 'border-accent bg-accent text-accent-ink' : 'border-line')}
              >
                {s.done && <Check size={14} />}
              </button>
              <span className={cx('flex-1 text-[15px]', s.done && 'text-muted line-through')}>{s.title}</span>
              <button onClick={() => set({ subtasks: f.subtasks!.filter((x) => x.id !== s.id) })} className="text-muted" aria-label="Retirer">
                <X size={16} />
              </button>
            </div>
          ))}
          <div className="flex gap-2">
            <input
              className="field"
              placeholder="Ajouter une sous-tâche"
              value={sub}
              onChange={(e) => setSub(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && sub.trim()) {
                  set({ subtasks: [...(f.subtasks || []), { id: uid(), title: sub.trim(), done: false }] })
                  setSub('')
                }
              }}
            />
            <Button
              variant="soft"
              onClick={() => {
                if (!sub.trim()) return
                set({ subtasks: [...(f.subtasks || []), { id: uid(), title: sub.trim(), done: false }] })
                setSub('')
              }}
            >
              <Plus size={18} />
            </Button>
          </div>
        </div>
      </Field>
      <Field label="Notes">
        <textarea className="field" value={f.notes || ''} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
      <Toggle checked={!!f.reminder} onChange={(reminder) => set({ reminder })} label="Rappel à l’heure prévue" hint="Nécessite une heure et les rappels activés dans Paramètres." />
    </Sheet>
  )
}

export function TaskRow({ task, onEdit, showDate }: { task: Task; onEdit: (t: Task) => void; showDate?: boolean }) {
  const run = useAction()
  const overdue = !task.done && task.date && task.date < today()
  const subDone = task.subtasks.filter((s) => s.done).length
  return (
    <motion.div layout className="flex items-center gap-3 px-4 py-3">
      <motion.button
        whileTap={{ scale: 0.8 }}
        onClick={() => run(() => toggleTask(task.id))}
        aria-label={task.done ? 'Marquer comme non terminée' : 'Marquer comme terminée'}
        className={cx('grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 transition', task.done ? 'border-accent bg-accent text-accent-ink' : task.priority === 'critique' ? 'border-danger/70' : 'border-line')}
      >
        {task.done && <Check size={15} strokeWidth={3} />}
      </motion.button>
      <button className="min-w-0 flex-1 text-left" onClick={() => onEdit(task)}>
        <div className={cx('truncate text-[15px] font-medium', task.done && 'text-muted line-through')}>{task.title}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
          {!task.done && task.priority !== 'moyenne' && <PriorityBadge p={task.priority} />}
          {showDate && task.date && <span className={cx(overdue && 'text-danger')}>{fmtRelative(task.date)}</span>}
          {task.time && <span>{task.time}</span>}
          {task.recurrence !== 'none' && <Repeat size={12} />}
          {task.goalId && <Target size={12} className="text-accent" />}
          {task.subtasks.length > 0 && <span>{subDone}/{task.subtasks.length}</span>}
          {task.postponeCount >= 2 && <span>reportée {task.postponeCount}×</span>}
        </div>
      </button>
      {!task.done && (
        <button onClick={() => run(() => postponeTask(task.id, addDays(today(), 1)), 'Reportée à demain')} className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-card2 text-muted" aria-label="Reporter à demain" title="Reporter à demain">
          <ArrowRight size={16} />
        </button>
      )}
    </motion.div>
  )
}
