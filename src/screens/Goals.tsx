import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, ChevronRight, Check, Trash2, Pencil, Pause, Play, Archive, CalendarClock, Trophy, AlertOctagon, Minus } from 'lucide-react'
import { db, uid, now } from '../db/db'
import type { Goal, GoalLevel, Task } from '../db/types'
import { useRoute, navigate } from '../app/router'
import { useToday } from '../app/hooks'
import { Page, Card, Section, ProgressBar, Ring, Chips, Chip, Badge, Button, List, Empty, IconButton, Field, Sheet, NumberInput, useAction, useUI, cx } from '../components/ui'
import { PriorityBadge } from '../components/meta'
import { GoalSheet, currentPeriod } from '../components/GoalSheet'
import { TaskRow, TaskSheet } from '../components/TaskSheet'
import { computeAllProgress, CATEGORY_LABELS, CATEGORY_NUM, LEVEL_LABELS, STATUS_LABELS, GOAL_TYPE_LABELS, CHILD_LEVEL, PRIORITY_RANK } from '../lib/goals'
import { fmtDate, startOfWeek, endOfWeek, diffDays } from '../lib/dates'
import { setGoalCurrent, setGoalStatus, toggleMilestone, deleteGoal, logGoal } from '../db/actions'
import { fmtDA } from '../lib/money'

function useGoalData() {
  return useLiveQuery(async () => {
    const [goals, milestones, habitRecords] = await Promise.all([db.goals.toArray(), db.goalMilestones.toArray(), db.habitRecords.toArray()])
    return { goals, milestones, progress: computeAllProgress(goals, milestones, habitRecords) }
  })
}

export default function Goals() {
  const { parts } = useRoute()
  if (parts[1]) return <GoalDetail id={parts[1]} />
  return <GoalList />
}

function GoalList() {
  const data = useGoalData()
  const [cat, setCat] = useState<string>('all')
  const [status, setStatus] = useState<'active' | 'completed' | 'archived'>('active')
  const [adding, setAdding] = useState(false)
  if (!data) return null
  const ambitions = data.goals
    .filter((g) => g.level === 'ambition')
    .filter((g) => (status === 'active' ? ['active', 'paused', 'postponed'].includes(g.status) : g.status === status))
    .filter((g) => cat === 'all' || g.category === cat)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  const cats = [...new Set(data.goals.filter((g) => g.level === 'ambition').map((g) => g.category))].sort((a, b) => (CATEGORY_NUM[a] || '99').localeCompare(CATEGORY_NUM[b] || '99'))
  const grouped = cats.map((c) => ({ c, goals: ambitions.filter((g) => g.category === c) })).filter((x) => x.goals.length)
  const done = data.goals.filter((g) => g.level === 'ambition' && g.status === 'completed').length
  const total = data.goals.filter((g) => g.level === 'ambition' && g.status !== 'archived').length
  const critical = ambitions.filter((g) => g.critical && g.status !== 'completed')

  return (
    <Page
      eyebrow="Mes grandes ambitions"
      title="Objectifs 2027"
      subtitle={`${done} accomplis sur ${total} · Année → Trimestre → Mois → Semaine → Action`}
      actions={
        <IconButton label="Nouvel objectif" onClick={() => setAdding(true)} active>
          <Plus size={20} />
        </IconButton>
      }
    >
      <Chips>
        {(['active', 'completed', 'archived'] as const).map((s) => (
          <Chip key={s} active={status === s} onClick={() => setStatus(s)}>
            {s === 'active' ? 'En cours' : STATUS_LABELS[s]}
          </Chip>
        ))}
        <span className="mx-1 w-px shrink-0 bg-line" />
        <Chip active={cat === 'all'} onClick={() => setCat('all')}>
          Tous
        </Chip>
        {cats.map((c) => (
          <Chip key={c} active={cat === c} onClick={() => setCat(c)}>
            {CATEGORY_LABELS[c]}
          </Chip>
        ))}
      </Chips>

      {critical.map((g) => (
        <Card key={g.id} onClick={() => navigate('/goals/' + g.id)} className="!border-danger/40" >
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-danger/15 text-danger">
              <AlertOctagon size={20} />
            </span>
            <div className="flex-1">
              <div className="eyebrow !text-danger">Priorité critique</div>
              <div className="font-semibold">{g.title}</div>
            </div>
            <ChevronRight size={18} className="text-muted" />
          </div>
        </Card>
      ))}

      {grouped.length === 0 && <Empty title="Aucun objectif ici" text="Change de filtre ou crée un nouvel objectif." />}
      {grouped.map(({ c, goals }) => (
        <Section key={c} title={`${CATEGORY_NUM[c] ? CATEGORY_NUM[c] + ' — ' : ''}${CATEGORY_LABELS[c]}`}>
          <List>
            {goals.map((g) => (
              <GoalRow key={g.id} g={g} p={data.progress.get(g.id) ?? null} kids={data.goals.filter((x) => x.parentId === g.id).length} />
            ))}
          </List>
        </Section>
      ))}
      <GoalSheet open={adding} onClose={() => setAdding(false)} />
    </Page>
  )
}

function GoalRow({ g, p, kids }: { g: Goal; p: number | null; kids?: number }) {
  return (
    <button onClick={() => navigate('/goals/' + g.id)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left active:bg-card2">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className={cx('text-[15px] leading-snug font-medium', g.status === 'completed' && 'text-muted line-through')}>{g.title}</span>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <ProgressBar value={p} className="flex-1" />
          <span className="w-12 text-right text-[12px] text-muted tabular">{p === null ? '—' : `${Math.round(p * 100)} %`}</span>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {g.priority === 'critique' && <PriorityBadge p={g.priority} />}
          {g.status === 'paused' && <Badge>En pause</Badge>}
          {g.status === 'postponed' && <Badge tone="warn">Reporté</Badge>}
          {p === null && <span className="text-[11.5px] text-muted">Mesure à définir</span>}
          {!!kids && <span className="text-[11.5px] text-muted">{kids} sous-objectif{kids > 1 ? 's' : ''}</span>}
        </div>
      </div>
      <ChevronRight size={18} className="shrink-0 text-muted" />
    </button>
  )
}

function GoalDetail({ id }: { id: string }) {
  const t = useToday()
  const data = useGoalData()
  const tasks = useLiveQuery(() => db.tasks.where('goalId').equals(id).toArray(), [id]) || []
  const logs = useLiveQuery(() => db.goalLogs.where('goalId').equals(id).reverse().sortBy('createdAt'), [id]) || []
  const habits = useLiveQuery(() => db.habits.toArray(), []) || []
  const run = useAction()
  const { confirm } = useUI()
  const [edit, setEdit] = useState(false)
  const [childLevel, setChildLevel] = useState<GoalLevel | null>(null)
  const [taskSheet, setTaskSheet] = useState<{ task?: Task } | null>(null)
  const [postpone, setPostpone] = useState(false)
  const [ms, setMs] = useState('')
  const [notes, setNotes] = useState<string | null>(null)
  const [val, setVal] = useState<number | undefined>()

  const g = data?.goals.find((x) => x.id === id)
  const chain = useMemo(() => {
    const out: Goal[] = []
    let cur = g
    while (cur?.parentId && data) {
      const parent = data.goals.find((x) => x.id === cur!.parentId)
      if (!parent) break
      out.unshift(parent)
      cur = parent
    }
    return out
  }, [g, data])

  if (!data) return null
  if (!g) return <Page title="Objectif introuvable" backTo="/goals">{null}</Page>

  const p = data.progress.get(g.id) ?? null
  const milestones = data.milestones.filter((m) => m.goalId === g.id).sort((a, b) => a.order - b.order)
  const children = data.goals.filter((x) => x.parentId === g.id).sort((a, b) => (a.period || '').localeCompare(b.period || '') || (a.order ?? 0) - (b.order ?? 0))
  const childLv = CHILD_LEVEL[g.level]
  const ws = startOfWeek(t)
  const we = endOfWeek(t)
  const descendants = (root: string): Goal[] => data.goals.filter((x) => x.parentId === root).flatMap((x) => [x, ...descendants(x.id)])
  const allDesc = descendants(g.id)
  const thisWeekGoals = allDesc.filter((x) => x.level === 'week' && x.period === currentPeriod('week', t))
  const weekTasks = tasks.filter((x) => x.date && x.date >= ws && x.date <= we)
  const openTasks = tasks.filter((x) => !x.done).sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority])
  const doneTasks = tasks.filter((x) => x.done)
  const daysLeft = g.deadline ? diffDays(t, g.deadline) : null
  const measurable = g.type === 'numeric' || g.type === 'financial' || g.type === 'time'
  const fmtVal = (v?: number) => (g.type === 'financial' ? fmtDA(v || 0) : `${v ?? 0}${g.unit ? ' ' + g.unit : g.type === 'time' ? ' h' : ''}`)

  const addMilestone = async () => {
    if (!ms.trim()) return
    await run(async () => {
      await db.goalMilestones.add({ id: uid(), goalId: g.id, title: ms.trim(), done: false, order: milestones.length })
      await logGoal(g.id, 'note', `Jalon ajouté : ${ms.trim()}`)
    })
    setMs('')
  }

  return (
    <Page
      backTo="/goals"
      eyebrow={`${LEVEL_LABELS[g.level]} · ${CATEGORY_LABELS[g.category]}`}
      title={g.title}
      subtitle={g.description || undefined}
      actions={
        <IconButton label="Modifier" onClick={() => setEdit(true)}>
          <Pencil size={17} />
        </IconButton>
      }
    >
      {chain.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 text-[12.5px] text-muted">
          {chain.map((c) => (
            <button key={c.id} onClick={() => navigate('/goals/' + c.id)} className="flex items-center gap-1 underline-offset-2 hover:underline">
              {c.title.length > 32 ? c.title.slice(0, 30) + '…' : c.title} <ChevronRight size={12} />
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        <PriorityBadge p={g.priority} />
        <Badge tone={g.status === 'completed' ? 'accent' : g.status === 'postponed' ? 'warn' : 'muted'}>{STATUS_LABELS[g.status]}</Badge>
        <Badge>{GOAL_TYPE_LABELS[g.type]}</Badge>
        {g.deadline && <Badge tone={daysLeft !== null && daysLeft < 0 && g.status !== 'completed' ? 'danger' : 'muted'}>Échéance {fmtDate(g.deadline)}</Badge>}
      </div>

      <Card>
        <div className="flex items-center gap-4">
          <Ring value={p} size={88} stroke={8}>
            <span className="text-[19px] font-bold tabular">{p === null ? '—' : `${Math.round(p * 100)}%`}</span>
          </Ring>
          <div className="flex-1">
            {measurable && g.target ? (
              <>
                <div className="text-[13px] text-muted">Actuel / cible</div>
                <div className="text-[19px] font-bold tabular">
                  {fmtVal(g.current)} <span className="text-muted">/ {fmtVal(g.target)}</span>
                </div>
                {g.seedKey && ['hizb20', 'tabac', 'clean', 'livres', 'espagnol'].includes(g.seedKey) && <div className="mt-1 text-[12px] text-muted">Mis à jour automatiquement depuis le module associé.</div>}
              </>
            ) : g.type === 'milestone' ? (
              <div className="text-[14px] text-muted">{milestones.length ? `${milestones.filter((m) => m.done).length} jalon(s) sur ${milestones.length}` : children.length ? 'Progression = moyenne des sous-objectifs.' : 'Ajoute des jalons ou des sous-objectifs pour mesurer ta progression.'}</div>
            ) : g.type === 'habit' ? (
              <div className="text-[14px] text-muted">Habitude liée : {habits.find((h) => h.id === g.linkedHabitId)?.name || '—'} · cible {g.target} jours</div>
            ) : (
              <div className="text-[14px] text-muted">Objectif oui / non : marque-le comme accompli lorsqu’il est atteint.</div>
            )}
            {daysLeft !== null && g.status !== 'completed' && <div className="mt-1 text-[12.5px] text-muted">{daysLeft >= 0 ? `${daysLeft} jours restants` : `Échéance dépassée de ${-daysLeft} jours`}</div>}
          </div>
        </div>
        {measurable && g.target && !(g.seedKey && ['hizb20', 'tabac', 'clean', 'livres', 'espagnol'].includes(g.seedKey)) && (
          <div className="mt-4 flex gap-2">
            <Button variant="outline" size="md" onClick={() => run(() => setGoalCurrent(g, Math.max(0, (g.current || 0) - 1)))} aria-label="Moins un">
              <Minus size={16} />
            </Button>
            <NumberInput value={val} onChange={setVal} placeholder={`Nouvelle valeur (${g.current || 0})`} />
            <Button
              onClick={async () => {
                if (val === undefined) return run(() => setGoalCurrent(g, (g.current || 0) + 1))
                await run(() => setGoalCurrent(g, val), 'Progression enregistrée')
                setVal(undefined)
              }}
            >
              {val === undefined ? '+1' : 'OK'}
            </Button>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-2">
        {g.status !== 'completed' ? (
          <Button
            variant="soft"
            onClick={async () => {
              if (await confirm({ title: 'Marquer comme accompli ?', text: 'Bravo ! Cette ambition sera comptée comme atteinte.', confirm: 'Accompli' })) await run(() => setGoalStatus(g, 'completed'), 'Objectif accompli 🎉')
            }}
          >
            <Trophy size={16} /> Accompli
          </Button>
        ) : (
          <Button variant="outline" onClick={() => run(() => setGoalStatus(g, 'active'), 'Objectif rouvert')}>
            Rouvrir
          </Button>
        )}
        {g.status === 'paused' ? (
          <Button variant="outline" onClick={() => run(() => setGoalStatus(g, 'active'))}>
            <Play size={16} /> Reprendre
          </Button>
        ) : (
          <Button variant="outline" onClick={() => run(() => setGoalStatus(g, 'paused'), 'Objectif en pause')}>
            <Pause size={16} /> Pause
          </Button>
        )}
        <Button variant="outline" onClick={() => setPostpone(true)}>
          <CalendarClock size={16} /> Reporter
        </Button>
        <Button variant="outline" onClick={() => run(() => setGoalStatus(g, g.status === 'archived' ? 'active' : 'archived'), g.status === 'archived' ? 'Désarchivé' : 'Archivé')}>
          <Archive size={16} /> {g.status === 'archived' ? 'Désarchiver' : 'Archiver'}
        </Button>
      </div>

      {(g.type === 'milestone' || milestones.length > 0) && (
        <Section title="Jalons">
          <List>
            {milestones.map((m) => (
              <div key={m.id} className="flex items-center gap-3 px-4 py-3">
                <button onClick={() => run(() => toggleMilestone(m.id))} className={cx('grid h-7 w-7 shrink-0 place-items-center rounded-full border-2', m.done ? 'border-accent bg-accent text-accent-ink' : 'border-line')} aria-label="Basculer le jalon">
                  {m.done && <Check size={15} strokeWidth={3} />}
                </button>
                <span className={cx('flex-1 text-[15px]', m.done && 'text-muted line-through')}>{m.title}</span>
                <button
                  className="text-muted"
                  aria-label="Supprimer le jalon"
                  onClick={async () => {
                    if (await confirm({ title: 'Supprimer ce jalon ?', text: m.title, danger: true, confirm: 'Supprimer' })) await run(() => db.goalMilestones.delete(m.id))
                  }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
            <div className="flex gap-2 p-3">
              <input className="field" placeholder="Nouveau jalon" value={ms} onChange={(e) => setMs(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addMilestone()} />
              <Button variant="soft" onClick={addMilestone}>
                <Plus size={18} />
              </Button>
            </div>
          </List>
        </Section>
      )}

      {(g.level === 'ambition' || g.level === 'year' || g.level === 'quarter' || g.level === 'month') && (
        <Section title="Cette semaine">
          <Card>
            {thisWeekGoals.length === 0 && weekTasks.length === 0 ? (
              <p className="text-[14px] text-muted">Rien de planifié cette semaine pour cet objectif. Ajoute un objectif hebdomadaire ou une action datée.</p>
            ) : (
              <div className="space-y-2">
                {thisWeekGoals.map((w) => (
                  <button key={w.id} onClick={() => navigate('/goals/' + w.id)} className="flex w-full items-center justify-between text-left text-[14px]">
                    <span>🎯 {w.title}</span>
                    <span className="text-muted tabular">{data.progress.get(w.id) === null ? '—' : `${Math.round((data.progress.get(w.id) || 0) * 100)} %`}</span>
                  </button>
                ))}
                {weekTasks.map((x) => (
                  <div key={x.id} className={cx('text-[14px]', x.done && 'text-muted line-through')}>
                    {x.done ? '✓' : '○'} {x.title} <span className="text-muted">· {fmtDate(x.date)}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </Section>
      )}

      {childLv && (
        <Section
          title={`Découpage · ${LEVEL_LABELS[childLv]}`}
          action={
            <button className="flex items-center gap-1 text-[13px] font-semibold text-accent" onClick={() => setChildLevel(childLv)}>
              <Plus size={15} /> Ajouter
            </button>
          }
        >
          {children.length ? (
            <List>
              {children.map((c) => (
                <GoalRow key={c.id} g={c} p={data.progress.get(c.id) ?? null} kids={data.goals.filter((x) => x.parentId === c.id).length} />
              ))}
            </List>
          ) : (
            <Empty title="Aucun sous-objectif" text={`Découpe cet objectif : ${LEVEL_LABELS[childLv].toLowerCase()}.`} action={<Button size="sm" onClick={() => setChildLevel(childLv)}>Ajouter</Button>} />
          )}
        </Section>
      )}

      <Section
        title={`Actions quotidiennes · ${openTasks.length} à faire`}
        action={
          <button className="flex items-center gap-1 text-[13px] font-semibold text-accent" onClick={() => setTaskSheet({})}>
            <Plus size={15} /> Action
          </button>
        }
      >
        {openTasks.length ? (
          <List>
            {openTasks.map((x) => (
              <TaskRow key={x.id} task={x} onEdit={(task) => setTaskSheet({ task })} showDate />
            ))}
          </List>
        ) : (
          <p className="px-1 text-[14px] text-muted">Aucune action en attente. Quelle petite action peux-tu réaliser aujourd’hui ?</p>
        )}
        {doneTasks.length > 0 && <p className="px-1 text-[12.5px] text-muted">{doneTasks.length} action(s) terminée(s) au total.</p>}
      </Section>

      <Section title="Notes">
        <textarea
          className="field !min-h-[110px]"
          placeholder="Tes réflexions, ressources, idées…"
          value={notes ?? g.notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => {
            if (notes !== null && notes !== g.notes) void run(() => db.goals.update(g.id, { notes, updatedAt: now() }), 'Notes enregistrées')
          }}
        />
      </Section>

      <Section title="Historique">
        {logs.length ? (
          <List>
            {logs.slice(0, 30).map((l) => (
              <div key={l.id} className="flex justify-between gap-3 px-4 py-2.5 text-[13.5px]">
                <span>{l.text}</span>
                <span className="shrink-0 text-muted">{fmtDate(l.date)}</span>
              </div>
            ))}
          </List>
        ) : (
          <p className="px-1 text-[14px] text-muted">Aucun historique pour l’instant.</p>
        )}
      </Section>

      <Button
        variant="danger"
        className="w-full"
        onClick={async () => {
          const n = allDesc.length
          if (await confirm({ title: 'Supprimer cet objectif ?', text: `${n ? `Ses ${n} sous-objectif(s) seront aussi supprimés. ` : ''}Les tâches liées seront conservées.`, confirm: 'Supprimer', danger: true })) {
            await run(() => deleteGoal(g.id), 'Objectif supprimé')
            navigate(g.parentId ? '/goals/' + g.parentId : '/goals', true)
          }
        }}
      >
        <Trash2 size={16} /> Supprimer l’objectif
      </Button>

      <GoalSheet open={edit} onClose={() => setEdit(false)} goal={g} />
      <GoalSheet open={!!childLevel} onClose={() => setChildLevel(null)} parent={g} level={childLevel || undefined} />
      <TaskSheet open={!!taskSheet} onClose={() => setTaskSheet(null)} task={taskSheet?.task} defaults={{ goalId: g.id, category: g.category, priority: g.priority }} />
      <PostponeSheet open={postpone} onClose={() => setPostpone(false)} goal={g} />
    </Page>
  )
}

function PostponeSheet({ open, onClose, goal }: { open: boolean; onClose: () => void; goal: Goal }) {
  const run = useAction()
  const [d, setD] = useState(goal.deadline || '')
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Reporter l’objectif"
      footer={
        <Button
          className="w-full"
          onClick={async () => {
            const ok = await run(async () => {
              if (!d) throw new Error('Choisis une nouvelle échéance.')
              await db.goals.update(goal.id, { deadline: d, status: 'postponed', updatedAt: now() })
              await logGoal(goal.id, 'status', `Reporté au ${fmtDate(d)}`)
            }, 'Objectif reporté')
            if (ok) onClose()
          }}
        >
          Reporter
        </Button>
      }
    >
      <Field label="Nouvelle échéance">
        <input className="field" type="date" value={d} onChange={(e) => setD(e.target.value)} />
      </Field>
      <p className="text-[13px] text-muted">Reporter n’est pas échouer. Ajuste ton plan et continue d’avancer.</p>
    </Sheet>
  )
}
