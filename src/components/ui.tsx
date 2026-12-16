import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type ButtonHTMLAttributes } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, X, Check, Minus, Inbox } from 'lucide-react'
import { back } from '../app/router'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

// ---------------- Page ----------------
export function Page({
  title,
  subtitle,
  eyebrow,
  backTo,
  actions,
  children,
  large = true,
}: {
  title: string
  subtitle?: ReactNode
  eyebrow?: string
  backTo?: string
  actions?: ReactNode
  children: ReactNode
  large?: boolean
}) {
  return (
    <div className="mx-auto w-full max-w-xl px-4 pt-safe pb-nav">
      <header className="no-print flex min-h-11 items-center justify-between gap-2 pt-1">
        {backTo !== undefined ? (
          <button onClick={() => back(backTo)} className="-ml-2 flex items-center gap-0.5 rounded-full py-2 pr-3 pl-1 text-[15px] text-accent active:opacity-60" aria-label="Retour">
            <ChevronLeft size={22} /> Retour
          </button>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-1.5">{actions}</div>
      </header>
      <div className={cx('mb-5', large ? 'mt-1' : 'mt-0')}>
        {eyebrow && <div className="eyebrow mb-1.5">{eyebrow}</div>}
        <h1 className={cx('font-bold tracking-tight', large ? 'text-[30px] leading-[1.1]' : 'text-2xl')}>{title}</h1>
        {subtitle && <div className="mt-1.5 text-[15px] text-muted">{subtitle}</div>}
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  )
}

export function Card({ children, className, onClick, padded = true }: { children: ReactNode; className?: string; onClick?: () => void; padded?: boolean }) {
  const Comp = onClick ? 'button' : 'div'
  return (
    <Comp onClick={onClick} className={cx('card block w-full text-left', padded && 'p-4', onClick && 'transition active:scale-[0.985]', className)}>
      {children}
    </Comp>
  )
}

export function Section({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('space-y-2.5', className)}>
      <div className="flex items-end justify-between px-1">
        <h2 className="eyebrow">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

type BtnVariant = 'primary' | 'soft' | 'ghost' | 'danger' | 'outline'
export function Button({ variant = 'primary', size = 'md', className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md' | 'lg' }) {
  const v: Record<BtnVariant, string> = {
    primary: 'bg-accent text-accent-ink font-semibold',
    soft: 'bg-accent-soft text-accent font-semibold',
    ghost: 'text-muted hover:text-ink',
    danger: 'bg-danger/12 text-danger font-semibold',
    outline: 'border border-line text-ink',
  }
  const s = { sm: 'h-8 px-3 text-[13px] rounded-full', md: 'h-11 px-4 text-[15px] rounded-2xl', lg: 'h-13 px-5 text-base rounded-2xl' }[size]
  return (
    <button {...rest} className={cx('inline-flex items-center justify-center gap-1.5 transition active:scale-[0.97] disabled:opacity-40', v[variant], s, className)}>
      {children}
    </button>
  )
}

export function IconButton({ children, label, onClick, active, className }: { children: ReactNode; label: string; onClick?: () => void; active?: boolean; className?: string }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} className={cx('grid h-10 w-10 place-items-center rounded-full transition active:scale-95', active ? 'bg-accent text-accent-ink' : 'bg-card2 text-ink', className)}>
      {children}
    </button>
  )
}

export function Chip({ children, active, onClick, className }: { children: ReactNode; active?: boolean; onClick?: () => void; className?: string }) {
  return (
    <button onClick={onClick} className={cx('shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] font-medium whitespace-nowrap transition', active ? 'border-transparent bg-ink text-bg' : 'border-line bg-card text-muted', className)}>
      {children}
    </button>
  )
}

export function Chips({ children }: { children: ReactNode }) {
  return <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5">{children}</div>
}

export function Badge({ children, tone = 'muted', className }: { children: ReactNode; tone?: 'muted' | 'accent' | 'danger' | 'warn' | 'info'; className?: string }) {
  const t = {
    muted: 'bg-card2 text-muted',
    accent: 'bg-accent-soft text-accent',
    danger: 'bg-danger/12 text-danger',
    warn: 'bg-warn/14 text-warn',
    info: 'bg-info/14 text-info',
  }[tone]
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold', t, className)}>{children}</span>
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="flex rounded-2xl bg-card2 p-1">
      {options.map((o) => (
        <button key={o.value} onClick={() => onChange(o.value)} className={cx('relative flex-1 rounded-xl py-2 text-[13px] font-semibold transition', value === o.value ? 'text-ink' : 'text-muted')}>
          {value === o.value && <motion.span layoutId={`seg-${options.map((x) => x.value).join()}`} className="absolute inset-0 rounded-xl bg-card shadow-sm" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  )
}

// ---------------- Progression ----------------
export function ProgressBar({ value, className, tone = 'accent', height = 6 }: { value: number | null; className?: string; tone?: 'accent' | 'warn' | 'danger' | 'info'; height?: number }) {
  const v = value === null ? 0 : Math.max(0, Math.min(1, value))
  const color = { accent: 'var(--accent)', warn: 'var(--warn)', danger: 'var(--danger)', info: 'var(--info)' }[tone]
  return (
    <div className={cx('w-full overflow-hidden rounded-full bg-card2', className)} style={{ height }}>
      <motion.div className="h-full rounded-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${v * 100}%` }} transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }} />
    </div>
  )
}

export function Ring({ value, size = 64, stroke = 6, children, color = 'var(--accent)' }: { value: number | null; size?: number; stroke?: number; children?: ReactNode; color?: string }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = value === null ? 0 : Math.max(0, Math.min(1, value))
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--card2)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - v) }}
          transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  )
}

export function Stat({ label, value, hint, accent }: { label: string; value: ReactNode; hint?: ReactNode; accent?: boolean }) {
  return (
    <div className="card p-3.5">
      <div className="text-[12px] font-medium text-muted">{label}</div>
      <div className={cx('mt-1 text-[22px] font-bold tracking-tight tabular', accent && 'text-accent')}>{value}</div>
      {hint && <div className="mt-0.5 text-[11.5px] text-muted">{hint}</div>}
    </div>
  )
}

export function Empty({ title, text, action, icon }: { title: string; text?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-8 text-center">
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-card2 text-muted">{icon || <Inbox size={22} />}</div>
      <div className="font-semibold">{title}</div>
      {text && <p className="mt-1 max-w-xs text-[14px] text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

// ---------------- Formulaires ----------------
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12px] text-muted">{hint}</span>}
    </label>
  )
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex w-full items-center justify-between gap-3 py-2 text-left">
      <span>
        <span className="block text-[15px]">{label}</span>
        {hint && <span className="block text-[12.5px] text-muted">{hint}</span>}
      </span>
      <span className={cx('relative h-[30px] w-[50px] shrink-0 rounded-full transition', checked ? 'bg-accent' : 'bg-card2 border border-line')}>
        <motion.span className="absolute top-[3px] h-6 w-6 rounded-full bg-white shadow" animate={{ left: checked ? 23 : 3 }} transition={{ type: 'spring', stiffness: 600, damping: 35 }} />
      </span>
    </button>
  )
}

export function NumberInput({ value, onChange, placeholder, step = 'any', min }: { value: number | undefined | ''; onChange: (v: number | undefined) => void; placeholder?: string; step?: string; min?: number }) {
  return (
    <input
      className="field tabular"
      type="number"
      inputMode="decimal"
      step={step}
      min={min}
      value={value === undefined ? '' : value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
    />
  )
}

// ---------------- Feuille modale (bottom sheet) ----------------
export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
          <motion.div className="absolute inset-0 bg-black/55 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            className="relative flex max-h-[92dvh] w-full max-w-xl flex-col rounded-t-[28px] bg-bg2 sm:rounded-[28px]"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 420, damping: 40 }}
          >
            <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-card2" />
            <div className="flex items-center justify-between px-5 pt-2 pb-3">
              <h3 className="text-[18px] font-bold">{title}</h3>
              <button onClick={onClose} aria-label="Fermer" className="grid h-9 w-9 place-items-center rounded-full bg-card2 text-muted">
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-4">{children}</div>
            {footer && <div className="border-t border-line px-5 pt-3 pb-[max(env(safe-area-inset-bottom),16px)]">{footer}</div>}
            {!footer && <div className="pb-[max(env(safe-area-inset-bottom),12px)]" />}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

// ---------------- Toasts & confirmations ----------------
interface ToastItem {
  id: number
  text: string
  tone: 'success' | 'error' | 'info'
}
interface ConfirmOpts {
  title: string
  text?: string
  confirm?: string
  danger?: boolean
  requireText?: string
}

const UICtx = createContext<{ toast: (text: string, tone?: ToastItem['tone']) => void; confirm: (o: ConfirmOpts) => Promise<boolean> }>({
  toast: () => {},
  confirm: async () => false,
})

export function UIProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [dlg, setDlg] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null)
  const [typed, setTyped] = useState('')
  const idRef = useRef(0)
  const toast = useCallback((text: string, tone: ToastItem['tone'] = 'success') => {
    const id = ++idRef.current
    setToasts((t) => [...t, { id, text, tone }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'error' ? 5000 : 2600)
  }, [])
  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => {
    setTyped('')
    setDlg({ ...o, resolve })
  }), [])
  const close = (v: boolean) => {
    dlg?.resolve(v)
    setDlg(null)
  }
  return (
    <UICtx.Provider value={{ toast, confirm }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[70] flex flex-col items-center gap-2 px-4 pt-safe">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ y: -30, opacity: 0, scale: 0.95 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -20, opacity: 0 }}
              className={cx('pointer-events-auto flex max-w-sm items-center gap-2 rounded-2xl px-4 py-3 text-[14px] font-medium shadow-xl', t.tone === 'error' ? 'bg-danger text-white' : 'bg-ink text-bg')}
              role="status"
            >
              {t.tone === 'success' && <Check size={16} />}
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {dlg && (
          <div className="fixed inset-0 z-[80] grid place-items-center px-6" role="alertdialog" aria-modal="true">
            <motion.div className="absolute inset-0 bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => close(false)} />
            <motion.div className="relative w-full max-w-sm rounded-3xl bg-bg2 p-5" initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}>
              <h3 className="text-[17px] font-bold">{dlg.title}</h3>
              {dlg.text && <p className="mt-2 text-[14px] whitespace-pre-line text-muted">{dlg.text}</p>}
              {dlg.requireText && (
                <input className="field mt-3" placeholder={`Tape « ${dlg.requireText} »`} value={typed} onChange={(e) => setTyped(e.target.value)} />
              )}
              <div className="mt-5 grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={() => close(false)}>
                  Annuler
                </Button>
                <Button variant={dlg.danger ? 'danger' : 'primary'} disabled={!!dlg.requireText && typed.trim() !== dlg.requireText} onClick={() => close(true)}>
                  {dlg.confirm || 'Confirmer'}
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </UICtx.Provider>
  )
}

export const useUI = () => useContext(UICtx)

/** Exécute une action asynchrone et signale toute erreur (pas d'échec silencieux). */
export function useAction() {
  const { toast } = useUI()
  return useCallback(
    async (fn: () => Promise<unknown>, success?: string) => {
      try {
        await fn()
        if (success) toast(success)
        return true
      } catch (e) {
        console.error(e)
        toast(e instanceof Error ? e.message : 'Une erreur est survenue.', 'error')
        return false
      }
    },
    [toast],
  )
}

// ---------------- État journalier (accompli / non accompli / non applicable) ----------------
export function DayStatusButton({ status, onClick, size = 34, label }: { status?: 'done' | 'missed' | 'na'; onClick: () => void; size?: number; label?: string }) {
  return (
    <motion.button
      whileTap={{ scale: 0.85 }}
      onClick={onClick}
      aria-label={label || 'Changer l’état'}
      className={cx(
        'grid shrink-0 place-items-center rounded-full border-2 transition-colors',
        status === 'done' && 'border-accent bg-accent text-accent-ink',
        status === 'missed' && 'border-danger/70 bg-danger/12 text-danger',
        status === 'na' && 'border-line bg-card2 text-muted',
        !status && 'border-line text-transparent',
      )}
      style={{ width: size, height: size }}
    >
      {status === 'done' && <Check size={size * 0.5} strokeWidth={3} />}
      {status === 'missed' && <X size={size * 0.45} strokeWidth={3} />}
      {status === 'na' && <Minus size={size * 0.45} strokeWidth={3} />}
    </motion.button>
  )
}

export function ListRow({ children, onClick, className }: { children: ReactNode; onClick?: () => void; className?: string }) {
  const Comp = onClick ? 'button' : 'div'
  return (
    <Comp onClick={onClick} className={cx('flex w-full items-center gap-3 px-4 py-3.5 text-left', onClick && 'active:bg-card2', className)}>
      {children}
    </Comp>
  )
}

export function List({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('card divide-y divide-line overflow-hidden', className)}>{children}</div>
}
