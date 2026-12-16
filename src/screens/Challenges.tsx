import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Search, Flag, Award, Pencil, Trash2, ShieldAlert, Check } from 'lucide-react'
import { db, uid, now } from '../db/db'
import type { Challenge, ChallengeKind, Category } from '../db/types'
import { useRoute, navigate } from '../app/router'
import { useToday } from '../app/hooks'
import { Page, Card, Section, Stat, Button, IconButton, Chips, Chip, Badge, ProgressBar, Empty, Sheet, Field, NumberInput, Segmented, DayStatusButton, Ring, List, useAction, useUI } from '../components/ui'
import { CategorySelect } from '../components/meta'
import { challengeProgress, currentAttemptRecords, CHALLENGE_GROUPS, CHALLENGE_STATUS_LABELS } from '../lib/challenges'
import { startChallenge, setChallengeDay, nextStatus } from '../db/actions'
import { addDays, daysBetween, fmtDate, fmtShort, today as todayISO } from '../lib/dates'

export default function Challenges() {
  const { parts } = useRoute()
  if (parts[1]) return <ChallengeDetail id={parts[1]} />
  return <Library />
}

function Library() {
  const t = useToday()
  const all = useLiveQuery(() => db.challenges.toArray()) || []
  const recs = useLiveQuery(() => db.challengeRecords.toArray()) || []
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('all')
  const [status, setStatus] = useState<'active' | 'library' | 'completed' | 'all'>('active')
  const [create, setCreate] = useState(false)
  const filtered = all
    .filter((c) => status === 'all' || (status === 'active' ? c.status === 'active' || c.status === 'scheduled' : status === 'library' ? c.status === 'library' || c.status === 'abandoned' : c.status === status))
    .filter((c) => group === 'all' || c.group === group)
    .filter((c) => !q.trim() || (c.title + c.description).toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (a.status === 'active' ? 0 : 1) - (b.status === 'active' ? 0 : 1) || (a.plannedStart || '').localeCompare(b.plannedStart || ''))
  const active = all.filter((c) => c.status === 'active').length
  const done = all.filter((c) => c.status === 'completed').length
  return (
    <Page backTo="/more" eyebrow="Défis 2027" title="Centre des défis" subtitle="Choisis tes défis et étale-les sur l’année. Pas tout en même temps." actions={<IconButton label="Créer un défi" onClick={() => setCreate(true)} active><Plus size={20} /></IconButton>}>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="En cours" value={active} />
        <Stat label="Planifiés" value={all.filter((c) => c.status === 'scheduled').length} />
        <Stat label="Accomplis" value={`${done}/${all.length}`} accent />
      </div>
      {active > 4 && <Card className="!border-warn/40"><p className="text-[13.5px]">Tu as {active} défis actifs en parallèle. Pour durer, mieux vaut 2 à 4 défis à la fois.</p></Card>}
      <Segmented value={status} onChange={setStatus} options={[{ value: 'active', label: 'En cours' }, { value: 'library', label: 'Bibliothèque' }, { value: 'completed', label: 'Accomplis' }, { value: 'all', label: 'Tous' }]} />
      <div className="relative">
        <Search size={17} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
        <input className="field !pl-10" placeholder="Rechercher un défi" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Chips>
        <Chip active={group === 'all'} onClick={() => setGroup('all')}>Toutes catégories</Chip>
        {Object.entries(CHALLENGE_GROUPS).map(([k, v]) => <Chip key={k} active={group === k} onClick={() => setGroup(k)}>{v}</Chip>)}
      </Chips>
      {filtered.length === 0 ? (
        <Empty icon={<Flag size={22} />} title={status === 'active' ? 'Aucun défi en cours' : 'Aucun défi'} text={status === 'active' ? 'Ouvre la bibliothèque et lance ton premier défi.' : 'Change les filtres.'} action={status === 'active' && <Button size="sm" onClick={() => setStatus('library')}>Voir la bibliothèque</Button>} />
      ) : (
        <List>
          {filtered.map((c) => {
            const p = challengeProgress(c, recs, t)
            return (
              <button key={c.id} onClick={() => navigate('/challenges/' + c.id)} className="block w-full px-4 py-3.5 text-left active:bg-card2">
                <div className="flex items-start gap-2">
                  <span className="flex-1 text-[14.5px] leading-snug font-medium">{c.title}</span>
                  {c.status !== 'library' && <Badge tone={c.status === 'completed' ? 'accent' : c.status === 'active' ? 'info' : c.status === 'scheduled' ? 'warn' : 'muted'}>{c.status === 'completed' ? <Award size={11} /> : null}{CHALLENGE_STATUS_LABELS[c.status]}</Badge>}
                </div>
                <div className="mt-1 text-[12px] text-muted">{CHALLENGE_GROUPS[c.group] || c.group} · {c.kind === 'daily' ? `${c.durationDays} jours` : c.kind === 'count' ? `${c.countTarget} ${c.unit}` : 'Expérience unique'}{c.status === 'scheduled' && c.startDate ? ` · début le ${fmtDate(c.startDate)}` : ''}</div>
                {(c.status === 'active' || c.status === 'completed') && c.kind !== 'oneoff' && <div className="mt-2 flex items-center gap-2"><ProgressBar value={p.progress} className="flex-1" /><span className="text-[12px] text-muted tabular">{Math.round(p.progress * 100)} %</span></div>}
              </button>
            )
          })}
        </List>
      )}
      <ChallengeSheet open={create} onClose={() => setCreate(false)} />
    </Page>
  )
}

function ChallengeDetail({ id }: { id: string }) {
  const t = useToday()
  const run = useAction()
  const { confirm } = useUI()
  const c = useLiveQuery(() => db.challenges.get(id), [id])
  const recs = useLiveQuery(() => db.challengeRecords.where('challengeId').equals(id).toArray(), [id]) || []
  const [edit, setEdit] = useState(false)
  const [start, setStart] = useState(false)
  const [notes, setNotes] = useState<string | null>(null)
  const [count, setCount] = useState<number | undefined>(1)
  if (c === undefined) return null
  if (!c) return <Page title="Défi introuvable" backTo="/challenges">{null}</Page>
  const p = challengeProgress(c, recs, t)
  const cur = currentAttemptRecords(c, recs)
  const map = new Map(cur.map((r) => [r.date, r]))
  const days = c.startDate && c.kind === 'daily' ? daysBetween(c.startDate, addDays(c.startDate, c.durationDays - 1)) : []
  const running = c.status === 'active'
  const history = [...recs].sort((a, b) => b.date.localeCompare(a.date))

  return (
    <Page backTo="/challenges" eyebrow={CHALLENGE_GROUPS[c.group] || 'Défi'} title={c.title} actions={<IconButton label="Modifier" onClick={() => setEdit(true)}><Pencil size={17} /></IconButton>}>
      <div className="flex flex-wrap gap-1.5">
        <Badge tone={c.status === 'completed' ? 'accent' : c.status === 'active' ? 'info' : 'muted'}>{CHALLENGE_STATUS_LABELS[c.status]}</Badge>
        <Badge>{c.kind === 'daily' ? `${c.durationDays} jours` : c.kind === 'count' ? `Objectif : ${c.countTarget} ${c.unit}` : 'Expérience unique'}</Badge>
        {c.attempts > 1 && <Badge>Tentative n° {c.attempts}</Badge>}
      </div>
      {c.description !== c.title && <p className="text-[14.5px] text-muted">{c.description}</p>}
      {c.target && <Card className="!py-3"><span className="text-[13px] text-muted">Cible : </span><span className="text-[14px]">{c.target}</span></Card>}
      {c.safetyNote && <Card className="!border-warn/40"><div className="flex gap-3 text-[13.5px]"><ShieldAlert size={18} className="shrink-0 text-warn" />{c.safetyNote}</div></Card>}

      {c.status === 'completed' && (
        <Card className="text-center">
          <div className="mx-auto mb-2 grid h-16 w-16 place-items-center rounded-full bg-accent text-accent-ink"><Award size={30} /></div>
          <div className="font-bold">Défi accompli</div>
          <div className="text-[13px] text-muted">le {c.completedAt ? new Date(c.completedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}</div>
        </Card>
      )}

      {(c.status === 'library' || c.status === 'abandoned' || c.status === 'completed') && (
        <Button size="lg" className="w-full" onClick={() => setStart(true)}>{c.status === 'library' ? 'Lancer ou planifier ce défi' : 'Recommencer (nouvelle tentative)'}</Button>
      )}
      {c.status === 'scheduled' && (
        <Card>
          <div className="flex items-center justify-between gap-3 text-[14px]"><span>Planifié pour le <b>{fmtDate(c.startDate)}</b></span><Button size="sm" variant="outline" onClick={() => setStart(true)}>Changer</Button></div>
        </Card>
      )}

      {running && c.kind !== 'oneoff' && (
        <Card>
          <div className="flex items-center gap-4">
            <Ring value={p.progress} size={92} stroke={8}><span className="text-lg font-bold tabular">{Math.round(p.progress * 100)}%</span></Ring>
            <div className="flex-1 space-y-0.5 text-[13.5px]">
              {c.kind === 'daily' ? (
                <>
                  <div>Jour <b>{Math.min(p.dayIndex || 0, c.durationDays)}</b> / {c.durationDays}</div>
                  <div>Réussis : <b>{p.doneDays}</b> / {c.requiredDays}</div>
                  <div>Série : <b>{p.streak}</b> jour(s)</div>
                  {p.remainingDays !== null && <div className="text-muted">{p.remainingDays} jour(s) restants</div>}
                </>
              ) : (
                <div>{p.doneDays} / {c.countTarget} {c.unit}</div>
              )}
            </div>
          </div>
        </Card>
      )}

      {running && c.kind === 'daily' && (
        <Section title="Suivi quotidien">
          <Card>
            <div className="grid grid-cols-7 gap-1.5">
              {days.map((d, i) => {
                const r = map.get(d)
                return (
                  <div key={d} className="flex flex-col items-center gap-0.5">
                    <span className="text-[9.5px] text-muted">{i + 1}</span>
                    {d <= t ? <DayStatusButton size={30} status={r?.status} onClick={() => run(() => setChallengeDay(c, d, nextStatus(r?.status)))} label={`Jour ${i + 1}`} /> : <span className="grid h-[30px] w-[30px] place-items-center rounded-full border border-dashed border-line text-[10px] text-muted">{fmtShort(d).split(' ')[0]}</span>}
                  </div>
                )
              })}
            </div>
            {p.dayIndex !== null && p.dayIndex > c.durationDays && !p.shouldComplete && <p className="mt-3 text-[13px] text-muted">La durée prévue est écoulée. Tu peux encore renseigner les jours passés, prolonger la durée (Modifier) ou recommencer.</p>}
          </Card>
        </Section>
      )}

      {running && c.kind === 'count' && (
        <Card>
          <div className="flex gap-2">
            <NumberInput value={count} onChange={setCount} min={1} step="1" />
            <Button onClick={async () => { const existing = map.get(t); await run(() => setChallengeDay(c, t, 'done', (existing?.status === 'done' ? existing.value || 1 : 0) + (count || 1)), 'Ajouté'); setCount(1) }}><Plus size={16} /> {c.unit}</Button>
          </div>
          <p className="mt-2 text-[12.5px] text-muted">Ajoute ce que tu as accompli aujourd’hui (ex. 1 jour de jeûne, 2 épisodes).</p>
        </Card>
      )}

      {running && c.kind === 'oneoff' && (
        <Button size="lg" className="w-full" onClick={() => run(async () => { await db.challenges.update(c.id, { status: 'completed', completedAt: now(), updatedAt: now() }); await db.challengeRecords.add({ id: uid(), challengeId: c.id, date: t, status: 'done', attempt: c.attempts, updatedAt: now() }) }, 'Expérience accomplie 🎉')}>
          <Check size={18} /> C’est fait !
        </Button>
      )}

      <Section title="Notes personnelles">
        <textarea className="field" placeholder="Ressenti, apprentissages, difficultés…" value={notes ?? c.notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== null && notes !== c.notes && run(() => db.challenges.update(c.id, { notes, updatedAt: now() }), 'Notes enregistrées')} />
      </Section>

      {history.length > 0 && (
        <Section title="Historique">
          <List>
            {history.slice(0, 30).map((r) => (
              <div key={r.id} className="flex justify-between px-4 py-2.5 text-[13.5px]">
                <span>{fmtDate(r.date)}{c.attempts > 1 ? ` · tentative ${r.attempt}` : ''}</span>
                <span className={r.status === 'done' ? 'text-accent' : r.status === 'missed' ? 'text-danger' : 'text-muted'}>{r.status === 'done' ? (r.value ? `+${r.value}` : 'Réussi') : r.status === 'missed' ? 'Manqué' : 'Non applicable'}</span>
              </div>
            ))}
          </List>
        </Section>
      )}

      {running && <Button variant="outline" className="w-full" onClick={async () => { if (await confirm({ title: 'Interrompre ce défi ?', text: 'L’historique est conservé. Tu pourras recommencer plus tard.', confirm: 'Interrompre' })) await run(() => db.challenges.update(c.id, { status: 'abandoned', updatedAt: now() }), 'Défi interrompu') }}>Interrompre</Button>}
      {c.status === 'scheduled' && <Button variant="outline" className="w-full" onClick={() => run(() => db.challenges.update(c.id, { status: 'library', startDate: undefined, plannedStart: undefined, updatedAt: now() }), 'Planification annulée')}>Annuler la planification</Button>}
      {c.custom && <Button variant="danger" className="w-full" onClick={async () => { if (await confirm({ title: 'Supprimer ce défi ?', danger: true, confirm: 'Supprimer' })) { await run(async () => { await db.challengeRecords.where('challengeId').equals(c.id).delete(); await db.challenges.delete(c.id) }); navigate('/challenges', true) } }}><Trash2 size={16} /> Supprimer</Button>}

      <ChallengeSheet open={edit} onClose={() => setEdit(false)} challenge={c} />
      <StartSheet open={start} onClose={() => setStart(false)} c={c} />
    </Page>
  )
}

function StartSheet({ open, onClose, c }: { open: boolean; onClose: () => void; c: Challenge }) {
  const run = useAction()
  const [d, setD] = useState(todayISO())
  useEffect(() => { if (open) setD(c.status === 'scheduled' && c.startDate ? c.startDate : todayISO()) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open={open} onClose={onClose} title="Planifier le défi" footer={<Button className="w-full" onClick={async () => (await run(() => startChallenge(c, d), d > todayISO() ? 'Défi planifié' : 'Défi lancé 💪')) && onClose()}>{d > todayISO() ? 'Planifier' : 'Lancer aujourd’hui'}</Button>}>
      <Field label="Date de début" hint="Choisis une date future pour étaler tes défis dans l’année : il s’activera automatiquement."><input className="field" type="date" value={d} onChange={(e) => setD(e.target.value)} /></Field>
      {c.kind === 'daily' && <p className="text-[13px] text-muted">Fin prévue : {fmtDate(addDays(d, c.durationDays - 1))}</p>}
    </Sheet>
  )
}

function ChallengeSheet({ open, onClose, challenge }: { open: boolean; onClose: () => void; challenge?: Challenge }) {
  const run = useAction()
  const [f, setF] = useState<Partial<Challenge>>({})
  useEffect(() => { if (open) setF(challenge ? { ...challenge } : { title: '', description: '', group: 'perso', category: 'developpement', kind: 'daily', durationDays: 30, requiredDays: 30, countTarget: 10, unit: 'fois', target: '' }) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    const ok = await run(async () => {
      if (!f.title?.trim()) throw new Error('Donne un titre au défi.')
      if (f.kind === 'daily' && (!f.durationDays || f.durationDays < 1)) throw new Error('Durée invalide.')
      const t = now()
      const data = { ...f, title: f.title.trim(), description: f.description || f.title.trim(), requiredDays: Math.min(f.requiredDays || f.durationDays || 1, f.durationDays || 1), updatedAt: t }
      if (challenge) await db.challenges.update(challenge.id, data)
      else await db.challenges.add({ ...(data as Challenge), id: uid(), status: 'library', notes: '', custom: true, attempts: 1, createdAt: t })
    }, challenge ? 'Défi modifié' : 'Défi créé')
    if (ok) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={challenge ? 'Modifier le défi' : 'Nouveau défi'} footer={<Button className="w-full" onClick={save}>Enregistrer</Button>}>
      <input className="field font-medium" placeholder="Titre du défi" value={f.title || ''} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <textarea className="field" placeholder="Description" value={f.description || ''} onChange={(e) => setF({ ...f, description: e.target.value })} />
      <Field label="Type"><Segmented value={(f.kind || 'daily') as ChallengeKind} onChange={(kind) => setF({ ...f, kind })} options={[{ value: 'daily', label: 'Quotidien' }, { value: 'count', label: 'Compteur' }, { value: 'oneoff', label: 'Unique' }]} /></Field>
      {f.kind === 'daily' && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Durée (jours)"><NumberInput value={f.durationDays} onChange={(v) => setF({ ...f, durationDays: v })} min={1} step="1" /></Field>
          <Field label="Jours réussis requis"><NumberInput value={f.requiredDays} onChange={(v) => setF({ ...f, requiredDays: v })} min={1} step="1" /></Field>
        </div>
      )}
      {f.kind === 'count' && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Objectif"><NumberInput value={f.countTarget} onChange={(v) => setF({ ...f, countTarget: v })} min={1} step="1" /></Field>
          <Field label="Unité"><input className="field" value={f.unit || ''} onChange={(e) => setF({ ...f, unit: e.target.value })} /></Field>
        </div>
      )}
      <Field label="Cible / niveau (ajustable)" hint="Adapte toujours la difficulté à ton niveau actuel."><input className="field" value={f.target || ''} onChange={(e) => setF({ ...f, target: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Catégorie"><CategorySelect value={(f.category as Category) || 'developpement'} onChange={(category) => setF({ ...f, category })} /></Field>
        <Field label="Groupe"><select className="field" value={f.group} onChange={(e) => setF({ ...f, group: e.target.value })}>{Object.entries(CHALLENGE_GROUPS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
      </div>
    </Sheet>
  )
}

