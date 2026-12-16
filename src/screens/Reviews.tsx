import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight, Check, ListPlus, ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react'
import { db, now } from '../db/db'
import type { MonthlyReview, WeeklyReview } from '../db/types'
import { addTask } from '../db/actions'
import { useDataSet, useToday } from '../app/hooks'
import { useRoute, navigate } from '../app/router'
import { Page, Card, Section, Button, Segmented, Field, Badge, useAction, cx } from '../components/ui'
import { addDays, startOfWeek, endOfWeek, isoWeek, fmtShort, monthKey, addMonths, fmtMonth, startOfMonth, endOfMonth } from '../lib/dates'
import { computePeriodStats, loadPeriodExtra, PERIOD_STAT_DEFS, type PeriodStats } from '../lib/periodStats'
import { SCORE_LABELS, type ScoreKey } from '../lib/analytics'
import { fmtDA } from '../lib/money'

const WEEK_Q = [
  { k: 'bien', q: 'Qu’est-ce qui a bien fonctionné cette semaine ?' },
  { k: 'mal', q: 'Qu’est-ce qui n’a pas fonctionné ?' },
  { k: 'appris', q: 'Qu’est-ce que j’ai appris ?' },
  { k: 'temps', q: 'Où ai-je perdu du temps ou de l’énergie ?' },
  { k: 'fierte', q: 'De quoi suis-je fier ?' },
  { k: 'ajuster', q: 'Que dois-je ajuster la semaine prochaine ?' },
]
const MONTH_Q = [
  { k: 'victoires', q: 'Mes plus grandes victoires du mois' },
  { k: 'difficultes', q: 'Mes difficultés et ce qu’elles m’ont appris' },
  { k: 'objectifs', q: 'Où en sont mes grandes ambitions ?' },
  { k: 'arreter', q: 'Ce que je dois arrêter' },
  { k: 'commencer', q: 'Ce que je dois commencer' },
  { k: 'continuer', q: 'Ce que je dois continuer' },
]

export function fmtStat(kind: string, v: number | null | undefined): string {
  if (v === null || v === undefined) return '—'
  if (kind === 'pct') return `${Math.round(v * 100)} %`
  if (kind === 'da') return fmtDA(v)
  if (kind === 'min') return v >= 60 ? `${Math.floor(v / 60)} h ${String(Math.round(v % 60)).padStart(2, '0')}` : `${Math.round(v)} min`
  if (kind === 'mood') return `${v.toFixed(1)} / 5`
  return String(Math.round(v * 10) / 10)
}

function usePeriodStats(from: string, to: string): PeriodStats | undefined {
  const ds = useDataSet()
  const extra = useLiveQuery(() => loadPeriodExtra())
  const t = useToday()
  return useMemo(() => (ds && extra ? computePeriodStats(ds, extra, from, to, t) : undefined), [ds, extra, from, to, t])
}

export default function Reviews() {
  const { query } = useRoute()
  const tab = (query.get('tab') as 'semaine' | 'mois' | 'comparer') || 'semaine'
  return (
    <Page backTo="/progress" eyebrow="Bilans" title="Bilans" subtitle="Prendre du recul pour mieux avancer.">
      <Segmented value={tab} onChange={(v) => navigate(`/reviews?tab=${v}`, true)} options={[{ value: 'semaine', label: 'Hebdomadaire' }, { value: 'mois', label: 'Mensuel' }, { value: 'comparer', label: 'Comparer' }]} />
      {tab === 'semaine' && <Weekly />}
      {tab === 'mois' && <Monthly />}
      {tab === 'comparer' && <Compare />}
    </Page>
  )
}

function StatsGrid({ stats, compare }: { stats?: PeriodStats; compare?: PeriodStats | Record<string, number | null> }) {
  if (!stats) return null
  const defs = PERIOD_STAT_DEFS.filter((d) => stats[d.key] !== null || (compare && compare[d.key] != null))
  if (!defs.length) return <Card className="text-[14px] text-muted">Aucune donnée sur cette période.</Card>
  return (
    <div className="grid grid-cols-2 gap-2">
      {defs.map((d) => {
        const v = stats[d.key]
        const c = compare?.[d.key]
        const diff = v != null && c != null ? v - c : null
        const good = diff !== null && diff !== 0 ? (d.better === 'up' ? diff > 0 : diff < 0) : null
        return (
          <div key={d.key} className="card p-3" title={d.definition}>
            <div className="text-[11.5px] text-muted">{d.label}</div>
            <div className="mt-0.5 text-[17px] font-semibold tabular">{fmtStat(d.kind, v)}</div>
            {compare && (
              <div className={cx('mt-0.5 flex items-center gap-0.5 text-[11.5px]', good === true ? 'text-accent' : good === false ? 'text-warn' : 'text-muted')}>
                {good === true ? <ArrowUpRight size={12} /> : good === false ? <ArrowDownRight size={12} /> : <Minus size={12} />} avant : {fmtStat(d.kind, c ?? null)}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

function PeriodNav({ label, onPrev, onNext, canNext }: { label: string; onPrev: () => void; onNext: () => void; canNext: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <button className="grid h-10 w-10 place-items-center rounded-full bg-card" onClick={onPrev} aria-label="Période précédente"><ChevronLeft size={19} /></button>
      <span className="font-semibold">{label.charAt(0).toUpperCase() + label.slice(1)}</span>
      <button className={cx('grid h-10 w-10 place-items-center rounded-full bg-card', !canNext && 'opacity-30')} disabled={!canNext} onClick={onNext} aria-label="Période suivante"><ChevronRight size={19} /></button>
    </div>
  )
}

function Priorities({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const v = [...value, '', '', ''].slice(0, 3)
  return <div className="space-y-2">{v.map((p, i) => <input key={i} className="field" placeholder={`Priorité ${i + 1}`} value={p} onChange={(e) => onChange(v.map((x, j) => (j === i ? e.target.value : x)))} />)}</div>
}

function Weekly() {
  const t = useToday()
  const run = useAction()
  const [ref, setRef] = useState(() => startOfWeek(t))
  const id = isoWeek(ref)
  const from = startOfWeek(ref)
  const to = endOfWeek(ref)
  const stats = usePeriodStats(from, to)
  const prevStats = usePeriodStats(addDays(from, -7), addDays(to, -7))
  const saved = useLiveQuery(() => db.weeklyReviews.get(id), [id])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [prio, setPrio] = useState<string[]>([])
  useEffect(() => { setAnswers(saved?.answers || {}); setPrio(saved?.priorities || []) }, [id, saved?.updatedAt]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => run(async () => {
    const ts = now()
    const r: WeeklyReview = { id, week: id, answers, priorities: prio.filter((p) => p.trim()), stats: stats || {}, createdAt: saved?.createdAt || ts, updatedAt: ts }
    await db.weeklyReviews.put(r)
  }, 'Bilan enregistré')
  const toTasks = () => run(async () => {
    const monday = addDays(to, 1)
    const ps = prio.filter((p) => p.trim())
    if (!ps.length) throw new Error('Ajoute au moins une priorité.')
    for (const p of ps) await addTask({ title: p.trim(), date: monday, priority: 'haute' })
  }, 'Priorités ajoutées au planning de lundi')
  return (
    <>
      <PeriodNav label={`Semaine du ${fmtShort(from)} au ${fmtShort(to)}`} onPrev={() => setRef(addDays(ref, -7))} onNext={() => setRef(addDays(ref, 7))} canNext={addDays(ref, 7) <= t} />
      {saved && <Badge tone="accent"><Check size={12} /> Bilan enregistré</Badge>}
      <Section title="Les chiffres de la semaine"><StatsGrid stats={stats} compare={prevStats} /></Section>
      {WEEK_Q.map((q) => (
        <Field key={q.k} label={q.q}><textarea className="field !min-h-[72px]" value={answers[q.k] || ''} onChange={(e) => setAnswers({ ...answers, [q.k]: e.target.value })} /></Field>
      ))}
      <Field label="Mes 3 priorités pour la semaine prochaine"><Priorities value={prio} onChange={setPrio} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="soft" onClick={toTasks}><ListPlus size={17} /> Planifier lundi</Button>
        <Button onClick={save}>Enregistrer</Button>
      </div>
    </>
  )
}

function Monthly() {
  const t = useToday()
  const run = useAction()
  const [m, setM] = useState(() => monthKey(t))
  const stats = usePeriodStats(startOfMonth(m), endOfMonth(m))
  const prevStats = usePeriodStats(startOfMonth(addMonths(m, -1)), endOfMonth(addMonths(m, -1)))
  const saved = useLiveQuery(() => db.monthlyReviews.get(m), [m])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [ratings, setRatings] = useState<Record<string, number>>({})
  const [prio, setPrio] = useState<string[]>([])
  useEffect(() => { setAnswers(saved?.answers || {}); setRatings(saved?.ratings || {}); setPrio(saved?.priorities || []) }, [m, saved?.updatedAt]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => run(async () => {
    const ts = now()
    const r: MonthlyReview = { id: m, month: m, answers, ratings, priorities: prio.filter((p) => p.trim()), stats: stats || {}, createdAt: saved?.createdAt || ts, updatedAt: ts }
    await db.monthlyReviews.put(r)
  }, 'Bilan mensuel enregistré')
  return (
    <>
      <PeriodNav label={fmtMonth(m)} onPrev={() => setM(addMonths(m, -1))} onNext={() => setM(addMonths(m, 1))} canNext={addMonths(m, 1) <= monthKey(t)} />
      {saved && <Badge tone="accent"><Check size={12} /> Bilan enregistré</Badge>}
      <Section title="Les chiffres du mois"><StatsGrid stats={stats} compare={prevStats} /></Section>
      <Section title="Mon auto-évaluation (1 à 10)">
        <Card className="space-y-3">
          {(Object.keys(SCORE_LABELS) as ScoreKey[]).map((k) => (
            <div key={k}>
              <div className="mb-1 flex justify-between text-[13.5px]"><span>{SCORE_LABELS[k]}</span><span className="font-semibold tabular">{ratings[k] ?? '—'}</span></div>
              <div className="flex gap-1">{Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <button key={n} aria-label={`${SCORE_LABELS[k]} ${n}`} onClick={() => { const r = { ...ratings }; if (r[k] === n) delete r[k]; else r[k] = n; setRatings(r) }} className={cx('h-7 flex-1 rounded-md', (ratings[k] || 0) >= n ? 'bg-accent' : 'bg-card2')} />)}</div>
            </div>
          ))}
        </Card>
      </Section>
      {MONTH_Q.map((q) => <Field key={q.k} label={q.q}><textarea className="field !min-h-[72px]" value={answers[q.k] || ''} onChange={(e) => setAnswers({ ...answers, [q.k]: e.target.value })} /></Field>)}
      <Field label="Mes 3 priorités pour le mois prochain"><Priorities value={prio} onChange={setPrio} /></Field>
      <Button className="w-full" onClick={save}>Enregistrer le bilan</Button>
    </>
  )
}

function Compare() {
  const t = useToday()
  const [a, setA] = useState(() => addMonths(monthKey(t), -1))
  const [b, setB] = useState(() => monthKey(t))
  const sa = usePeriodStats(startOfMonth(a), endOfMonth(a))
  const sb = usePeriodStats(startOfMonth(b), endOfMonth(b))
  const reviews = useLiveQuery(() => db.monthlyReviews.bulkGet([a, b]), [a, b])
  const months = Array.from({ length: 18 }, (_, i) => addMonths(monthKey(t), -i))
  const sel = (v: string, on: (v: string) => void) => <select className="field" value={v} onChange={(e) => on(e.target.value)}>{months.map((m) => <option key={m} value={m}>{fmtMonth(m)}</option>)}</select>
  const [ra, rb] = reviews || []
  return (
    <>
      <div className="grid grid-cols-2 gap-2">{sel(a, setA)}{sel(b, setB)}</div>
      {sa && sb && (
        <Card padded={false}>
          <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 gap-y-2.5 p-4 text-[13.5px]">
            <span className="text-[11.5px] text-muted uppercase">Mesure</span><span className="text-right text-[11.5px] text-muted uppercase">{fmtMonth(a).slice(0, 4)}.</span><span className="text-right text-[11.5px] text-muted uppercase">{fmtMonth(b).slice(0, 4)}.</span>
            {PERIOD_STAT_DEFS.filter((d) => sa[d.key] !== null || sb[d.key] !== null).map((d) => {
              const x = sa[d.key], y = sb[d.key]
              const good = x !== null && y !== null && x !== y ? (d.better === 'up' ? y > x : y < x) : null
              return [
                <span key={d.key}>{d.label}</span>,
                <span key={d.key + 'a'} className="text-right text-muted tabular">{fmtStat(d.kind, x)}</span>,
                <span key={d.key + 'b'} className={cx('text-right font-semibold tabular', good === true && 'text-accent', good === false && 'text-warn')}>{fmtStat(d.kind, y)}</span>,
              ]
            })}
          </div>
        </Card>
      )}
      {(ra || rb) && (
        <Section title="Auto-évaluation">
          <Card padded={false}>
            <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 gap-y-2 p-4 text-[13.5px]">
              {(Object.keys(SCORE_LABELS) as ScoreKey[]).map((k) => [
                <span key={k}>{SCORE_LABELS[k]}</span>,
                <span key={k + 'a'} className="text-right text-muted tabular">{ra?.ratings[k] ?? '—'}</span>,
                <span key={k + 'b'} className="text-right font-semibold tabular">{rb?.ratings[k] ?? '—'}</span>,
              ])}
            </div>
          </Card>
        </Section>
      )}
      <p className="text-[12px] text-muted">Les chiffres sont recalculés à partir de tes données. Un « — » signifie qu’aucune donnée n’existe pour ce mois.</p>
    </>
  )
}
