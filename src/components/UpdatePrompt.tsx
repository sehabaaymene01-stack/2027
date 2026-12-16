import { useEffect, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { Button } from './ui'

let updateSW: ((reload?: boolean) => Promise<void>) | null = null

/** Enregistre le service worker et propose la mise à jour quand une nouvelle version est disponible. */
export function UpdatePrompt() {
  const [need, setNeed] = useState(false)
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    if (updateSW || !('serviceWorker' in navigator) || import.meta.env.DEV) return
    updateSW = registerSW({
      onNeedRefresh: () => setNeed(true),
      onOfflineReady: () => {
        setOffline(true)
        setTimeout(() => setOffline(false), 4000)
      },
    })
  }, [])
  if (!need && !offline) return null
  return (
    <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+84px)] z-50 flex justify-center px-4 no-print">
      <div className="card flex w-full max-w-md items-center justify-between gap-3 p-3 pl-4">
        <span className="text-[14px]">{need ? 'Une nouvelle version est disponible.' : 'L’application fonctionne maintenant hors ligne.'}</span>
        {need && (
          <Button size="sm" onClick={() => updateSW?.(true)}>
            Mettre à jour
          </Button>
        )}
      </div>
    </div>
  )
}
