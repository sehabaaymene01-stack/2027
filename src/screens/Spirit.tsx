import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, BookOpen, Trash2 } from 'lucide-react'
import { db, uid, now } from '../db/db'
import type { PrayerName, PrayerRecord, PrayerState, QuranSession } from '../db/types'
import { useToday } from '../app/hooks'
import { navigate } from '../app/router'
import { Page, Card, Section, Stat, Button, Segmented, List, Empty, Sheet, Field, NumberInput, Ring, useAction, useUI, cx } from '../components/ui'
import { JournalSheet } from '../components/QuickSheets'
import { Bars } from '../components/charts'
import { today, addDays, fmtDate, fmtLong, fmtShort, monthKey, fmtMonth } from '../lib/dates'
import { prayerRate, pct } from '../lib/analytics'
import { syncAutoGoals } from '../db/actions'

const PRAYERS: { k: PrayerName; label: string }[] = [
  { k: 'fajr', label: 'Fajr' },
  { k: 'dhuhr', label: 'Dhuhr' },
  { k: 'asr', label: 'Asr' },
  { k: 'maghrib', label: 'Maghrib' },
  { k: 'isha', label: 'Isha' },
]
const NEXT: Record<string, PrayerState | undefined> = { undefined: 'heure', heure: 'retard', retard: 'manquee', manquee: undefined }
const STATE_LABEL: Record<PrayerState, string> = { heure: 'À l’heure', retard: 'En retard', manquee: 'Manquée' }

export default function Spirit() {
  const t = useToday()
  const [tab, setTab] = useState<'prieres' | 'coran' | 'seances' | 'reflexion'>('prieres')
  return (
    <Page backTo="/more" eyebrow="Spiritualité" title="Me rapprocher d’Allah" subtitle="Régularité, Coran et réflexion. Tout est saisi par toi, à ton rythme.">
      <Segmented value={tab} onChange={setTab} options={[{ value: 'prieres', label: 'Prières' }, { value: 'coran', label: 'Hizb' }, { value: 'seances', label: 'Séances' }, { value: 'reflexion', label: 'Réflexion' }]} />
      {tab === 'prieres' && <Prayers t={t} />}
      {tab === 'coran' && <Hizb />}
      {tab === 'seances' && <Sessions t={t} />}
      {tab === 'reflexion' && <Reflection t={t} />}
    </Page>
  )
}

function Prayers({ t }: { t: string }) {
  const run = useAction()
  const [day, setDay] = useState(t)
  const all = useLiveQuery(() => db.prayers.toArray()) || []
  const rec = all.find((p) => p.date === day)
  const set = async (patch: Partial<PrayerRecord>) => {
    await run(() => db.prayers.put({ id: rec?.id || uid(), date: day, prayers: rec?.prayers || {}, duha: rec?.duha, qiyam: rec?.qiyam, ...patch, updatedAt: now() }))
  }
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6))
  const streak = (() => { let n = 0; let d = t; const full = (r?: PrayerRecord) => !!r && PRAYERS.every((p) => r.prayers[p.k] && r.prayers[p.k] !== 'manquee'); if (!full(all.find((x) => x.date === d))) d = addDays(d, -1); while (full(all.find((x) => x.date === d))) { n++; d = addDays(d, -1) } return n })()
  const chart = Array.from({ length: 14 }, (_, i) => addDays(t, i - 13)).map((d) => { const r = all.find((x) => x.date === d); return { label: `${Number(d.slice(8))}`, prieres: r ? PRAYERS.filter((p) => r.prayers[p.k] && r.prayers[p.k] !== 'manquee').length : 0 } })
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        <Stat label="Jours complets d’affilée" value={streak} hint="5 prières accomplies" accent />
        <Stat label="Régularité 30 jours" value={pct(prayerRate(all, addDays(t, -29), t))} hint="sur les jours renseignés" />
      </div>
      <div className="flex items-center justify-between">
        <Button size="sm" variant="outline" onClick={() => setDay(addDays(day, -1))}>‹</Button>
        <button className="font-semibold capitalize" onClick={() => setDay(t)}>{day === t ? 'Aujourd’hui' : fmtLong(day)}</button>
        <Button size="sm" variant="outline" disabled={day >= t} onClick={() => setDay(addDays(day, 1))}>›</Button>
      </div>
      <List>
        {PRAYERS.map((p) => {
          const s = rec?.prayers[p.k]
          return (
            <button key={p.k} onClick={() => set({ prayers: { ...(rec?.prayers || {}), [p.k]: NEXT[String(s)] } })} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
              <span className="flex-1 text-[16px] font-medium">{p.label}</span>
              <span className={cx('rounded-full px-3 py-1 text-[12.5px] font-semibold', s === 'heure' ? 'bg-accent text-accent-ink' : s === 'retard' ? 'bg-warn/20 text-warn' : s === 'manquee' ? 'bg-danger/15 text-danger' : 'bg-card2 text-muted')}>{s ? STATE_LABEL[s] : 'Non renseignée'}</span>
            </button>
          )
        })}
        <div className="grid grid-cols-2 gap-2 p-3">
          <button onClick={() => set({ duha: !rec?.duha })} className={cx('rounded-xl py-2.5 text-[14px] font-medium', rec?.duha ? 'bg-accent text-accent-ink' : 'bg-card2 text-muted')}>Duha {rec?.duha ? '✓' : ''}</button>
          <button onClick={() => set({ qiyam: !rec?.qiyam })} className={cx('rounded-xl py-2.5 text-[14px] font-medium', rec?.qiyam ? 'bg-accent text-accent-ink' : 'bg-card2 text-muted')}>Qiyam Layl {rec?.qiyam ? '✓' : ''}</button>
        </div>
      </List>
      <Section title="7 derniers jours">
        <Card>
          <div className="grid grid-cols-7 gap-1 text-center">
            {last7.map((d) => {
              const r = all.find((x) => x.date === d)
              return (
                <button key={d} onClick={() => setDay(d)} className="space-y-1">
                  <div className="text-[11px] text-muted">{Number(d.slice(8))}</div>
                  {PRAYERS.map((p) => { const s = r?.prayers[p.k]; return <div key={p.k} className={cx('mx-auto h-2 w-6 rounded-full', s === 'heure' ? 'bg-accent' : s === 'retard' ? 'bg-warn' : s === 'manquee' ? 'bg-danger/60' : 'bg-card2')} /> })}
                </button>
              )
            })}
          </div>
        </Card>
      </Section>
      {all.length > 0 && <Section title="Prières accomplies · 14 jours"><Card><Bars data={chart} keys={['prieres']} names={{ prieres: 'Prières' }} height={140} /></Card></Section>}
      <p className="px-1 text-[12px] text-muted">Les rappels de prière se configurent manuellement dans Paramètres → Rappels (aucun horaire n’est calculé automatiquement).</p>
    </>
  )
}

function Hizb() {
  const run = useAction()
  const hizb = useLiveQuery(() => db.hizb.orderBy('hizb').toArray()) || []
  const total = hizb.reduce((s, h) => s + h.quarters, 0) / 4
  const full = hizb.filter((h) => h.quarters >= 4).length
  const set = (id: string, q: number) => run(async () => { await db.hizb.update(id, { quarters: q, updatedAt: now() }); await syncAutoGoals() })
  return (
    <>
      <Card>
        <div className="flex items-center gap-5">
          <Ring value={total / 20} size={110} stroke={9}>
            <div className="text-center"><div className="text-[26px] font-black tabular">{total % 1 === 0 ? total : total.toFixed(2)}</div><div className="text-[11px] text-muted">/ 20 hizb</div></div>
          </Ring>
          <div>
            <div className="eyebrow">Mémorisation</div>
            <div className="mt-1 text-[15px]">{full} Hizb complet(s)</div>
            <div className="text-[13px] text-muted">Touche un Hizb pour ajouter un quart (rub‘) mémorisé. Appui long pour remettre à zéro.</div>
          </div>
        </div>
      </Card>
      <p className="px-1 text-[12px] text-muted">La mémorisation est distincte de la lecture : seule la mémorisation compte ici.</p>
      <div className="grid grid-cols-6 gap-1.5">
        {hizb.map((h) => (
          <button
            key={h.id}
            onClick={() => set(h.id, (h.quarters + 1) % 5)}
            onContextMenu={(e) => { e.preventDefault(); void set(h.id, 0) }}
            className={cx('relative aspect-square overflow-hidden rounded-xl text-[13px] font-semibold tabular', h.quarters >= 4 ? 'bg-accent text-accent-ink' : 'bg-card2')}
            aria-label={`Hizb ${h.hizb} : ${h.quarters} quart(s) sur 4`}
          >
            {h.quarters > 0 && h.quarters < 4 && <span className="absolute inset-x-0 bottom-0 bg-accent/40" style={{ height: `${h.quarters * 25}%` }} />}
            <span className="relative">{h.hizb}</span>
          </button>
        ))}
      </div>
    </>
  )
}

function Sessions({ t }: { t: string }) {
  const run = useAction()
  const { confirm } = useUI()
  const sessions = useLiveQuery(() => db.quranSessions.orderBy('date').reverse().toArray()) || []
  const [open, setOpen] = useState(false)
  const todayReading = sessions.filter((s) => s.date === t)
  const days = Array.from({ length: 14 }, (_, i) => addDays(t, i - 13))
  const chart = days.map((d) => ({ label: fmtShort(d).split(' ')[0], lecture: sessions.filter((s) => s.date === d && s.kind === 'lecture').reduce((a, s) => a + s.amount, 0), revision: sessions.filter((s) => s.date === d && s.kind !== 'lecture').reduce((a, s) => a + s.amount, 0) }))
  const readingStreak = (() => { let n = 0; let d = t; const has = (x: string) => sessions.some((s) => s.date === x); if (!has(d)) d = addDays(d, -1); while (has(d)) { n++; d = addDays(d, -1) } return n })()
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        <Stat label="Aujourd’hui" value={todayReading.length ? `${todayReading.reduce((a, s) => a + s.amount, 0)} hizb` : '—'} hint={`${todayReading.length} séance(s)`} />
        <Stat label="Jours consécutifs" value={readingStreak} hint="avec au moins une séance" accent />
      </div>
      <Button className="w-full" onClick={() => setOpen(true)}><Plus size={16} /> Enregistrer une séance</Button>
      {sessions.length > 0 && <Section title="Hizb lus / révisés · 14 jours"><Card><Bars data={chart} keys={['lecture', 'revision']} names={{ lecture: 'Lecture', revision: 'Mémorisation & révision' }} height={160} /></Card></Section>}
      {sessions.length ? (
        <List>
          {sessions.slice(0, 40).map((s) => (
            <div key={s.id} className="flex items-center gap-3 px-4 py-3">
              <BookOpen size={17} className="text-accent" />
              <span className="flex-1"><span className="block text-[14.5px] font-medium">{s.kind === 'lecture' ? 'Lecture' : s.kind === 'memorisation' ? 'Mémorisation' : 'Révision'} · {s.amount} hizb</span><span className="block text-[12px] text-muted">{fmtDate(s.date)}{s.durationMin ? ` · ${s.durationMin} min` : ''}{s.note ? ` · ${s.note}` : ''}</span></span>
              <button className="text-muted" aria-label="Supprimer" onClick={async () => (await confirm({ title: 'Supprimer cette séance ?', danger: true, confirm: 'Supprimer' })) && run(() => db.quranSessions.delete(s.id))}><Trash2 size={15} /></button>
            </div>
          ))}
        </List>
      ) : <Empty icon={<BookOpen size={22} />} title="Aucune séance" text="Enregistre tes lectures, mémorisations et révisions séparément." />}
      <SessionSheet open={open} onClose={() => setOpen(false)} />
    </>
  )
}

function SessionSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const run = useAction()
  const [f, setF] = useState<Partial<QuranSession>>({})
  useEffect(() => { if (open) setF({ date: today(), kind: 'lecture', amount: 1, durationMin: 0, note: '' }) }, [open])
  const save = async () => {
    const ok = await run(async () => {
      if (!f.amount || f.amount <= 0) throw new Error('Indique la quantité (en hizb, ex. 0,25 pour un quart).')
      await db.quranSessions.add({ id: uid(), date: f.date!, kind: f.kind!, amount: f.amount, durationMin: f.durationMin || 0, note: f.note || '', createdAt: now() })
    }, 'Séance enregistrée')
    if (ok) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="Séance de Coran" footer={<Button className="w-full" onClick={save}>Enregistrer</Button>}>
      <Segmented value={f.kind || 'lecture'} onChange={(kind) => setF({ ...f, kind })} options={[{ value: 'lecture', label: 'Lecture' }, { value: 'memorisation', label: 'Mémorisation' }, { value: 'revision', label: 'Révision' }]} />
      <div className="grid grid-cols-3 gap-2">
        <Field label="Hizb"><NumberInput value={f.amount} onChange={(v) => setF({ ...f, amount: v })} min={0} /></Field>
        <Field label="Minutes"><NumberInput value={f.durationMin || undefined} onChange={(v) => setF({ ...f, durationMin: v || 0 })} min={0} /></Field>
        <Field label="Date"><input className="field" type="date" value={f.date || ''} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
      </div>
      <input className="field" placeholder="Sourate, passage, note…" value={f.note || ''} onChange={(e) => setF({ ...f, note: e.target.value })} />
      {f.kind === 'memorisation' && <p className="text-[12.5px] text-muted">Pense à mettre à jour ta grille de Hizb mémorisés (onglet Hizb).</p>}
    </Sheet>
  )
}

function Reflection({ t }: { t: string }) {
  const entries = useLiveQuery(() => db.journal.where('type').equals('spirituel').reverse().sortBy('date')) || []
  const [sheet, setSheet] = useState<{ entry?: import('../db/types').JournalEntry } | null>(null)
  const month = monthKey(t)
  const thisMonth = entries.find((e) => e.date.startsWith(month))
  return (
    <>
      <Card className="!bg-accent-soft">
        <div className="eyebrow !text-accent">Réflexion spirituelle · {fmtMonth(month)}</div>
        <p className="mt-1 text-[14px]">Comment a évolué ma relation avec Allah ce mois-ci ? Qu’est-ce qui m’a rapproché ou éloigné ? Quelle intention pour le mois prochain ?</p>
        <Button size="sm" className="mt-3" onClick={() => setSheet(thisMonth ? { entry: thisMonth } : {})}>{thisMonth ? 'Relire / compléter' : 'Écrire ma réflexion'}</Button>
      </Card>
      {entries.length ? (
        <List>
          {entries.map((e) => (
            <button key={e.id} onClick={() => setSheet({ entry: e })} className="block w-full px-4 py-3 text-left">
              <div className="text-[12px] text-muted">{fmtDate(e.date)}</div>
              <div className="line-clamp-2 text-[14px]">{e.title || e.content}</div>
            </button>
          ))}
        </List>
      ) : <p className="px-1 text-[13.5px] text-muted">Aucune réflexion enregistrée.</p>}
      <Button variant="ghost" className="w-full" onClick={() => navigate('/challenges')}>Voir les défis spirituels</Button>
      <JournalSheet open={!!sheet} onClose={() => setSheet(null)} entry={sheet?.entry} defaults={{ type: 'spirituel', title: `Réflexion — ${fmtMonth(month)}` }} />
    </>
  )
}
