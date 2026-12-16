import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Printer, Download, Trophy, Award } from 'lucide-react'
import { db } from '../db/db'
import { useDataSet, useKVState, useToday } from '../app/hooks'
import { Page, Card, Section, Button, ProgressBar, Field, useAction, cx } from '../components/ui'
import { CategoryIcon } from '../components/meta'
import { YEAR, yearInfo, fmtDate } from '../lib/dates'
import { computeAllProgress, CATEGORY_LABELS } from '../lib/goals'
import { computeScores, SCORE_LABELS, type ScoreKey } from '../lib/analytics'
import { computePeriodStats, loadPeriodExtra, PERIOD_STAT_DEFS } from '../lib/periodStats'
import { ACHIEVEMENTS } from '../lib/achievements'
import { downloadJSON } from '../lib/backup'
import { fmtStat } from './Reviews'

type Verdict = 'atteint' | 'partiel' | 'non_atteint' | 'reporte'
const VERDICTS: Record<Verdict, string> = { atteint: 'Atteint', partiel: 'En partie', non_atteint: 'Pas atteint', reporte: 'Je continue en 2028' }

const BIG_QUESTIONS = [
  { k: 'devenu', q: 'Est-ce que je suis devenu l’homme que je voulais être ?' },
  { k: 'fier', q: 'De quoi suis-je le plus fier cette année ?' },
  { k: 'change', q: 'Qu’est-ce qui a le plus changé en moi ?' },
  { k: 'lecons', q: 'Les plus grandes leçons de 2027' },
  { k: 'regrets', q: 'Ce que je ferais différemment' },
  { k: 'lettre', q: 'Lettre à mon moi de 2028' },
]

export default function YearEnd() {
  const t = useToday()
  const run = useAction()
  const info = yearInfo(t)
  const ds = useDataSet()
  const extra = useLiveQuery(() => loadPeriodExtra())
  const ach = useLiveQuery(() => db.achievements.toArray()) || []
  const books = useLiveQuery(() => db.books.filter((b) => b.status === 'termine' && (b.finishedAt || '').startsWith(String(YEAR))).toArray()) || []
  const bucket = useLiveQuery(() => db.bucket.filter((b) => b.done && (b.doneAt || '').startsWith(String(YEAR))).toArray()) || []
  const [evals, setEvals] = useKVState<Record<string, { v?: Verdict; note?: string }>>('yearEndEval', {})
  const [answers, setAnswers] = useKVState<Record<string, string>>('yearEndAnswers', {})
  const [draft, setDraft] = useState<Record<string, string>>({})
  useEffect(() => { if (answers) setDraft(answers) }, [answers === undefined]) // eslint-disable-line react-hooks/exhaustive-deps

  const from = `${YEAR}-01-01`
  const to = t < `${YEAR}-12-31` ? t : `${YEAR}-12-31`
  const stats = useMemo(() => (ds && extra && info.phase !== 'before' ? computePeriodStats(ds, extra, from, to, t) : null), [ds, extra, from, to, t, info.phase])
  const progress = useMemo(() => (ds ? computeAllProgress(ds.goals, ds.milestones, ds.habitRecords) : new Map()), [ds])
  const scores = useMemo(() => (ds ? computeScores(ds, t) : null), [ds, t])
  const ambitions = (ds?.goals || []).filter((g) => g.level === 'ambition' && g.status !== 'archived').sort((a, b) => a.category.localeCompare(b.category))
  const challengesDone = (ds?.challenges || []).filter((c) => c.status === 'completed').length

  const setEval = (id: string, patch: { v?: Verdict; note?: string }) => setEvals({ ...(evals || {}), [id]: { ...(evals?.[id] || {}), ...patch } })

  const exportReport = () => run(async () => {
    downloadJSON({
      rapport: `Bilan ${YEAR} — 2027 Nouvelle Ère`,
      genereLe: new Date().toISOString(),
      periode: { du: from, au: to },
      statistiques: stats ? Object.fromEntries(PERIOD_STAT_DEFS.map((d) => [d.label, fmtStat(d.kind, stats[d.key])])) : null,
      ambitions: ambitions.map((g) => ({ titre: g.title, categorie: CATEGORY_LABELS[g.category], progression: progress.get(g.id) ?? null, monEvaluation: evals?.[g.id]?.v ? VERDICTS[evals[g.id].v!] : 'Non évaluée', note: evals?.[g.id]?.note || '' })),
      livresTermines: books.map((b) => `${b.title}${b.author ? ' — ' + b.author : ''}`),
      experiencesVecues: bucket.map((b) => b.title),
      defisReleves: challengesDone,
      succes: ach.map((a) => ACHIEVEMENTS.find((x) => x.key === a.key)?.title || a.key),
      reflexions: Object.fromEntries(BIG_QUESTIONS.map((q) => [q.q, answers?.[q.k] || ''])),
    }, `bilan-${YEAR}.json`)
  }, 'Rapport exporté')

  return (
    <Page backTo="/progress" eyebrow={`Bilan ${YEAR}`} title="Mon année 2027" subtitle={info.phase === 'after' ? 'L’année est terminée. Voici ce que tu as construit.' : info.phase === 'before' ? `L’année commence dans ${info.daysUntilStart} jour(s). Ce rapport se remplira avec tes données réelles.` : `Rapport en cours : ${info.daysElapsed} jour(s) écoulé(s) sur ${info.total}. Il sera complet le 31 décembre.`} actions={<div className="no-print flex gap-1.5"><Button size="sm" variant="soft" onClick={() => window.print()}><Printer size={15} /> Imprimer</Button><Button size="sm" variant="soft" onClick={exportReport}><Download size={15} /> Exporter</Button></div>}>
      <Card>
        <div className="eyebrow">Progression de l’année</div>
        <div className="mt-1 text-3xl font-bold tabular">{Math.round(info.progress * 100)} %</div>
        <ProgressBar value={info.progress} className="mt-2" />
      </Card>

      {scores && scores.overall !== null && info.phase !== 'before' && (
        <Section title="Score de transformation">
          <Card padded={false}>
            <div className="divide-y divide-line">
              {(Object.keys(SCORE_LABELS) as ScoreKey[]).filter((k) => scores.byKey[k].score !== null).map((k) => (
                <div key={k} className="flex items-center gap-3 px-4 py-2.5 text-[14px]"><span className="flex-1">{SCORE_LABELS[k]}</span><ProgressBar value={scores.byKey[k].score} className="w-24" /><span className="w-10 text-right font-semibold tabular">{Math.round((scores.byKey[k].score || 0) * 100)}</span></div>
              ))}
            </div>
          </Card>
        </Section>
      )}

      {stats && (
        <Section title="L’année en chiffres">
          <div className="grid grid-cols-2 gap-2">
            {PERIOD_STAT_DEFS.filter((d) => stats[d.key] !== null).map((d) => (
              <div key={d.key} className="card p-3"><div className="text-[11.5px] text-muted">{d.label}</div><div className="mt-0.5 text-[17px] font-semibold tabular">{fmtStat(d.kind, stats[d.key])}</div></div>
            ))}
            <div className="card p-3"><div className="text-[11.5px] text-muted">Livres terminés</div><div className="mt-0.5 text-[17px] font-semibold tabular">{books.length} / 12</div></div>
            <div className="card p-3"><div className="text-[11.5px] text-muted">Défis relevés</div><div className="mt-0.5 text-[17px] font-semibold tabular">{challengesDone}</div></div>
            <div className="card p-3"><div className="text-[11.5px] text-muted">Expériences vécues</div><div className="mt-0.5 text-[17px] font-semibold tabular">{bucket.length}</div></div>
            <div className="card p-3"><div className="text-[11.5px] text-muted">Succès débloqués</div><div className="mt-0.5 text-[17px] font-semibold tabular">{ach.length} / {ACHIEVEMENTS.length}</div></div>
          </div>
        </Section>
      )}

      <Section title="Mes grandes ambitions">
        <p className="-mt-1 text-[12.5px] text-muted">C’est toi qui évalues chaque ambition. Rien n’est marqué comme échoué automatiquement.</p>
        {ambitions.map((g) => {
          const p = progress.get(g.id)
          const e = evals?.[g.id]
          return (
            <Card key={g.id} className="break-inside-avoid">
              <div className="flex items-start gap-2.5">
                <CategoryIcon category={g.category} />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{g.title}</div>
                  <div className="mt-1 flex items-center gap-2"><ProgressBar value={p ?? null} className="flex-1" /><span className="text-[12px] text-muted tabular">{p === null || p === undefined ? 'non mesuré' : `${Math.round(p * 100)} %`}</span></div>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(Object.keys(VERDICTS) as Verdict[]).map((v) => (
                  <button key={v} onClick={() => setEval(g.id, { v: e?.v === v ? undefined : v })} className={cx('rounded-full border px-3 py-1.5 text-[12.5px] font-medium', e?.v === v ? 'border-accent bg-accent text-accent-ink' : 'border-line text-muted', e?.v && e.v !== v && 'print:hidden')}>{VERDICTS[v]}</button>
                ))}
              </div>
              <input className="field mt-2 !py-2 text-[14px]" placeholder="Mon commentaire" defaultValue={e?.note || ''} onBlur={(ev) => ev.target.value !== (e?.note || '') && setEval(g.id, { note: ev.target.value })} />
            </Card>
          )
        })}
      </Section>

      {(books.length > 0 || bucket.length > 0 || ach.length > 0) && (
        <Section title="Ce que j’ai vécu">
          <Card className="space-y-3 text-[14px]">
            {books.length > 0 && <div><div className="mb-1 font-semibold">Livres lus</div>{books.map((b) => <div key={b.id} className="text-muted">• {b.title}{b.author ? ` — ${b.author}` : ''}</div>)}</div>}
            {bucket.length > 0 && <div><div className="mb-1 font-semibold">Expériences vécues</div>{bucket.map((b) => <div key={b.id} className="text-muted">• {b.title}{b.doneAt ? ` (${fmtDate(b.doneAt)})` : ''}</div>)}</div>}
            {ach.length > 0 && <div><div className="mb-1 flex items-center gap-1.5 font-semibold"><Award size={15} className="text-accent" /> Succès</div><div className="flex flex-wrap gap-1.5">{ach.map((a) => <span key={a.key} className="rounded-full bg-card2 px-2.5 py-1 text-[12px]">{ACHIEVEMENTS.find((x) => x.key === a.key)?.title}</span>)}</div></div>}
          </Card>
        </Section>
      )}

      <section className="card break-inside-avoid border-accent/40 p-5">
        <Trophy size={24} className="text-accent" />
        <h2 className="mt-2 text-[22px] leading-tight font-extrabold tracking-tight">EST-CE QUE JE SUIS DEVENU L’HOMME QUE JE VOULAIS ÊTRE ?</h2>
        <p className="mt-1 text-[13px] text-muted">Prends le temps. Sois honnête, sans te juger.</p>
      </section>
      {BIG_QUESTIONS.map((q) => (
        <Field key={q.k} label={q.q}>
          <textarea className="field !min-h-[110px] print:border-0" value={draft[q.k] || ''} onChange={(e) => setDraft({ ...draft, [q.k]: e.target.value })} onBlur={() => draft[q.k] !== answers?.[q.k] && setAnswers({ ...(answers || {}), ...draft })} />
        </Field>
      ))}
      <Button className="no-print w-full" onClick={() => run(() => setAnswers(draft), 'Réflexions enregistrées')}>Enregistrer mes réflexions</Button>
    </Page>
  )
}
