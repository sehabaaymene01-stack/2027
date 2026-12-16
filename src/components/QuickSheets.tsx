import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { X } from 'lucide-react'
import { db, uid, now } from '../db/db'
import type { JournalEntry, JournalType, PersonalTransaction, BusinessTransaction, MoodRecord } from '../db/types'
import { Sheet, Field, Button, NumberInput, Segmented, useAction, useUI, cx } from './ui'
import { BlobImage, ImagePicker } from './BlobImage'
import { today } from '../lib/dates'

// ---------------- État du jour ----------------
export const MOODS = ['😞', '😕', '😐', '🙂', '😄']
export const MOOD_LABELS = ['Difficile', 'Bas', 'Neutre', 'Bien', 'Excellent']

export function MoodSheet({ open, onClose, date = today() }: { open: boolean; onClose: () => void; date?: string }) {
  const run = useAction()
  const existing = useLiveQuery(() => db.moods.where('date').equals(date).first(), [date, open])
  const [mood, setMood] = useState(3)
  const [energy, setEnergy] = useState(3)
  const [note, setNote] = useState('')
  useEffect(() => {
    if (!open) return
    setMood(existing?.mood ?? 3)
    setEnergy(existing?.energy ?? 3)
    setNote(existing?.note ?? '')
  }, [open, existing])
  const save = async () => {
    const rec: MoodRecord = { id: existing?.id || uid(), date, mood, energy, note, updatedAt: now() }
    if (await run(() => db.moods.put(rec), 'État du jour enregistré')) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="Mon état du jour" footer={<Button className="w-full" onClick={save}>Enregistrer</Button>}>
      <Field label="Humeur">
        <div className="flex justify-between">
          {MOODS.map((m, i) => (
            <button key={i} onClick={() => setMood(i + 1)} className={cx('flex flex-col items-center gap-1 rounded-2xl px-2 py-2 transition', mood === i + 1 ? 'bg-accent-soft scale-110' : 'opacity-60')}>
              <span className="text-3xl">{m}</span>
              <span className="text-[11px] text-muted">{MOOD_LABELS[i]}</span>
            </button>
          ))}
        </div>
      </Field>
      <Field label={`Énergie : ${energy}/5`}>
        <input type="range" min={1} max={5} value={energy} onChange={(e) => setEnergy(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
      </Field>
      <Field label="Note (facultatif)">
        <textarea className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Comment te sens-tu ?" />
      </Field>
    </Sheet>
  )
}

// ---------------- Journal ----------------
export const DAILY_PROMPTS = [
  'Qu’ai-je accompli aujourd’hui ?',
  'Qu’ai-je appris ?',
  'De quoi suis-je reconnaissant ?',
  'Qu’aurais-je pu mieux faire ?',
  'Ai-je respecté mes priorités ?',
  'Qu’est-ce qui m’a distrait ?',
  'Quelle est ma priorité demain ?',
]

export const JOURNAL_TYPES: { value: JournalType; label: string }[] = [
  { value: 'quotidien', label: 'Bilan quotidien' },
  { value: 'libre', label: 'Écriture libre' },
  { value: 'gratitude', label: 'Gratitude' },
  { value: 'reflexion', label: 'Réflexion' },
  { value: 'lecon', label: 'Leçon apprise' },
  { value: 'souvenir', label: 'Souvenir' },
  { value: 'spirituel', label: 'Réflexion spirituelle' },
  { value: 'relation', label: 'Relation (privé)' },
  { value: 'famille', label: 'Famille' },
]

export function JournalSheet({ open, onClose, entry, defaults }: { open: boolean; onClose: () => void; entry?: JournalEntry; defaults?: Partial<JournalEntry> }) {
  const run = useAction()
  const { confirm } = useUI()
  const [f, setF] = useState<Partial<JournalEntry>>({})
  const [g, setG] = useState('')
  useEffect(() => {
    if (open) setF(entry ? { ...entry } : { date: today(), type: 'libre', title: '', content: '', gratitude: [], prompts: {}, photos: [], tags: [], private: false, ...defaults })
    setG('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  const set = (p: Partial<JournalEntry>) => setF((x) => ({ ...x, ...p }))
  const save = async () => {
    const hasContent = f.content?.trim() || Object.values(f.prompts || {}).some((v) => v.trim()) || f.gratitude?.length || f.photos?.length
    const ok = await run(async () => {
      if (!hasContent) throw new Error('L’entrée est vide.')
      const t = now()
      const rec: JournalEntry = {
        id: entry?.id || uid(),
        date: f.date || today(),
        type: f.type || 'libre',
        title: f.title?.trim() || '',
        content: f.content || '',
        mood: f.mood,
        gratitude: f.gratitude || [],
        prompts: f.prompts || {},
        photos: f.photos || [],
        tags: f.tags || [],
        private: f.type === 'relation' || !!f.private,
        createdAt: entry?.createdAt || t,
        updatedAt: t,
      }
      await db.journal.put(rec)
    }, 'Entrée enregistrée')
    if (ok) onClose()
  }
  const remove = async () => {
    if (entry && (await confirm({ title: 'Supprimer cette entrée ?', confirm: 'Supprimer', danger: true }))) {
      await run(() => db.journal.delete(entry.id), 'Entrée supprimée')
      onClose()
    }
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={entry ? 'Modifier l’entrée' : f.type === 'quotidien' ? 'Bilan quotidien' : 'Nouvelle entrée'}
      footer={
        <div className="flex gap-2">
          {entry && (
            <Button variant="danger" onClick={remove}>
              Supprimer
            </Button>
          )}
          <Button className="flex-1" onClick={save}>
            Enregistrer
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date">
          <input className="field" type="date" value={f.date || ''} onChange={(e) => set({ date: e.target.value })} />
        </Field>
        <Field label="Type">
          <select className="field" value={f.type} onChange={(e) => set({ type: e.target.value as JournalType })}>
            {JOURNAL_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Humeur">
        <div className="flex justify-between">
          {MOODS.map((m, i) => (
            <button key={i} onClick={() => set({ mood: f.mood === i + 1 ? undefined : i + 1 })} className={cx('rounded-xl px-2 py-1 text-2xl transition', f.mood === i + 1 ? 'bg-accent-soft' : 'opacity-50')}>
              {m}
            </button>
          ))}
        </div>
      </Field>
      {f.type === 'quotidien' ? (
        DAILY_PROMPTS.map((p) => (
          <Field key={p} label={p}>
            <textarea className="field !min-h-[64px]" value={f.prompts?.[p] || ''} onChange={(e) => set({ prompts: { ...f.prompts, [p]: e.target.value } })} />
          </Field>
        ))
      ) : (
        <>
          <input className="field font-medium" placeholder="Titre (facultatif)" value={f.title || ''} onChange={(e) => set({ title: e.target.value })} />
          <textarea className="field !min-h-[180px]" placeholder="Écris librement…" value={f.content || ''} onChange={(e) => set({ content: e.target.value })} />
        </>
      )}
      {(f.type === 'gratitude' || f.type === 'quotidien') && (
        <Field label="Gratitude">
          <div className="space-y-2">
            {(f.gratitude || []).map((x, i) => (
              <div key={i} className="flex items-center gap-2 rounded-xl bg-card2 px-3 py-2 text-[14px]">
                <span className="flex-1">{x}</span>
                <button onClick={() => set({ gratitude: f.gratitude!.filter((_, j) => j !== i) })} className="text-muted">
                  <X size={14} />
                </button>
              </div>
            ))}
            <input
              className="field"
              placeholder="Je suis reconnaissant pour… (Entrée)"
              value={g}
              onChange={(e) => setG(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && g.trim()) {
                  set({ gratitude: [...(f.gratitude || []), g.trim()] })
                  setG('')
                }
              }}
            />
          </div>
        </Field>
      )}
      <Field label="Photos">
        <div className="grid grid-cols-3 gap-2">
          {(f.photos || []).map((p, i) => (
            <div key={i} className="relative">
              <BlobImage blob={p} className="aspect-square w-full rounded-xl object-cover" />
              <button onClick={() => set({ photos: f.photos!.filter((_, j) => j !== i) })} className="absolute top-1 right-1 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white" aria-label="Retirer">
                <X size={12} />
              </button>
            </div>
          ))}
          <ImagePicker className="aspect-square w-full" onPick={(b) => set({ photos: [...(f.photos || []), b] })} />
        </div>
      </Field>
    </Sheet>
  )
}

// ---------------- Finances personnelles ----------------
export const EXPENSE_CATEGORIES = ['Alimentation', 'Transport', 'Logement', 'Factures', 'Santé', 'Vêtements', 'Loisirs', 'Famille', 'Éducation', 'Cadeaux', 'Abonnements', 'Autre']
export const INCOME_CATEGORIES = ['Salaire', 'Business', 'Prime', 'Cadeau', 'Autre']

export function MoneySheet({ open, onClose, tx, defaultType = 'expense' }: { open: boolean; onClose: () => void; tx?: PersonalTransaction; defaultType?: PersonalTransaction['type'] }) {
  const run = useAction()
  const { confirm } = useUI()
  const goals = useLiveQuery(() => db.savingsGoals.filter((g) => !g.archived).toArray(), []) || []
  const custom = useLiveQuery(async () => ((await db.kv.get('customExpenseCats'))?.value as string[]) || [], []) || []
  const [f, setF] = useState<Partial<PersonalTransaction>>({})
  useEffect(() => {
    if (open) setF(tx ? { ...tx } : { type: defaultType, date: today(), category: defaultType === 'income' ? 'Salaire' : defaultType === 'saving' ? 'Épargne' : 'Alimentation', note: '' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  const set = (p: Partial<PersonalTransaction>) => setF((x) => ({ ...x, ...p }))
  const cats = f.type === 'income' ? INCOME_CATEGORIES : [...EXPENSE_CATEGORIES, ...custom]
  const save = async () => {
    const ok = await run(async () => {
      if (!f.amount || f.amount <= 0) throw new Error('Indique un montant positif.')
      if (f.type === 'saving' && !f.savingsGoalId) throw new Error('Choisis l’objectif d’épargne.')
      await db.personalTx.put({ id: tx?.id || uid(), date: f.date || today(), type: f.type!, amount: f.amount, category: f.type === 'saving' ? 'Épargne' : f.category || 'Autre', note: f.note || '', savingsGoalId: f.type === 'saving' ? f.savingsGoalId : undefined, recurringId: tx?.recurringId, createdAt: tx?.createdAt || now() })
    }, 'Enregistré')
    if (ok) onClose()
  }
  const remove = async () => {
    if (tx && (await confirm({ title: 'Supprimer cette opération ?', confirm: 'Supprimer', danger: true }))) {
      await run(() => db.personalTx.delete(tx.id), 'Supprimée')
      onClose()
    }
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={tx ? 'Modifier l’opération' : 'Nouvelle opération'}
      footer={
        <div className="flex gap-2">
          {tx && (
            <Button variant="danger" onClick={remove}>
              Supprimer
            </Button>
          )}
          <Button className="flex-1" onClick={save}>
            Enregistrer
          </Button>
        </div>
      }
    >
      <Segmented value={f.type || 'expense'} onChange={(type) => set({ type, category: type === 'income' ? 'Salaire' : type === 'saving' ? 'Épargne' : 'Alimentation' })} options={[{ value: 'expense', label: 'Dépense' }, { value: 'income', label: 'Revenu' }, { value: 'saving', label: 'Épargne' }]} />
      <Field label="Montant (DA)">
        <NumberInput value={f.amount} onChange={(amount) => set({ amount })} placeholder="0" min={0} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date">
          <input className="field" type="date" value={f.date || ''} onChange={(e) => set({ date: e.target.value })} />
        </Field>
        {f.type === 'saving' ? (
          <Field label="Objectif d’épargne">
            <select className="field" value={f.savingsGoalId || ''} onChange={(e) => set({ savingsGoalId: e.target.value })}>
              <option value="">Choisir…</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <Field label="Catégorie">
            <select className="field" value={f.category} onChange={(e) => set({ category: e.target.value })}>
              {cats.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
        )}
      </div>
      <Field label="Note">
        <input className="field" value={f.note || ''} onChange={(e) => set({ note: e.target.value })} />
      </Field>
    </Sheet>
  )
}

// ---------------- Business ----------------
export const BIZ_EXPENSE_CATS: { value: string; label: string }[] = [
  { value: 'achat_produits', label: 'Achat de produits' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'livraison', label: 'Livraison' },
  { value: 'emballage', label: 'Emballage' },
  { value: 'outils', label: 'Outils & abonnements' },
  { value: 'autre', label: 'Autres coûts' },
]
export const BIZ_PRODUCT_CATS = ['Montres', 'Accessoires', 'Parfums', 'Autre']
export const bizCatLabel = (v: string) => BIZ_EXPENSE_CATS.find((c) => c.value === v)?.label || v

export function BizTxSheet({ open, onClose, tx, businessId, defaultType = 'sale' }: { open: boolean; onClose: () => void; tx?: BusinessTransaction; businessId?: string; defaultType?: BusinessTransaction['type'] }) {
  const run = useAction()
  const { confirm } = useUI()
  const businesses = useLiveQuery(() => db.businesses.filter((b) => !b.archived).sortBy('order'), []) || []
  const [f, setF] = useState<Partial<BusinessTransaction>>({})
  useEffect(() => {
    if (open) setF(tx ? { ...tx } : { type: defaultType, date: today(), quantity: defaultType === 'sale' ? 1 : 0, category: defaultType === 'sale' ? 'Montres' : 'achat_produits', note: '', businessId })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  useEffect(() => {
    if (open && !f.businessId && businesses.length) setF((x) => ({ ...x, businessId: businesses[0].id }))
  }, [open, businesses, f.businessId])
  const set = (p: Partial<BusinessTransaction>) => setF((x) => ({ ...x, ...p }))
  const save = async () => {
    const ok = await run(async () => {
      if (!f.businessId) throw new Error('Choisis une activité.')
      if (!f.amount || f.amount <= 0) throw new Error('Indique un montant positif.')
      await db.bizTx.put({ id: tx?.id || uid(), businessId: f.businessId, date: f.date || today(), type: f.type!, amount: f.amount, quantity: f.type === 'sale' ? Math.max(0, f.quantity || 0) : 0, category: f.category || 'autre', note: f.note || '', createdAt: tx?.createdAt || now() })
    }, f.type === 'sale' ? 'Vente enregistrée' : 'Enregistré')
    if (ok) onClose()
  }
  const remove = async () => {
    if (tx && (await confirm({ title: 'Supprimer cette opération ?', confirm: 'Supprimer', danger: true }))) {
      await run(() => db.bizTx.delete(tx.id), 'Supprimée')
      onClose()
    }
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={tx ? 'Modifier' : f.type === 'sale' ? 'Enregistrer une vente' : f.type === 'refund' ? 'Remboursement' : 'Dépense business'}
      footer={
        <div className="flex gap-2">
          {tx && (
            <Button variant="danger" onClick={remove}>
              Supprimer
            </Button>
          )}
          <Button className="flex-1" onClick={save}>
            Enregistrer
          </Button>
        </div>
      }
    >
      <Segmented value={f.type || 'sale'} onChange={(type) => set({ type, category: type === 'sale' ? 'Montres' : type === 'expense' ? 'achat_produits' : 'remboursement', quantity: type === 'sale' ? 1 : 0 })} options={[{ value: 'sale', label: 'Vente' }, { value: 'expense', label: 'Dépense' }, { value: 'refund', label: 'Rembours.' }]} />
      <Field label="Activité">
        <select className="field" value={f.businessId || ''} onChange={(e) => set({ businessId: e.target.value })}>
          {businesses.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Montant (DA)">
          <NumberInput value={f.amount} onChange={(amount) => set({ amount })} placeholder="0" min={0} />
        </Field>
        {f.type === 'sale' ? (
          <Field label="Articles vendus">
            <NumberInput value={f.quantity} onChange={(quantity) => set({ quantity })} step="1" min={0} />
          </Field>
        ) : (
          <Field label="Date">
            <input className="field" type="date" value={f.date || ''} onChange={(e) => set({ date: e.target.value })} />
          </Field>
        )}
      </div>
      {f.type === 'sale' && (
        <Field label="Date">
          <input className="field" type="date" value={f.date || ''} onChange={(e) => set({ date: e.target.value })} />
        </Field>
      )}
      {f.type !== 'refund' && (
        <Field label={f.type === 'sale' ? 'Catégorie de produit' : 'Type de dépense'}>
          <select className="field" value={f.category} onChange={(e) => set({ category: e.target.value })}>
            {f.type === 'sale'
              ? BIZ_PRODUCT_CATS.map((c) => <option key={c}>{c}</option>)
              : BIZ_EXPENSE_CATS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
          </select>
        </Field>
      )}
      <Field label="Note">
        <input className="field" value={f.note || ''} onChange={(e) => set({ note: e.target.value })} placeholder={f.type === 'sale' ? 'Client, produit…' : ''} />
      </Field>
    </Sheet>
  )
}
