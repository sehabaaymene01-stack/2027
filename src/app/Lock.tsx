import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Lock, Delete } from 'lucide-react'
import { useKV } from './hooks'
import { DEFAULT_SECURITY, type SecuritySettings } from '../lib/settings'
import { verifyPin } from '../lib/crypto'
import { cx } from '../components/ui'

const LockCtx = createContext<{ unlocked: boolean; unlock: () => void; lock: () => void }>({ unlocked: false, unlock: () => {}, lock: () => {} })

export function LockProvider({ children }: { children: ReactNode }) {
  const [unlocked, setUnlocked] = useState(false)
  const sec = useKV<SecuritySettings>('security', DEFAULT_SECURITY)
  const hiddenAt = useRef<number | null>(null)
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) hiddenAt.current = Date.now()
      else if (hiddenAt.current && sec && Date.now() - hiddenAt.current > sec.autoLockMinutes * 60_000) setUnlocked(false)
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [sec])
  return <LockCtx.Provider value={{ unlocked, unlock: () => setUnlocked(true), lock: () => setUnlocked(false) }}>{children}</LockCtx.Provider>
}

export const useLock = () => useContext(LockCtx)

/** Protège un contenu par le code PIN si la sécurité l'exige. */
export function LockGate({ module, children }: { module?: string; children: ReactNode }) {
  const sec = useKV<SecuritySettings>('security', DEFAULT_SECURITY)
  const { unlocked, unlock } = useLock()
  if (!sec) return null
  const needs = !!sec.pin && (module ? sec.lockedModules.includes(module) || sec.lockApp : sec.lockApp)
  if (!needs || unlocked) return <>{children}</>
  return <PinPad onSuccess={unlock} sec={sec} />
}

function PinPad({ onSuccess, sec }: { onSuccess: () => void; sec: SecuritySettings }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const press = async (d: string) => {
    if (busy) return
    const next = (pin + d).slice(0, 6)
    setPin(next)
    setError(false)
    if (next.length >= 4 && sec.pin) {
      setBusy(true)
      const ok = await verifyPin(next, sec.pin)
      setBusy(false)
      if (ok) onSuccess()
      else if (next.length === 6) {
        setError(true)
        setPin('')
      }
    }
  }
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center px-8 pt-safe pb-safe">
      <div className="mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-accent-soft text-accent">
        <Lock size={26} />
      </div>
      <h1 className="text-xl font-bold">Espace protégé</h1>
      <p className="mt-1 text-center text-[14px] text-muted">Saisis ton code pour continuer.</p>
      <div className={cx('my-7 flex gap-3', error && 'animate-pulse')}>
        {Array.from({ length: 6 }).map((_, i) => (
          <span key={i} className={cx('h-3 w-3 rounded-full border border-line', i < pin.length && 'border-accent bg-accent', error && 'border-danger bg-danger')} />
        ))}
      </div>
      {error && <p className="-mt-4 mb-3 text-[13px] text-danger">Code incorrect.</p>}
      <div className="grid w-full max-w-[280px] grid-cols-3 gap-3">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} onClick={() => press(d)} className="h-16 rounded-full bg-card text-2xl font-medium active:bg-card2">
            {d}
          </button>
        ))}
        <span />
        <button onClick={() => press('0')} className="h-16 rounded-full bg-card text-2xl font-medium active:bg-card2">
          0
        </button>
        <button onClick={() => setPin(pin.slice(0, -1))} className="grid h-16 place-items-center rounded-full text-muted" aria-label="Effacer">
          <Delete size={24} />
        </button>
      </div>
      <p className="mt-8 max-w-xs text-center text-[12px] text-muted">Code oublié ? Il n’existe pas de récupération à distance : restaure une sauvegarde ou réinitialise l’application depuis les données du navigateur.</p>
    </div>
  )
}
