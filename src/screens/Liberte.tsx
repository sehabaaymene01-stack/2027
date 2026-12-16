import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Wind, Plus, X, Settings2, HeartHandshake } from 'lucide-react'
import { db, uid, now, getKV, setKV } from '../db/db'
import { useToday } from '../app/hooks'
import { Page, Card, Section, Stat, Button, Sheet, Field, NumberInput, List, Ring, useAction, useUI, cx } from '../components/ui'
import { liberteStats, fmtDA, LIBERTE_MILESTONES, type LiberteSettings } from '../lib/money'
import { fmtDate, today } from '../lib/dates'

const DEFAULT: LiberteSettings = { cigsPerDay: 0, packPrice: 0, cigsPerPack: 20, motivations: [] }
const TRIGGERS = ['Stress', 'Ennui', 'Café', 'Après un repas', 'Amis / entourage', 'Fatigue', 'Colère', 'Alcool', 'Habitude du moment', 'Autre']

export default function Liberte() {
  const t = useToday()
  const run = useAction()
  const { confirm } = useUI()
  const s = useLiveQuery(() => getKV<LiberteSettings>('liberte', DEFAULT))
  const relapses = useLiveQuery(() => db.smoking.orderBy('date').reverse().toArray()) || []
  const [setup, setSetup] = useState(false)
  const [relapse, setRelapse] = useState(false)
  const [mot, setMot] = useState('')
  if (!s) return null
  const st = liberteStats(s, relapses, t)
  const next = LIBERTE_MILESTONES.find((m) => m > st.currentStreak)
  const prev = [...LIBERTE_MILESTONES].reverse().find((m) => m <= st.currentStreak) || 0

  return (
    <Page backTo="/more" eyebrow="Liberté" title="Libre du tabac" subtitle="Chaque jour sans fumer est une victoire. Une chute n’efface jamais ton parcours." actions={<Button size="sm" variant="outline" onClick={() => setSetup(true)}><Settings2 size={15} /> Réglages</Button>}>
      {!st.started ? (
        <Card className="text-center">
          <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-accent-soft text-accent"><Wind size={26} /></div>
          <div className="text-lg font-semibold">{s.quitDate ? `Ta date d’arrêt : ${fmtDate(s.quitDate)}` : 'Choisis ta date d’arrêt'}</div>
          <p className="mt-1 text-[14px] text-muted">Indique aussi ta consommation habituelle pour estimer les cigarettes évitées et l’argent économisé.</p>
          <Button className="mt-4" onClick={() => setSetup(true)}>Configurer</Button>
        </Card>
      ) : (
        <>
          <Card>
            <div className="flex items-center gap-5">
              <Ring value={next ? (st.currentStreak - prev) / (next - prev) : 1} size={120} stroke={10}>
                <div className="text-center">
                  <div className="text-[34px] leading-none font-black tabular">{st.currentStreak}</div>
                  <div className="text-[11px] text-muted">jour{st.currentStreak > 1 ? 's' : ''}</div>
                </div>
              </Ring>
              <div className="flex-1">
                <div className="eyebrow">Série actuelle</div>
                <div className="mt-1 text-[15px]">{next ? `Prochaine étape : ${next} jours` : 'Toutes les étapes franchies !'}</div>
                <div className="mt-1 text-[13px] text-muted">Depuis le {fmtDate(s.quitDate)}</div>
              </div>
            </div>
          </Card>
          <div className="grid grid-cols-2 gap-2.5">
            <Stat label="Jours sans tabac (total)" value={st.smokeFreeDays} accent />
            <Stat label="Plus longue série" value={`${st.longestStreak} j`} />
            <Stat label="Cigarettes évitées" value={st.cigarettesAvoided ?? '—'} hint={st.cigarettesAvoided === null ? 'Indique ta consommation' : 'estimation'} />
            <Stat label="Argent économisé" value={st.moneySaved === null ? '—' : fmtDA(st.moneySaved)} hint={st.moneySaved === null ? 'Indique le prix du paquet' : 'estimation'} accent />
          </div>
          <p className="px-1 text-[11.5px] text-muted">Estimations basées sur ta consommation de référence. Les bienfaits sur la santé varient selon chaque personne et ne sont pas garantis ; parles-en à un professionnel de santé si besoin.</p>
          <Section title="Étapes">
            <div className="flex flex-wrap gap-2">
              {LIBERTE_MILESTONES.map((m) => (
                <span key={m} className={cx('rounded-full px-3 py-1.5 text-[13px] font-semibold', st.longestStreak >= m ? 'bg-accent text-accent-ink' : 'bg-card2 text-muted')}>{m} j</span>
              ))}
            </div>
          </Section>
          <Button variant="outline" className="w-full" onClick={() => setRelapse(true)}>J’ai fumé — enregistrer et repartir</Button>
        </>
      )}

      <Section title="Mes motivations">
        <List>
          {s.motivations.map((m, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3 text-[15px]">
              <span className="flex-1">💪 {m}</span>
              <button className="text-muted" aria-label="Retirer" onClick={() => run(() => setKV('liberte', { ...s, motivations: s.motivations.filter((_, j) => j !== i) }))}><X size={15} /></button>
            </div>
          ))}
          <div className="flex gap-2 p-3">
            <input className="field" placeholder="Pourquoi veux-tu être libre ?" value={mot} onChange={(e) => setMot(e.target.value)} />
            <Button variant="soft" onClick={async () => { if (mot.trim()) { await run(() => setKV('liberte', { ...s, motivations: [...s.motivations, mot.trim()] })); setMot('') } }}><Plus size={18} /></Button>
          </div>
        </List>
      </Section>

      {relapses.length > 0 && (
        <Section title="Historique & notes de rétablissement">
          <List>
            {relapses.map((r) => (
              <div key={r.id} className="px-4 py-3 text-[14px]">
                <div className="flex justify-between">
                  <span className="font-medium">{fmtDate(r.date)} · {r.count} cigarette(s)</span>
                  <button className="text-[12px] text-muted" onClick={async () => (await confirm({ title: 'Supprimer cet enregistrement ?', danger: true, confirm: 'Supprimer' })) && run(() => db.smoking.delete(r.id))}>Supprimer</button>
                </div>
                {r.trigger && <div className="text-muted">Déclencheur : {r.trigger}</div>}
                {r.plan && <div className="mt-1">Plan : {r.plan}</div>}
                {r.note && <div className="text-muted">{r.note}</div>}
              </div>
            ))}
          </List>
        </Section>
      )}
      <SetupSheet open={setup} onClose={() => setSetup(false)} s={s} />
      <RelapseSheet open={relapse} onClose={() => setRelapse(false)} />
    </Page>
  )
}

function SetupSheet({ open, onClose, s }: { open: boolean; onClose: () => void; s: LiberteSettings }) {
  const run = useAction()
  const [f, setF] = useState(s)
  useEffect(() => { if (open) setF({ ...s, quitDate: s.quitDate || today() }) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open={open} onClose={onClose} title="Réglages Liberté" footer={<Button className="w-full" onClick={async () => (await run(() => setKV('liberte', f), 'Enregistré')) && onClose()}>Enregistrer</Button>}>
      <Field label="Date d’arrêt"><input className="field" type="date" value={f.quitDate || ''} onChange={(e) => setF({ ...f, quitDate: e.target.value || undefined })} /></Field>
      <Field label="Cigarettes par jour (avant l’arrêt)"><NumberInput value={f.cigsPerDay || undefined} onChange={(v) => setF({ ...f, cigsPerDay: v || 0 })} min={0} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Prix du paquet (DA)"><NumberInput value={f.packPrice || undefined} onChange={(v) => setF({ ...f, packPrice: v || 0 })} min={0} /></Field>
        <Field label="Cigarettes par paquet"><NumberInput value={f.cigsPerPack || undefined} onChange={(v) => setF({ ...f, cigsPerPack: v || 0 })} min={1} /></Field>
      </div>
    </Sheet>
  )
}

function RelapseSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const run = useAction()
  const [step, setStep] = useState(0)
  const [f, setF] = useState({ date: today(), count: 1, trigger: '', note: '', plan: '' })
  useEffect(() => { if (open) { setStep(0); setF({ date: today(), count: 1, trigger: '', note: '', plan: '' }) } }, [open])
  const save = async () => {
    if (await run(() => db.smoking.add({ id: uid(), ...f, createdAt: now() }), 'Enregistré. On repart.')) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title={step === 0 ? 'Ce n’est pas un échec' : 'Ton nouveau plan'} footer={step === 0 ? <Button className="w-full" onClick={() => setStep(1)}>Continuer</Button> : <Button className="w-full" onClick={save}>Enregistrer et repartir</Button>}>
      {step === 0 ? (
        <>
          <div className="flex items-start gap-3 rounded-2xl bg-accent-soft p-4">
            <HeartHandshake className="shrink-0 text-accent" />
            <p className="text-[14.5px]">Une cigarette ne définit pas qui tu es. Tes jours sans tabac restent acquis. Ce qui compte maintenant, c’est la prochaine décision. Comprends ce qui s’est passé, puis repars.</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date"><input className="field" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
            <Field label="Nombre"><NumberInput value={f.count} onChange={(v) => setF({ ...f, count: Math.max(1, v || 1) })} min={1} step="1" /></Field>
          </div>
          <Field label="Qu’est-ce qui l’a déclenché ?">
            <div className="flex flex-wrap gap-2">
              {TRIGGERS.map((x) => <button key={x} onClick={() => setF({ ...f, trigger: x })} className={cx('rounded-full px-3 py-1.5 text-[13px]', f.trigger === x ? 'bg-ink text-bg' : 'bg-card2 text-muted')}>{x}</button>)}
            </div>
          </Field>
          <textarea className="field" placeholder="Que s’est-il passé ? (facultatif)" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        </>
      ) : (
        <>
          <p className="text-[14px] text-muted">La prochaine fois que « {f.trigger || 'ce moment'} » arrive, que feras-tu à la place ?</p>
          <textarea className="field" autoFocus placeholder="Ex. : boire un verre d’eau, sortir marcher 5 minutes, appeler quelqu’un…" value={f.plan} onChange={(e) => setF({ ...f, plan: e.target.value })} />
        </>
      )}
    </Sheet>
  )
}
