import { Sparkles, PenLine, Briefcase, HeartPulse, Wind, ShieldCheck, Wallet, Moon, Flag, Compass, FileText, Library, Settings, CalendarDays, ListChecks, Heart, ClipboardList, Award, Lock, type LucideIcon } from 'lucide-react'
import { navigate } from '../app/router'
import { Page, Section } from '../components/ui'
import { useKV } from '../app/hooks'
import { DEFAULT_SECURITY, type SecuritySettings } from '../lib/settings'

const ITEMS: { path: string; label: string; hint: string; icon: LucideIcon; lock?: string }[] = [
  { path: '/future', label: 'Mon Futur Moi', hint: 'Vision board', icon: Sparkles },
  { path: '/journal', label: 'Journal', hint: 'Mon espace personnel', icon: PenLine, lock: 'journal' },
  { path: '/business', label: 'Business', hint: 'Kronos Guild & projets', icon: Briefcase },
  { path: '/health', label: 'Santé', hint: 'Sport, poids, nutrition', icon: HeartPulse },
  { path: '/liberte', label: 'Liberté', hint: 'Libre du tabac', icon: Wind, lock: 'liberte' },
  { path: '/proprete', label: 'Propreté', hint: 'Engagement privé', icon: ShieldCheck, lock: 'proprete' },
  { path: '/finances', label: 'Finances', hint: 'Budget & épargne', icon: Wallet },
  { path: '/spirit', label: 'Spiritualité', hint: 'Prière, Coran, Hizb', icon: Moon },
  { path: '/challenges', label: 'Défis 2027', hint: '54 défis à planifier', icon: Flag },
  { path: '/experiences', label: 'Expériences', hint: 'Bucket list — 100 choses', icon: Compass },
  { path: '/documents', label: 'Documents', hint: 'Administration & échéances', icon: FileText },
  { path: '/library', label: 'Bibliothèque', hint: 'Livres, espagnol, cours', icon: Library },
  { path: '/relations', label: 'Famille & amour', hint: 'Relations, dates, appels', icon: Heart, lock: 'relations' },
]

const ORGANISE: { path: string; label: string; icon: LucideIcon }[] = [
  { path: '/planner', label: 'Planificateur', icon: ListChecks },
  { path: '/calendar', label: 'Calendrier 365', icon: CalendarDays },
  { path: '/reviews', label: 'Bilans', icon: ClipboardList },
  { path: '/achievements', label: 'Succès', icon: Award },
]

export default function More() {
  const sec = useKV<SecuritySettings>('security', DEFAULT_SECURITY)
  const locked = (m?: string) => !!(m && sec?.pin && sec.lockedModules.includes(m))
  return (
    <Page eyebrow="Plus" title="Mon quartier général">
      <div className="grid grid-cols-4 gap-2">
        {ORGANISE.map((o) => (
          <button key={o.path} onClick={() => navigate(o.path)} className="card flex flex-col items-center gap-1.5 px-1 py-3 text-[11.5px] font-medium active:scale-95">
            <o.icon size={20} className="text-accent" />
            {o.label}
          </button>
        ))}
      </div>
      <Section title="Espaces">
        <div className="grid grid-cols-2 gap-2.5">
          {ITEMS.map((it) => (
            <button key={it.path} onClick={() => navigate(it.path)} className="card relative flex flex-col items-start gap-3 p-4 text-left active:scale-[0.98]">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-accent-soft text-accent">
                <it.icon size={20} />
              </span>
              <span>
                <span className="block text-[15px] font-semibold">{it.label}</span>
                <span className="block text-[12px] text-muted">{it.hint}</span>
              </span>
              {locked(it.lock) && <Lock size={14} className="absolute top-4 right-4 text-muted" />}
            </button>
          ))}
        </div>
      </Section>
      <button onClick={() => navigate('/settings')} className="card flex w-full items-center gap-3 p-4 text-left">
        <Settings size={20} className="text-muted" />
        <span className="flex-1 font-medium">Paramètres</span>
      </button>
    </Page>
  )
}
