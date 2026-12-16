import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, BookOpen, Trash2, Star, Languages, GraduationCap, Timer, Check, Quote } from 'lucide-react'
import { db, uid, now } from '../db/db'
import type { Book, Course, LearningSession, LearningSubject, VocabWord } from '../db/types'
import { useToday } from '../app/hooks'
import { useRoute, navigate } from '../app/router'
import { Page, Card, Section, Stat, Button, IconButton, Segmented, ProgressBar, Sheet, Field, NumberInput, Empty, Chips, Chip, Badge, List, Toggle, useAction, useUI, cx } from '../components/ui'
import { Bars } from '../components/charts'
import { sessionStreak } from '../lib/habits'
import { fmtDate, addDays, daysBetween, startOfWeek, monthKey, fmtMonth, addMonths, YEAR } from '../lib/dates'

type Tab = 'livres' | 'espagnol' | 'apprentissage'
export const SUBJECTS: Record<LearningSubject, string> = { web: 'Web', dev: 'Développement', espagnol: 'Espagnol', lecture: 'Lecture', discipline: 'Discipline', autre: 'Autre' }
const BOOK_STATUS: Record<Book['status'], string> = { a_lire: 'À lire', en_cours: 'En cours', termine: 'Terminé' }
const BOOK_TARGET = 12

export default function Library() {
  const { query } = useRoute()
  const tab = (query.get('tab') as Tab) || 'livres'
  return (
    <Page backTo="/more" eyebrow="Éducation" title="Bibliothèque" subtitle="Lecture, espagnol et apprentissages.">
      <Segmented value={tab} onChange={(v) => navigate(`/library?tab=${v}`, true)} options={[{ value: 'livres', label: 'Livres' }, { value: 'espagnol', label: 'Espagnol' }, { value: 'apprentissage', label: 'Cours' }]} />
      {tab === 'livres' && <Books />}
      {tab === 'espagnol' && <Spanish />}
      {tab === 'apprentissage' && <Learning />}
    </Page>
  )
}

// ---------------- Livres ----------------
function Books() {
  const books = useLiveQuery(() => db.books.toArray()) || []
  const [filter, setFilter] = useState<Book['status'] | 'all'>('all')
  const [sheet, setSheet] = useState<{ book?: Book } | null>(null)
  const doneYear = books.filter((b) => b.status === 'termine' && (b.finishedAt || '').startsWith(String(YEAR))).length
  const doneAll = books.filter((b) => b.status === 'termine').length
  const reading = books.filter((b) => b.status === 'en_cours')
  const list = books.filter((b) => filter === 'all' || b.status === filter).sort((a, b) => ['en_cours', 'a_lire', 'termine'].indexOf(a.status) - ['en_cours', 'a_lire', 'termine'].indexOf(b.status) || b.updatedAt - a.updatedAt)
  const quotes = books.flatMap((b) => b.quotes.map((q) => ({ q, b })))
  return (
    <>
      <Card>
        <div className="flex items-end justify-between">
          <div>
            <div className="eyebrow">Objectif {YEAR}</div>
            <div className="mt-1 text-3xl font-bold tabular">{doneYear}<span className="text-lg text-muted"> / {BOOK_TARGET} livres</span></div>
          </div>
          <IconButton label="Ajouter un livre" onClick={() => setSheet({})} active><Plus size={20} /></IconButton>
        </div>
        <ProgressBar value={doneYear / BOOK_TARGET} className="mt-3" />
        <div className="mt-2 text-[12.5px] text-muted">Seuls les livres terminés en {YEAR} comptent. {doneAll > doneYear ? `${doneAll - doneYear} terminé(s) hors ${YEAR}.` : ''}</div>
      </Card>
      {reading.length > 0 && (
        <Section title="En cours de lecture">
          {reading.map((b) => (
            <Card key={b.id} onClick={() => setSheet({ book: b })}>
              <div className="font-semibold">{b.title}</div>
              <div className="text-[13px] text-muted">{b.author}</div>
              {b.pages > 0 && <div className="mt-2 flex items-center gap-2"><ProgressBar value={b.currentPage / b.pages} className="flex-1" /><span className="text-[12px] text-muted tabular">p. {b.currentPage}/{b.pages}</span></div>}
            </Card>
          ))}
        </Section>
      )}
      <Chips>
        {(['all', 'en_cours', 'a_lire', 'termine'] as const).map((f) => <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>{f === 'all' ? 'Tous' : BOOK_STATUS[f]}</Chip>)}
      </Chips>
      {list.length === 0 ? (
        <Empty icon={<BookOpen size={22} />} title="Aucun livre" text="Ajoute les livres que tu veux lire cette année." action={<Button size="sm" onClick={() => setSheet({})}>Ajouter un livre</Button>} />
      ) : (
        <List>
          {list.map((b) => (
            <button key={b.id} onClick={() => setSheet({ book: b })} className="flex w-full items-center gap-3 px-4 py-3 text-left">
              <BookOpen size={18} className={b.status === 'termine' ? 'text-accent' : 'text-muted'} />
              <span className="min-w-0 flex-1"><span className="block truncate text-[14.5px]">{b.title}</span><span className="text-[12px] text-muted">{b.author || 'Auteur inconnu'}{b.finishedAt ? ` · terminé le ${fmtDate(b.finishedAt)}` : ''}</span></span>
              {b.rating ? <span className="flex items-center gap-0.5 text-[12px] text-muted"><Star size={12} className="fill-current" />{b.rating}</span> : <Badge>{BOOK_STATUS[b.status]}</Badge>}
            </button>
          ))}
        </List>
      )}
      {quotes.length > 0 && (
        <Section title="Citations retenues">
          {quotes.slice(0, 8).map(({ q, b }, i) => (
            <Card key={i}><Quote size={15} className="mb-1 text-accent" /><p className="text-[14.5px] italic">{q}</p><p className="mt-1 text-[12px] text-muted">— {b.title}</p></Card>
          ))}
        </Section>
      )}
      <BookSheet open={!!sheet} onClose={() => setSheet(null)} book={sheet?.book} />
    </>
  )
}

function BookSheet({ open, onClose, book }: { open: boolean; onClose: () => void; book?: Book }) {
  const run = useAction()
  const { confirm } = useUI()
  const t = useToday()
  const [f, setF] = useState<Partial<Book>>({})
  const [q, setQ] = useState('')
  useEffect(() => { if (open) { setF(book ? { ...book } : { title: '', author: '', status: 'a_lire', pages: 0, currentPage: 0, notes: '', quotes: [] }); setQ('') } }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const setStatus = (status: Book['status']) => setF({ ...f, status, startedAt: status !== 'a_lire' ? f.startedAt || t : f.startedAt, finishedAt: status === 'termine' ? f.finishedAt || t : undefined, currentPage: status === 'termine' && f.pages ? f.pages : f.currentPage })
  const save = async () => {
    const ok = await run(async () => {
      if (!f.title?.trim()) throw new Error('Donne un titre.')
      if ((f.pages || 0) > 0 && (f.currentPage || 0) > (f.pages || 0)) throw new Error('La page actuelle dépasse le nombre de pages.')
      const ts = now()
      await db.books.put({ ...(f as Book), id: book?.id || uid(), title: f.title.trim(), author: (f.author || '').trim(), pages: f.pages || 0, currentPage: f.currentPage || 0, quotes: f.quotes || [], notes: f.notes || '', createdAt: book?.createdAt || ts, updatedAt: ts })
    }, 'Livre enregistré')
    if (ok) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={book ? 'Livre' : 'Nouveau livre'} footer={<div className="flex gap-2">{book && <Button variant="danger" onClick={async () => { if (await confirm({ title: 'Supprimer ce livre ?', danger: true, confirm: 'Supprimer' })) { await run(() => db.books.delete(book.id)); onClose() } }}><Trash2 size={17} /></Button>}<Button className="flex-1" onClick={save}>Enregistrer</Button></div>}>
      <input className="field font-medium" placeholder="Titre" value={f.title || ''} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <input className="field" placeholder="Auteur" value={f.author || ''} onChange={(e) => setF({ ...f, author: e.target.value })} />
      <Segmented value={f.status || 'a_lire'} onChange={setStatus} options={Object.entries(BOOK_STATUS).map(([value, label]) => ({ value: value as Book['status'], label }))} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Pages"><NumberInput min={0} value={f.pages || ''} onChange={(pages) => setF({ ...f, pages: pages || 0 })} /></Field>
        <Field label="Page actuelle"><NumberInput min={0} value={f.currentPage || ''} onChange={(currentPage) => setF({ ...f, currentPage: currentPage || 0 })} /></Field>
      </div>
      {f.status === 'termine' && (
        <>
          <Field label="Terminé le"><input className="field" type="date" value={f.finishedAt || ''} onChange={(e) => setF({ ...f, finishedAt: e.target.value })} /></Field>
          <Field label="Ma note">
            <div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => setF({ ...f, rating: f.rating === n ? undefined : n })} aria-label={`${n} étoiles`} className={cx('p-1', (f.rating || 0) >= n ? 'text-accent' : 'text-muted')}><Star size={24} className={(f.rating || 0) >= n ? 'fill-current' : ''} /></button>)}</div>
          </Field>
        </>
      )}
      <Field label="Notes et leçons"><textarea className="field" value={f.notes || ''} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Ce que je retiens, ce que je vais appliquer…" /></Field>
      <Field label="Citations">
        <div className="space-y-1.5">
          {(f.quotes || []).map((x, i) => <div key={i} className="flex items-start gap-2 text-[14px] italic"><span className="flex-1">« {x} »</span><button className="text-muted" aria-label="Retirer" onClick={() => setF({ ...f, quotes: f.quotes!.filter((_, j) => j !== i) })}><Trash2 size={14} /></button></div>)}
          <div className="flex gap-2"><input className="field" placeholder="Ajouter une citation" value={q} onChange={(e) => setQ(e.target.value)} /><Button variant="soft" onClick={() => { if (q.trim()) { setF({ ...f, quotes: [...(f.quotes || []), q.trim()] }); setQ('') } }}><Plus size={17} /></Button></div>
        </div>
      </Field>
    </Sheet>
  )
}

// ---------------- Espagnol ----------------
function Spanish() {
  const t = useToday()
  const vocab = useLiveQuery(() => db.vocab.toArray()) || []
  const sessions = useLiveQuery(() => db.learning.where('subject').equals('espagnol').toArray()) || []
  const [wordSheet, setWordSheet] = useState<{ w?: VocabWord } | null>(null)
  const [sessOpen, setSessOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [review, setReview] = useState(false)
  const dates = useMemo(() => new Set(sessions.map((s) => s.date)), [sessions])
  const streak = sessionStreak(dates, t)
  const weekMin = sessions.filter((s) => s.date >= startOfWeek(t) && s.date <= t).reduce((a, s) => a + s.durationMin, 0)
  const mastered = vocab.filter((v) => v.mastered).length
  const list = vocab.filter((v) => !search || `${v.es} ${v.fr}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => b.createdAt - a.createdAt)
  const last14 = daysBetween(addDays(t, -13), t)
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Série" value={`${streak} j`} accent={streak > 0} />
        <Stat label="Cette semaine" value={`${weekMin} min`} />
        <Stat label="Mots" value={vocab.length} hint={`${mastered} maîtrisés`} />
      </div>
      <Card>
        <div className="mb-2 text-[13px] text-muted">14 derniers jours</div>
        <div className="flex justify-between gap-1">{last14.map((d) => <span key={d} title={fmtDate(d)} className={cx('h-7 flex-1 rounded-md', dates.has(d) ? 'bg-accent' : 'bg-card2')} />)}</div>
      </Card>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="soft" onClick={() => setSessOpen(true)}><Timer size={17} /> Session</Button>
        <Button variant="soft" onClick={() => setWordSheet({})}><Plus size={17} /> Nouveau mot</Button>
      </div>
      {vocab.filter((v) => !v.mastered).length > 0 && <Button variant="outline" className="w-full" onClick={() => setReview(true)}><Languages size={17} /> Réviser mes mots</Button>}
      <Section title="Carnet de vocabulaire">
        {vocab.length > 6 && <input className="field" placeholder="Rechercher un mot" value={search} onChange={(e) => setSearch(e.target.value)} />}
        {list.length === 0 ? <Empty icon={<Languages size={22} />} title="Carnet vide" text="Ajoute chaque nouveau mot appris." /> : (
          <List>
            {list.map((v) => (
              <button key={v.id} onClick={() => setWordSheet({ w: v })} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                <span className="flex-1"><span className="block text-[15px] font-medium">{v.es}</span><span className="text-[13px] text-muted">{v.fr}</span></span>
                {v.mastered && <Badge tone="accent">Maîtrisé</Badge>}
              </button>
            ))}
          </List>
        )}
      </Section>
      <WordSheet open={!!wordSheet} onClose={() => setWordSheet(null)} w={wordSheet?.w} />
      <SessionSheet open={sessOpen} onClose={() => setSessOpen(false)} subject="espagnol" />
      <ReviewSheet open={review} onClose={() => setReview(false)} words={vocab.filter((v) => !v.mastered)} />
    </>
  )
}

function WordSheet({ open, onClose, w }: { open: boolean; onClose: () => void; w?: VocabWord }) {
  const run = useAction()
  const t = useToday()
  const [f, setF] = useState<Partial<VocabWord>>({})
  useEffect(() => { if (open) setF(w ? { ...w } : { es: '', fr: '', example: '', mastered: false }) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async (another = false) => {
    const ok = await run(async () => {
      if (!f.es?.trim() || !f.fr?.trim()) throw new Error('Renseigne le mot et sa traduction.')
      await db.vocab.put({ id: w?.id || uid(), es: f.es.trim(), fr: f.fr.trim(), example: f.example || '', mastered: !!f.mastered, learnedAt: w?.learnedAt || t, createdAt: w?.createdAt || now() })
    }, 'Mot enregistré')
    if (ok) {
      if (another) setF({ es: '', fr: '', example: '', mastered: false })
      else onClose()
    }
  }
  return (
    <Sheet open={open} onClose={onClose} title={w ? 'Mot' : 'Nouveau mot'} footer={<div className="flex gap-2">{w ? <Button variant="danger" onClick={async () => { await run(() => db.vocab.delete(w.id)); onClose() }}><Trash2 size={17} /></Button> : <Button variant="soft" onClick={() => save(true)}>+ Suivant</Button>}<Button className="flex-1" onClick={() => save()}>Enregistrer</Button></div>}>
      <Field label="Espagnol"><input className="field text-[17px]" autoCapitalize="none" value={f.es || ''} onChange={(e) => setF({ ...f, es: e.target.value })} placeholder="la disciplina" /></Field>
      <Field label="Français"><input className="field" value={f.fr || ''} onChange={(e) => setF({ ...f, fr: e.target.value })} placeholder="la discipline" /></Field>
      <Field label="Exemple"><input className="field" value={f.example || ''} onChange={(e) => setF({ ...f, example: e.target.value })} /></Field>
      <div className="card px-4 py-1"><Toggle checked={!!f.mastered} onChange={(mastered) => setF({ ...f, mastered })} label="Mot maîtrisé" /></div>
    </Sheet>
  )
}

function ReviewSheet({ open, onClose, words }: { open: boolean; onClose: () => void; words: VocabWord[] }) {
  const [order, setOrder] = useState<VocabWord[]>([])
  const [i, setI] = useState(0)
  const [show, setShow] = useState(false)
  const run = useAction()
  useEffect(() => { if (open) { setOrder([...words].sort(() => Math.random() - 0.5).slice(0, 20)); setI(0); setShow(false) } }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const w = order[i]
  const next = () => { setShow(false); setI(i + 1) }
  return (
    <Sheet open={open} onClose={onClose} title="Révision">
      {!w ? (
        <div className="py-6 text-center"><Check size={32} className="mx-auto text-accent" /><p className="mt-2 font-semibold">Révision terminée</p><Button className="mt-4" onClick={onClose}>Fermer</Button></div>
      ) : (
        <>
          <div className="text-center text-[12px] text-muted">{i + 1} / {order.length}</div>
          <Card className="py-8 text-center"><div className="text-2xl font-bold">{w.es}</div>{show && <div className="mt-3 text-lg text-accent">{w.fr}</div>}{show && w.example && <div className="mt-2 text-[13px] text-muted italic">{w.example}</div>}</Card>
          {!show ? <Button className="w-full" onClick={() => setShow(true)}>Voir la traduction</Button> : (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="soft" onClick={next}>À revoir</Button>
              <Button onClick={async () => { await run(() => db.vocab.update(w.id, { mastered: true })); next() }}>Je sais</Button>
            </div>
          )}
        </>
      )}
    </Sheet>
  )
}

function SessionSheet({ open, onClose, subject, courses = [] }: { open: boolean; onClose: () => void; subject?: LearningSubject; courses?: Course[] }) {
  const run = useAction()
  const t = useToday()
  const [f, setF] = useState<Partial<LearningSession>>({})
  useEffect(() => { if (open) setF({ date: t, subject: subject || 'web', durationMin: 30, note: '' }) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    const ok = await run(async () => {
      if (!f.durationMin || f.durationMin <= 0) throw new Error('Indique une durée.')
      await db.learning.add({ id: uid(), date: f.date || t, subject: f.subject || 'autre', durationMin: f.durationMin, note: f.note || '', courseId: f.courseId, createdAt: now() })
    }, 'Session enregistrée')
    if (ok) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="Session d’apprentissage" footer={<Button className="w-full" onClick={save}>Enregistrer</Button>}>
      {!subject && <Field label="Domaine"><select className="field" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value as LearningSubject })}>{Object.entries(SUBJECTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>}
      {courses.length > 0 && <Field label="Cours (facultatif)"><select className="field" value={f.courseId || ''} onChange={(e) => { const c = courses.find((x) => x.id === e.target.value); setF({ ...f, courseId: c?.id, subject: c?.subject || f.subject }) }}><option value="">Aucun</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></Field>}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Durée (min)"><NumberInput min={1} value={f.durationMin ?? ''} onChange={(durationMin) => setF({ ...f, durationMin })} /></Field>
        <Field label="Date"><input className="field" type="date" value={f.date || ''} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
      </div>
      <Field label="Ce que j’ai appris"><textarea className="field" value={f.note || ''} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
    </Sheet>
  )
}

// ---------------- Apprentissage / cours ----------------
function Learning() {
  const t = useToday()
  const sessions = useLiveQuery(() => db.learning.toArray()) || []
  const courses = useLiveQuery(() => db.courses.toArray()) || []
  const [sessOpen, setSessOpen] = useState(false)
  const [cSheet, setCSheet] = useState<{ c?: Course } | null>(null)
  const months = Array.from({ length: 6 }, (_, i) => addMonths(monthKey(t), i - 5))
  const data = months.map((m) => ({ label: fmtMonth(m).slice(0, 4), heures: Math.round((sessions.filter((s) => s.date.startsWith(m)).reduce((a, s) => a + s.durationMin, 0) / 60) * 10) / 10 }))
  const bySubject = Object.entries(SUBJECTS).map(([k, v]) => ({ k, v, min: sessions.filter((s) => s.subject === k).reduce((a, s) => a + s.durationMin, 0) })).filter((x) => x.min > 0)
  const totalH = sessions.reduce((a, s) => a + s.durationMin, 0) / 60
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Temps total" value={`${totalH.toFixed(1)} h`} />
        <Stat label="Sessions" value={sessions.length} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="soft" onClick={() => setSessOpen(true)}><Timer size={17} /> Session</Button>
        <Button variant="soft" onClick={() => setCSheet({})}><GraduationCap size={17} /> Nouveau cours</Button>
      </div>
      {sessions.length > 0 && (
        <Card>
          <div className="mb-2 text-[13px] text-muted">Heures d’apprentissage par mois</div>
          <Bars data={data} keys={['heures']} names={{ heures: 'Heures' }} height={160} />
          <div className="mt-3 flex flex-wrap gap-1.5">{bySubject.map((s) => <Badge key={s.k}>{s.v} · {(s.min / 60).toFixed(1)} h</Badge>)}</div>
        </Card>
      )}
      <Section title="Mes cours">
        {courses.length === 0 ? <Empty icon={<GraduationCap size={22} />} title="Aucun cours" text="Web, développement, espagnol… suis ta progression." /> : courses.map((c) => (
          <Card key={c.id} onClick={() => setCSheet({ c })}>
            <div className="flex items-center justify-between gap-2"><span className="font-semibold">{c.title}</span><Badge tone={c.status === 'termine' ? 'accent' : 'muted'}>{{ a_faire: 'À faire', en_cours: 'En cours', termine: 'Terminé' }[c.status]}</Badge></div>
            <div className="text-[12.5px] text-muted">{SUBJECTS[c.subject]}{c.provider ? ` · ${c.provider}` : ''} · {(sessions.filter((s) => s.courseId === c.id).reduce((a, s) => a + s.durationMin, 0) / 60).toFixed(1)} h</div>
            <ProgressBar value={c.progress / 100} className="mt-2" />
          </Card>
        ))}
      </Section>
      {sessions.length > 0 && (
        <Section title="Dernières sessions">
          <List>{[...sessions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 10).map((s) => (
            <div key={s.id} className="flex items-center gap-3 px-4 py-3">
              <span className="flex-1"><span className="block text-[14px]">{SUBJECTS[s.subject]} · {s.durationMin} min</span><span className="text-[12px] text-muted">{fmtDate(s.date)}{s.note ? ` · ${s.note}` : ''}</span></span>
              <button aria-label="Supprimer" className="text-muted" onClick={() => db.learning.delete(s.id)}><Trash2 size={15} /></button>
            </div>
          ))}</List>
        </Section>
      )}
      <SessionSheet open={sessOpen} onClose={() => setSessOpen(false)} courses={courses.filter((c) => c.status !== 'termine')} />
      <CourseSheet open={!!cSheet} onClose={() => setCSheet(null)} c={cSheet?.c} />
    </>
  )
}

function CourseSheet({ open, onClose, c }: { open: boolean; onClose: () => void; c?: Course }) {
  const run = useAction()
  const [f, setF] = useState<Partial<Course>>({})
  useEffect(() => { if (open) setF(c ? { ...c } : { title: '', provider: '', subject: 'web', status: 'a_faire', progress: 0, notes: '' }) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    const ok = await run(async () => {
      if (!f.title?.trim()) throw new Error('Donne un titre.')
      const ts = now()
      const progress = Math.max(0, Math.min(100, f.progress || 0))
      await db.courses.put({ ...(f as Course), id: c?.id || uid(), title: f.title.trim(), progress, status: progress >= 100 ? 'termine' : f.status || 'a_faire', createdAt: c?.createdAt || ts, updatedAt: ts })
    }, 'Cours enregistré')
    if (ok) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={c ? 'Cours' : 'Nouveau cours'} footer={<div className="flex gap-2">{c && <Button variant="danger" onClick={async () => { await run(() => db.courses.delete(c.id)); onClose() }}><Trash2 size={17} /></Button>}<Button className="flex-1" onClick={save}>Enregistrer</Button></div>}>
      <input className="field font-medium" placeholder="Titre du cours" value={f.title || ''} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <input className="field" placeholder="Plateforme / source" value={f.provider || ''} onChange={(e) => setF({ ...f, provider: e.target.value })} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Domaine"><select className="field" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value as LearningSubject })}>{Object.entries(SUBJECTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Statut"><select className="field" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as Course['status'] })}><option value="a_faire">À faire</option><option value="en_cours">En cours</option><option value="termine">Terminé</option></select></Field>
      </div>
      <Field label={`Progression : ${f.progress || 0} %`}><input type="range" min={0} max={100} step={5} className="w-full accent-[var(--accent)]" value={f.progress || 0} onChange={(e) => setF({ ...f, progress: Number(e.target.value) })} /></Field>
      <Field label="Notes"><textarea className="field" value={f.notes || ''} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
    </Sheet>
  )
}
