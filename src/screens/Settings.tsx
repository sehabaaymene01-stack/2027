import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { User, Palette, Quote, Bell, Lock, Database, Smartphone, Info, ChevronRight, Moon, Sun, Download, Upload, Trash2, Plus, ShieldCheck, AlertTriangle, Target, Share, SquarePlus } from 'lucide-react'
import { db, TABLE_NAMES, getKV, setKV } from '../db/db'
import { useKV, useKVState, useTheme } from '../app/hooks'
import { useRoute, navigate } from '../app/router'
import { useLock } from '../app/Lock'
import { Page, Card, Section, Button, Field, Toggle, Sheet, List, Badge, useAction, useUI, cx } from '../components/ui'
import { DEFAULT_PROFILE, DEFAULT_REMINDERS, DEFAULT_SECURITY, DEFAULT_DASHBOARD, QUOTES, type Profile, type ReminderSettings, type SecuritySettings, type DashboardSettings } from '../lib/settings'
import { hashPin, verifyPin, encryptJSON, decryptJSON, isEncryptedPayload } from '../lib/crypto'
import { createBackup, validateBackup, restoreBackup, downloadJSON, type BackupFile, type ValidationResult } from '../lib/backup'
import { today } from '../lib/dates'

type Tab = 'profil' | 'apparence' | 'motivation' | 'rappels' | 'securite' | 'donnees' | 'installation' | 'apropos'
const MENU: { tab: Tab; label: string; hint: string; icon: typeof User }[] = [
  { tab: 'profil', label: 'Profil', hint: 'Nom, date de départ, horaires', icon: User },
  { tab: 'apparence', label: 'Apparence & accueil', hint: 'Thème, éléments du tableau de bord', icon: Palette },
  { tab: 'motivation', label: 'Citations', hint: 'Tes phrases de motivation', icon: Quote },
  { tab: 'rappels', label: 'Rappels', hint: 'Planification, journal, prières', icon: Bell },
  { tab: 'securite', label: 'Sécurité', hint: 'Code PIN, modules protégés', icon: Lock },
  { tab: 'donnees', label: 'Sauvegarde & données', hint: 'Exporter, restaurer, réinitialiser', icon: Database },
  { tab: 'installation', label: 'Installer sur iPhone', hint: 'Guide d’installation', icon: Smartphone },
  { tab: 'apropos', label: 'À propos & limites', hint: 'Confidentialité, fonctionnement hors ligne', icon: Info },
]

export default function Settings() {
  const { query } = useRoute()
  const tab = query.get('tab') as Tab | null
  const item = MENU.find((m) => m.tab === tab)
  if (!item)
    return (
      <Page backTo="/more" eyebrow="Réglages" title="Paramètres">
        <List>
          {MENU.map((m) => (
            <button key={m.tab} onClick={() => navigate(`/settings?tab=${m.tab}`)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent-soft text-accent"><m.icon size={18} /></span>
              <span className="flex-1"><span className="block text-[15px] font-medium">{m.label}</span><span className="text-[12.5px] text-muted">{m.hint}</span></span>
              <ChevronRight size={18} className="text-muted" />
            </button>
          ))}
        </List>
        <button onClick={() => navigate('/goals')} className="card flex w-full items-center gap-3 p-4 text-left">
          <Target size={18} className="text-accent" /><span className="flex-1 text-[14.5px]">Gérer mes objectifs (archiver, reprioriser…)</span><ChevronRight size={18} className="text-muted" />
        </button>
        <p className="text-center text-[12px] text-muted">Langue : français · Données stockées uniquement sur cet appareil</p>
      </Page>
    )
  return (
    <Page backTo="/settings" eyebrow="Paramètres" title={item.label}>
      {tab === 'profil' && <ProfileTab />}
      {tab === 'apparence' && <AppearanceTab />}
      {tab === 'motivation' && <QuotesTab />}
      {tab === 'rappels' && <RemindersTab />}
      {tab === 'securite' && <SecurityTab />}
      {tab === 'donnees' && <DataTab />}
      {tab === 'installation' && <InstallTab />}
      {tab === 'apropos' && <AboutTab />}
    </Page>
  )
}

// ---------------- Profil ----------------
function ProfileTab() {
  const [p, setP] = useKVState<Profile>('profile', DEFAULT_PROFILE)
  const [f, setF] = useState<Profile | null>(null)
  const run = useAction()
  useEffect(() => { if (p && !f) setF(p) }, [p, f])
  if (!f) return null
  return (
    <>
      <Field label="Prénom"><input className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ton prénom" /></Field>
      <Field label="Date de départ de la transformation"><input className="field" type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Réveil"><input className="field" type="time" value={f.wakeTime} onChange={(e) => setF({ ...f, wakeTime: e.target.value })} /></Field>
        <Field label="Coucher"><input className="field" type="time" value={f.sleepTime} onChange={(e) => setF({ ...f, sleepTime: e.target.value })} /></Field>
      </div>
      <Button className="w-full" onClick={() => run(() => setP(f), 'Profil enregistré')}>Enregistrer</Button>
    </>
  )
}

// ---------------- Apparence ----------------
function AppearanceTab() {
  const [theme, setTheme] = useTheme()
  const [d, setD] = useKVState<DashboardSettings>('dashboard', DEFAULT_DASHBOARD)
  if (!d) return null
  const upd = (patch: Partial<DashboardSettings>) => setD({ ...d, ...patch })
  return (
    <>
      <Section title="Thème">
        <div className="grid grid-cols-2 gap-2.5">
          {(['dark', 'light'] as const).map((t) => (
            <button key={t} onClick={() => setTheme(t)} className={cx('card flex flex-col items-center gap-2 p-4', theme === t && '!border-accent')}>
              <span className="grid h-14 w-full place-items-center rounded-xl border border-line" style={{ background: t === 'dark' ? '#090B0A' : '#F5F5F0', color: t === 'dark' ? '#B7F500' : '#789E00' }}>{t === 'dark' ? <Moon size={20} /> : <Sun size={20} />}</span>
              <span className={cx('text-[14px] font-medium', theme === t && 'text-accent')}>{t === 'dark' ? 'Sombre' : 'Clair'}</span>
            </button>
          ))}
        </div>
      </Section>
      <Section title="Tableau de bord">
        <Card className="!py-1">
          <Toggle checked={d.showScore} onChange={(showScore) => upd({ showScore })} label="Score de transformation" />
          <Toggle checked={d.showNextAction} onChange={(showNextAction) => upd({ showNextAction })} label="Ta prochaine action" />
          <Toggle checked={d.showStats} onChange={(showStats) => upd({ showStats })} label="Statistiques rapides" />
          <Toggle checked={d.showMotivation} onChange={(showMotivation) => upd({ showMotivation })} label="Citation du jour" />
        </Card>
      </Section>
    </>
  )
}

// ---------------- Citations ----------------
function QuotesTab() {
  const [quotes, setQuotes] = useKVState<string[]>('customQuotes', [])
  const [v, setV] = useState('')
  const run = useAction()
  const add = () => run(async () => {
    if (!v.trim()) throw new Error('Écris une citation.')
    await setQuotes([...(quotes || []), v.trim()])
    setV('')
  }, 'Citation ajoutée')
  return (
    <>
      <div className="flex gap-2"><input className="field" placeholder="Ta citation" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} /><Button onClick={add} aria-label="Ajouter"><Plus size={18} /></Button></div>
      {(quotes || []).length > 0 && (
        <Section title="Mes citations">
          <List>{quotes!.map((q, i) => <div key={i} className="flex items-start gap-3 px-4 py-3"><span className="flex-1 text-[14.5px]">« {q} »</span><button className="text-muted" aria-label="Supprimer" onClick={() => setQuotes(quotes!.filter((_, j) => j !== i))}><Trash2 size={15} /></button></div>)}</List>
        </Section>
      )}
      <Section title="Citations intégrées">
        <Card className="space-y-2 text-[13.5px] text-muted">{QUOTES.map((q) => <p key={q}>« {q} »</p>)}</Card>
      </Section>
      <p className="text-[12px] text-muted">La citation du jour alterne entre les citations intégrées et les tiennes.</p>
    </>
  )
}

// ---------------- Rappels ----------------
const PRAYERS = [['fajr', 'Fajr'], ['dhuhr', 'Dhuhr'], ['asr', 'Asr'], ['maghrib', 'Maghrib'], ['isha', 'Isha']] as const
function RemindersTab() {
  const [r, setR] = useKVState<ReminderSettings>('reminders', DEFAULT_REMINDERS)
  const [perm, setPerm] = useState<string>(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported')
  const { toast } = useUI()
  if (!r) return null
  const upd = (patch: Partial<ReminderSettings>) => setR({ ...r, ...patch })
  const ask = async () => {
    if (typeof Notification === 'undefined') return toast('Les notifications ne sont pas disponibles ici. Sur iPhone, installe d’abord l’app sur l’écran d’accueil (iOS 16.4 ou plus).', 'error')
    const p = await Notification.requestPermission()
    setPerm(p)
    toast(p === 'granted' ? 'Notifications autorisées' : 'Notifications refusées', p === 'granted' ? 'success' : 'error')
  }
  return (
    <>
      <Card className="border-warn/40 text-[13.5px]">
        <div className="mb-1 flex items-center gap-1.5 font-semibold"><AlertTriangle size={15} className="text-warn" /> Comment fonctionnent les rappels</div>
        <p className="text-muted">Tes données restent sur ton iPhone, sans serveur. Les rappels s’affichent donc <b className="text-text">quand l’application est ouverte</b> (bannière en haut de l’écran, et notification système si tu l’autorises). iOS ne permet pas à une application web sans serveur de programmer des notifications à l’avance lorsqu’elle est fermée. Pour des alarmes garanties (prières, réveil), utilise aussi l’app Horloge ou Rappels d’iOS.</p>
      </Card>
      <Card className="!py-1">
        <Toggle checked={r.enabled} onChange={(enabled) => upd({ enabled })} label="Activer les rappels dans l’app" />
      </Card>
      <Card className="flex items-center justify-between gap-3">
        <div className="text-[14px]"><div className="font-medium">Notifications système</div><div className="text-[12.5px] text-muted">{{ granted: 'Autorisées', denied: 'Refusées (modifiable dans Réglages iOS)', default: 'Non demandées', unsupported: 'Non disponibles sur ce navigateur' }[perm] || perm}</div></div>
        {perm !== 'granted' && perm !== 'unsupported' && perm !== 'denied' && <Button size="sm" variant="soft" onClick={ask}>Autoriser</Button>}
      </Card>
      {r.enabled && (
        <>
          <Section title="Rappels quotidiens">
            <Card className="space-y-3">
              <TimeRow label="Planifier ma journée" value={r.planning} onChange={(planning) => upd({ planning })} />
              <TimeRow label="Écrire dans mon journal" value={r.journal} onChange={(journal) => upd({ journal })} />
            </Card>
            <Card className="!py-1">
              <Toggle checked={r.weeklyReview} onChange={(weeklyReview) => upd({ weeklyReview })} label="Bilan hebdomadaire (dimanche)" />
              <Toggle checked={r.monthlyReview} onChange={(monthlyReview) => upd({ monthlyReview })} label="Bilan mensuel (dernier jour du mois)" />
              <Toggle checked={r.deadlines} onChange={(deadlines) => upd({ deadlines })} label="Échéances administratives et événements" />
            </Card>
          </Section>
          <Section title="Heures de prière">
            <p className="-mt-1 text-[12.5px] text-muted">Saisis toi-même les horaires de ta ville : l’application ne les calcule pas et n’utilise pas ta position.</p>
            <Card className="space-y-3">{PRAYERS.map(([k, l]) => <TimeRow key={k} label={l} value={r.prayers[k]} onChange={(v) => { const prayers = { ...r.prayers }; if (v) prayers[k] = v; else delete prayers[k]; upd({ prayers }) }} />)}</Card>
          </Section>
          <p className="text-[12px] text-muted">Les rappels d’habitudes et de tâches se règlent dans chaque habitude ou tâche.</p>
        </>
      )}
    </>
  )
}

function TimeRow({ label, value, onChange }: { label: string; value?: string; onChange: (v: string | undefined) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[14.5px]">{label}</span>
      <div className="flex items-center gap-1.5">
        <input className="field !w-28 !py-2" type="time" value={value || ''} onChange={(e) => onChange(e.target.value || undefined)} />
        {value && <button className="text-muted" aria-label={`Retirer ${label}`} onClick={() => onChange(undefined)}><Trash2 size={15} /></button>}
      </div>
    </div>
  )
}

// ---------------- Sécurité ----------------
const LOCKABLE = [['proprete', 'Propreté'], ['journal', 'Journal'], ['liberte', 'Liberté'], ['relations', 'Relations']] as const
function SecurityTab() {
  const [s, setS] = useKVState<SecuritySettings>('security', DEFAULT_SECURITY)
  const [mode, setMode] = useState<'set' | 'change' | 'remove' | null>(null)
  const { lock } = useLock()
  if (!s) return null
  const upd = (patch: Partial<SecuritySettings>) => setS({ ...s, ...patch })
  return (
    <>
      <Card className="text-[13.5px]">
        <div className="mb-1 flex items-center gap-1.5 font-semibold"><ShieldCheck size={16} className="text-accent" /> Ce que fait le code PIN</div>
        <p className="text-muted">Le code PIN <b className="text-text">verrouille l’accès à l’interface</b> (toute l’app ou certains modules). Il n’est stocké que sous forme hachée (PBKDF2). <b className="text-text">Il ne chiffre pas la base de données</b> : une personne ayant accès à ton iPhone déverrouillé et à des outils techniques pourrait lire les données du navigateur. Protège surtout ton iPhone par un code et Face ID. Pour des sauvegardes illisibles sans mot de passe, utilise l’export chiffré (AES-256).</p>
      </Card>
      <Card className="!py-1">
        <div className="flex items-center justify-between py-3">
          <span className="text-[14.5px]">Code PIN</span>
          {s.pin ? <Badge tone="accent">Activé</Badge> : <Badge>Désactivé</Badge>}
        </div>
      </Card>
      {s.pin ? (
        <div className="grid grid-cols-2 gap-2"><Button variant="soft" onClick={() => setMode('change')}>Changer le code</Button><Button variant="danger" onClick={() => setMode('remove')}>Supprimer</Button></div>
      ) : (
        <Button className="w-full" onClick={() => setMode('set')}>Définir un code PIN</Button>
      )}
      {s.pin && (
        <>
          <Section title="Protection">
            <Card className="!py-1">
              <Toggle checked={s.lockApp} onChange={(lockApp) => upd({ lockApp })} label="Verrouiller toute l’application" hint="Le code est demandé à l’ouverture." />
              {LOCKABLE.map(([k, l]) => <Toggle key={k} checked={s.lockApp || s.lockedModules.includes(k)} onChange={(v) => upd({ lockedModules: v ? [...new Set([...s.lockedModules, k])] : s.lockedModules.filter((x) => x !== k) })} label={`Protéger : ${l}`} />)}
            </Card>
          </Section>
          <Field label="Verrouillage automatique après">
            <select className="field" value={s.autoLockMinutes} onChange={(e) => upd({ autoLockMinutes: Number(e.target.value) })}>{[0, 1, 5, 15, 30, 60].map((m) => <option key={m} value={m}>{m === 0 ? 'Immédiatement' : `${m} min en arrière-plan`}</option>)}</select>
          </Field>
          <Button variant="outline" className="w-full" onClick={lock}><Lock size={16} /> Verrouiller maintenant</Button>
        </>
      )}
      <PinSheet mode={mode} onClose={() => setMode(null)} sec={s} save={setS} />
    </>
  )
}

function PinSheet({ mode, onClose, sec, save }: { mode: 'set' | 'change' | 'remove' | null; onClose: () => void; sec: SecuritySettings; save: (s: SecuritySettings) => Promise<void> }) {
  const run = useAction()
  const [cur, setCur] = useState('')
  const [p1, setP1] = useState('')
  const [p2, setP2] = useState('')
  useEffect(() => { setCur(''); setP1(''); setP2('') }, [mode])
  const go = async () => {
    const ok = await run(async () => {
      if (mode !== 'set') {
        if (!sec.pin || !(await verifyPin(cur, sec.pin))) throw new Error('Code actuel incorrect.')
      }
      if (mode === 'remove') return save({ ...sec, pin: undefined, lockApp: false })
      if (!/^\d{4,6}$/.test(p1)) throw new Error('Le code doit contenir 4 à 6 chiffres.')
      if (p1 !== p2) throw new Error('Les deux codes ne correspondent pas.')
      await save({ ...sec, pin: await hashPin(p1) })
    }, mode === 'remove' ? 'Code supprimé' : 'Code enregistré')
    if (ok) onClose()
  }
  const pinInput = (v: string, on: (v: string) => void, ph: string) => <input className="field tracking-[0.5em]" inputMode="numeric" type="password" maxLength={6} autoComplete="off" placeholder={ph} value={v} onChange={(e) => on(e.target.value.replace(/\D/g, ''))} />
  return (
    <Sheet open={!!mode} onClose={onClose} title={mode === 'set' ? 'Nouveau code PIN' : mode === 'change' ? 'Changer le code' : 'Supprimer le code'} footer={<Button className="w-full" variant={mode === 'remove' ? 'danger' : 'primary'} onClick={go}>Valider</Button>}>
      {mode !== 'set' && pinInput(cur, setCur, 'Code actuel')}
      {mode !== 'remove' && pinInput(p1, setP1, 'Nouveau code (4 à 6 chiffres)')}
      {mode !== 'remove' && pinInput(p2, setP2, 'Confirme le code')}
      <p className="text-[12.5px] text-muted">Il n’existe aucun moyen de récupérer un code oublié, car rien n’est envoyé sur un serveur. En cas d’oubli, seule une réinitialisation (avec perte des données non sauvegardées) ou la restauration d’une sauvegarde permet de retrouver l’accès.</p>
    </Sheet>
  )
}

// ---------------- Données ----------------
function DataTab() {
  const run = useAction()
  const { confirm, toast } = useUI()
  const lastBackup = useKV<string | null>('lastBackupAt', null)
  const lastRestore = useKV<string | null>('lastRestoreAt', null)
  const counts = useLiveQuery(async () => {
    let n = 0
    for (const t of TABLE_NAMES) if (t !== 'kv') n += await db.table(t).count()
    return n
  })
  const [storage, setStorage] = useState<{ usage?: number; persisted?: boolean } | null>(null)
  const [encOpen, setEncOpen] = useState(false)
  const [pending, setPending] = useState<{ raw: unknown; encrypted: boolean } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    void (async () => {
      const est = await navigator.storage?.estimate?.()
      const persisted = await navigator.storage?.persisted?.()
      setStorage({ usage: est?.usage, persisted })
    })()
  }, [])

  const exportPlain = () => run(async () => {
    const b = await createBackup()
    downloadJSON(b, `2027-sauvegarde-${today()}.json`)
    await setKV('lastBackupAt', b.createdAt)
  }, 'Sauvegarde exportée')

  const onFile = async (file: File) => {
    try {
      const raw = JSON.parse(await file.text())
      setPending({ raw, encrypted: isEncryptedPayload(raw) })
    } catch {
      toast('Ce fichier n’est pas un JSON valide.', 'error')
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  const doRestore = async (v: ValidationResult) => {
    const b = v.backup as BackupFile
    const total = Object.values(b.counts || {}).reduce((a, n) => a + n, 0)
    const okConfirm = await confirm({
      title: 'Restaurer cette sauvegarde ?',
      text: `Sauvegarde du ${new Date(b.createdAt).toLocaleString('fr-FR')} · ${total} éléments.${v.alreadyImported ? '\n\nAttention : cette sauvegarde a déjà été importée sur cet appareil.' : ''}\n\nToutes les données actuelles seront remplacées (y compris le code PIN et les réglages de la sauvegarde). Exporte d’abord une sauvegarde si besoin.`,
      confirm: 'Remplacer mes données',
      danger: true,
      requireText: 'RESTAURER',
    })
    if (!okConfirm) return
    const ok = await run(() => restoreBackup(b), 'Données restaurées')
    if (ok) setTimeout(() => window.location.reload(), 600)
  }

  const reset = async () => {
    const ok = await confirm({ title: 'Tout effacer ?', text: 'Toutes tes données (objectifs, habitudes, journal, finances, photos…) seront définitivement supprimées de cet appareil. Cette action est irréversible.', confirm: 'Tout effacer', danger: true, requireText: 'EFFACER' })
    if (!ok) return
    const done = await run(async () => {
      await db.transaction('rw', TABLE_NAMES.map((n) => db.table(n)), async () => {
        for (const n of TABLE_NAMES) await db.table(n).clear()
      })
      try { localStorage.removeItem('ne-theme') } catch { /* ignore */ }
    }, 'Données effacées')
    if (done) setTimeout(() => { window.location.hash = '/'; window.location.reload() }, 500)
  }

  return (
    <>
      <Card className="text-[13.5px]">
        <div className="grid grid-cols-2 gap-y-2">
          <span className="text-muted">Éléments enregistrés</span><span className="text-right tabular">{counts ?? '…'}</span>
          <span className="text-muted">Espace utilisé</span><span className="text-right tabular">{storage?.usage !== undefined ? `${(storage.usage / 1024 / 1024).toFixed(1)} Mo` : '—'}</span>
          <span className="text-muted">Stockage persistant</span><span className="text-right">{storage?.persisted === undefined ? '—' : storage.persisted ? 'Oui' : 'Non garanti'}</span>
          <span className="text-muted">Dernière sauvegarde</span><span className="text-right">{lastBackup ? new Date(lastBackup).toLocaleDateString('fr-FR') : 'Jamais'}</span>
          {lastRestore && <><span className="text-muted">Dernière restauration</span><span className="text-right">{new Date(lastRestore).toLocaleDateString('fr-FR')}</span></>}
        </div>
      </Card>
      <Card className="border-warn/40 text-[13px] text-muted">
        <b className="text-text">Fais une sauvegarde régulièrement</b> (par exemple chaque dimanche) et enregistre-la dans Fichiers ou iCloud Drive. Si tu supprimes l’app de l’écran d’accueil ou effaces les données de Safari, les données locales sont perdues. iOS peut aussi effacer les données d’un site web non installé et inutilisé pendant plusieurs semaines.
      </Card>
      <Section title="Exporter">
        <Button className="w-full" onClick={exportPlain}><Download size={17} /> Exporter une sauvegarde (JSON)</Button>
        <Button variant="soft" className="w-full" onClick={() => setEncOpen(true)}><Lock size={16} /> Exporter une sauvegarde chiffrée</Button>
      </Section>
      <Section title="Restaurer">
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
        <Button variant="outline" className="w-full" onClick={() => fileRef.current?.click()}><Upload size={17} /> Importer une sauvegarde</Button>
        <p className="text-[12px] text-muted">Le fichier est vérifié avant toute modification : format, version, identifiants en double, somme de contrôle. Tu dois ensuite confirmer.</p>
      </Section>
      <Section title="Zone sensible">
        <Button variant="danger" className="w-full" onClick={reset}><Trash2 size={17} /> Réinitialiser l’application</Button>
      </Section>
      <EncryptSheet open={encOpen} onClose={() => setEncOpen(false)} />
      <ImportSheet pending={pending} onClose={() => setPending(null)} onValid={async (v) => { setPending(null); await doRestore(v) }} />
    </>
  )
}

function EncryptSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const run = useAction()
  const [p1, setP1] = useState('')
  const [p2, setP2] = useState('')
  useEffect(() => { setP1(''); setP2('') }, [open])
  const go = async () => {
    const ok = await run(async () => {
      if (p1.length < 8) throw new Error('Choisis un mot de passe d’au moins 8 caractères.')
      if (p1 !== p2) throw new Error('Les mots de passe ne correspondent pas.')
      const b = await createBackup()
      downloadJSON(await encryptJSON(b, p1), `2027-sauvegarde-chiffree-${today()}.json`)
      await setKV('lastBackupAt', b.createdAt)
    }, 'Sauvegarde chiffrée exportée')
    if (ok) onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="Sauvegarde chiffrée" footer={<Button className="w-full" onClick={go}>Chiffrer et exporter</Button>}>
      <p className="text-[13.5px] text-muted">Le fichier est chiffré avec AES-256-GCM, à partir d’une clé dérivée de ton mot de passe (PBKDF2). Sans ce mot de passe, la sauvegarde est illisible, y compris pour toi : <b className="text-text">il n’existe aucun moyen de le récupérer</b>.</p>
      <input className="field" type="password" autoComplete="new-password" placeholder="Mot de passe (8 caractères min.)" value={p1} onChange={(e) => setP1(e.target.value)} />
      <input className="field" type="password" autoComplete="new-password" placeholder="Confirme le mot de passe" value={p2} onChange={(e) => setP2(e.target.value)} />
    </Sheet>
  )
}

function ImportSheet({ pending, onClose, onValid }: { pending: { raw: unknown; encrypted: boolean } | null; onClose: () => void; onValid: (v: ValidationResult) => void }) {
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const check = async (raw: unknown) => {
    setBusy(true)
    const v = await validateBackup(raw)
    setBusy(false)
    if (v.ok) onValid(v)
    else setErrors(v.errors)
  }
  useEffect(() => {
    setPw('')
    setErrors([])
    if (pending && !pending.encrypted) void check(pending.raw)
  }, [pending]) // eslint-disable-line react-hooks/exhaustive-deps
  const decrypt = async () => {
    if (!pending) return
    setBusy(true)
    try {
      const raw = await decryptJSON(pending.raw as Parameters<typeof decryptJSON>[0], pw)
      await check(raw)
    } catch (e) {
      setErrors([(e as Error).message])
    }
    setBusy(false)
  }
  return (
    <Sheet open={!!pending} onClose={onClose} title="Importer une sauvegarde" footer={pending?.encrypted && !errors.length ? <Button className="w-full" disabled={busy || !pw} onClick={decrypt}>{busy ? 'Déchiffrement…' : 'Déchiffrer'}</Button> : <Button variant="soft" className="w-full" onClick={onClose}>Fermer</Button>}>
      {pending?.encrypted && !errors.length && <><p className="text-[13.5px] text-muted">Cette sauvegarde est chiffrée. Saisis son mot de passe.</p><input className="field" type="password" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Mot de passe" /></>}
      {busy && !pending?.encrypted && <p className="text-[14px] text-muted">Vérification…</p>}
      {errors.length > 0 && (
        <Card className="border-danger/40">
          <div className="mb-1 font-semibold text-danger">Sauvegarde refusée</div>
          <ul className="list-disc space-y-0.5 pl-5 text-[13.5px]">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
          <p className="mt-2 text-[12.5px] text-muted">Aucune donnée n’a été modifiée.</p>
          {pending?.encrypted && <Button size="sm" variant="soft" className="mt-2" onClick={() => setErrors([])}>Réessayer</Button>}
        </Card>
      )}
    </Sheet>
  )
}

// ---------------- Installation ----------------
function InstallTab() {
  const standalone = typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone)
  return (
    <>
      {standalone ? <Card className="!border-accent/50 text-[14px]"><ShieldCheck size={18} className="mb-1 text-accent" />L’application est installée sur ton écran d’accueil.</Card> : null}
      <Card>
        <ol className="space-y-4 text-[14.5px]">
          <li className="flex gap-3"><Step n={1} /><span>Ouvre cette page dans <b>Safari</b> sur ton iPhone.</span></li>
          <li className="flex gap-3"><Step n={2} /><span>Touche le bouton <b>Partager</b> <Share size={15} className="inline -mt-1 text-accent" /> en bas de l’écran.</span></li>
          <li className="flex gap-3"><Step n={3} /><span>Fais défiler et choisis <b>« Sur l’écran d’accueil »</b> <SquarePlus size={15} className="inline -mt-1 text-accent" />.</span></li>
          <li className="flex gap-3"><Step n={4} /><span>Touche <b>Ajouter</b>. L’icône « 2027 » apparaît sur ton écran d’accueil.</span></li>
          <li className="flex gap-3"><Step n={5} /><span>Ouvre toujours l’app <b>depuis cette icône</b> : c’est là que tes données sont conservées (elles sont séparées de celles de Safari).</span></li>
        </ol>
      </Card>
      <Card className="text-[13px] text-muted">
        <p>Une fois installée, l’application fonctionne <b className="text-text">hors ligne</b>. Quand une nouvelle version est disponible, un message te propose de la mettre à jour ; tes données sont conservées.</p>
        <p className="mt-2">Si tu avais déjà utilisé l’app dans Safari avant de l’installer, exporte une sauvegarde depuis Safari puis importe-la dans l’app installée.</p>
      </Card>
    </>
  )
}
const Step = ({ n }: { n: number }) => <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-[12.5px] font-bold text-accent-ink">{n}</span>

// ---------------- À propos ----------------
function AboutTab() {
  const [bytes, setBytes] = useState<string>('')
  useEffect(() => { void getKV<string>('seedVersion', '').then(setBytes) }, [])
  return (
    <>
      <Card className="text-[14px]">
        <div className="text-lg font-bold">2027 — Nouvelle Ère</div>
        <div className="text-[12.5px] text-muted">Version 1.0.0 · données v{db.verno}{bytes ? ` · contenu initial v${bytes}` : ''}</div>
      </Card>
      <Section title="Confidentialité">
        <Card className="space-y-2 text-[13.5px] text-muted">
          <p><b className="text-text">Stockage local uniquement.</b> Toutes tes données sont enregistrées dans la base IndexedDB de cet appareil. Aucun compte, aucune synchronisation, aucun serveur, aucun outil d’analyse.</p>
          <p>L’application ne contacte aucun service tiers. Les photos que tu ajoutes restent sur ton iPhone.</p>
          <p>Les sauvegardes que tu exportes sont des fichiers que toi seul contrôles. Préfère l’export chiffré si tu les stockes dans un cloud.</p>
        </Card>
      </Section>
      <Section title="Limites à connaître">
        <Card className="space-y-2 text-[13.5px] text-muted">
          <p>• Les rappels apparaissent quand l’app est ouverte ; iOS ne permet pas les notifications programmées sans serveur.</p>
          <p>• Le code PIN protège l’accès à l’interface mais ne chiffre pas la base de données.</p>
          <p>• Pas de synchronisation entre appareils : utilise l’export / import pour changer de téléphone.</p>
          <p>• Les informations de santé, de sevrage tabagique ou administratives sont des aides au suivi, pas des avis médicaux ou juridiques. Vérifie toujours les exigences officielles auprès des administrations concernées.</p>
          <p>• Les horaires de prière ne sont pas calculés : tu les saisis toi-même.</p>
        </Card>
      </Section>
    </>
  )
}
