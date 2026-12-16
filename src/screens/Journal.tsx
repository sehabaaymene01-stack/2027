import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Search, ChevronLeft, ChevronRight, Lock } from 'lucide-react'
import { db } from '../db/db'
import type { JournalEntry } from '../db/types'
import { useToday } from '../app/hooks'
import { Page, Card, Chips, Chip, IconButton, Empty, Segmented, Button, cx } from '../components/ui'
import { JournalSheet, JOURNAL_TYPES, MOODS, DAILY_PROMPTS } from '../components/QuickSheets'
import { BlobImage } from '../components/BlobImage'
import { fmtLong, monthKey, addMonths, fmtMonth, daysBetween, startOfMonth, endOfMonth, weekday, DAYS_SHORT } from '../lib/dates'

export default function Journal() {
  const t = useToday()
  const entries = useLiveQuery(() => db.journal.orderBy('date').reverse().toArray()) || []
  const [q, setQ] = useState('')
  const [type, setType] = useState<string>('all')
  const [view, setView] = useState<'liste' | 'calendrier'>('liste')
  const [month, setMonth] = useState(monthKey(t))
  const [sel, setSel] = useState<string | null>(null)
  const [sheet, setSheet] = useState<{ entry?: JournalEntry; defaults?: Partial<JournalEntry> } | null>(null)

  const text = (j: JournalEntry) => [j.title, j.content, ...Object.values(j.prompts), ...j.gratitude].join(' ').toLowerCase()
  const filtered = entries
    .filter((j) => type === 'all' || j.type === type)
    .filter((j) => !q.trim() || text(j).includes(q.trim().toLowerCase()))
    .filter((j) => !sel || j.date === sel)
  const days = daysBetween(startOfMonth(month), endOfMonth(month))
  const byDate = new Set(entries.map((e) => e.date))
  const todayDaily = entries.find((e) => e.date === t && e.type === 'quotidien')

  return (
    <Page
      backTo="/more"
      eyebrow="Journal"
      title="Mon espace personnel"
      subtitle={`${entries.length} entrée(s) · privé, stocké uniquement sur cet appareil`}
      actions={
        <IconButton label="Nouvelle entrée" onClick={() => setSheet({})} active>
          <Plus size={20} />
        </IconButton>
      }
    >
      <Card onClick={() => setSheet(todayDaily ? { entry: todayDaily } : { defaults: { type: 'quotidien' } })} className="!bg-accent-soft">
        <div className="eyebrow !text-accent">Bilan quotidien</div>
        <div className="mt-1 text-[16px] font-semibold">{todayDaily ? 'Compléter mon bilan d’aujourd’hui' : 'Faire mon bilan d’aujourd’hui'}</div>
        <div className="mt-1 text-[13px] text-muted">{DAILY_PROMPTS.slice(0, 3).join(' · ')}…</div>
      </Card>

      <div className="relative">
        <Search size={17} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
        <input className="field !pl-10" placeholder="Rechercher dans mes écrits" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Chips>
        <Chip active={type === 'all'} onClick={() => setType('all')}>Tout</Chip>
        {JOURNAL_TYPES.map((x) => (
          <Chip key={x.value} active={type === x.value} onClick={() => setType(x.value)}>{x.label}</Chip>
        ))}
      </Chips>
      <Segmented value={view} onChange={(v) => { setView(v); setSel(null) }} options={[{ value: 'liste', label: 'Liste' }, { value: 'calendrier', label: 'Calendrier' }]} />

      {view === 'calendrier' && (
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <button onClick={() => setMonth(addMonths(month, -1))} className="grid h-8 w-8 place-items-center rounded-full bg-card2" aria-label="Mois précédent"><ChevronLeft size={16} /></button>
            <span className="font-semibold capitalize">{fmtMonth(month)}</span>
            <button onClick={() => setMonth(addMonths(month, 1))} className="grid h-8 w-8 place-items-center rounded-full bg-card2" aria-label="Mois suivant"><ChevronRight size={16} /></button>
          </div>
          <div className="mb-1 grid grid-cols-7 text-center text-[11px] text-muted">{[1, 2, 3, 4, 5, 6, 0].map((d) => <span key={d}>{DAYS_SHORT[d]}</span>)}</div>
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: (weekday(days[0]) + 6) % 7 }).map((_, i) => <span key={i} />)}
            {days.map((d) => (
              <button key={d} onClick={() => setSel(sel === d ? null : d)} className={cx('aspect-square rounded-xl text-[13px] tabular', byDate.has(d) ? 'bg-accent font-semibold text-accent-ink' : 'bg-card2', sel === d && 'ring-2 ring-ink', d === t && !byDate.has(d) && 'ring-1 ring-accent')}>
                {Number(d.slice(8))}
              </button>
            ))}
          </div>
          {sel && <Button size="sm" variant="soft" className="mt-3" onClick={() => setSheet({ defaults: { date: sel } })}>Écrire pour ce jour</Button>}
        </Card>
      )}

      {filtered.length === 0 ? (
        <Empty title={entries.length ? 'Aucun résultat' : 'Ton journal est vide'} text={entries.length ? 'Essaie une autre recherche.' : 'Écris quelques lignes aujourd’hui. Ton futur toi te remerciera.'} />
      ) : (
        <div className="space-y-2.5">
          {filtered.slice(0, 100).map((j) => (
            <Card key={j.id} onClick={() => setSheet({ entry: j })}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] text-muted capitalize">{fmtLong(j.date)} · {JOURNAL_TYPES.find((x) => x.value === j.type)?.label}</div>
                  <div className="mt-0.5 font-semibold">{j.title || (j.type === 'quotidien' ? 'Bilan quotidien' : 'Sans titre')}</div>
                  <p className="mt-1 line-clamp-3 text-[14px] text-muted">{j.content || Object.entries(j.prompts).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(' — ') || j.gratitude.join(', ')}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  {j.mood && <span className="text-xl">{MOODS[j.mood - 1]}</span>}
                  {j.private && <Lock size={13} className="text-muted" />}
                </div>
              </div>
              {j.photos.length > 0 && (
                <div className="mt-3 flex gap-2 overflow-hidden">
                  {j.photos.slice(0, 3).map((p, i) => <BlobImage key={i} blob={p} className="h-16 w-16 rounded-lg object-cover" />)}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
      <JournalSheet open={!!sheet} onClose={() => setSheet(null)} entry={sheet?.entry} defaults={sheet?.defaults} />
    </Page>
  )
}
