import { useSyncExternalStore } from 'react'

// Routeur minimal basé sur le hash (#/goals/123) — fonctionne hors ligne et en mode standalone iOS.
function getPath() {
  const h = window.location.hash.replace(/^#/, '')
  return h || '/'
}

function subscribe(cb: () => void) {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}

export function useRoute() {
  const path = useSyncExternalStore(subscribe, getPath, () => '/')
  const [pathname, query = ''] = path.split('?')
  const parts = pathname.split('/').filter(Boolean)
  return { path: pathname, parts, query: new URLSearchParams(query) }
}

let depth = 0

export function navigate(to: string, replace = false) {
  if (replace) window.location.replace('#' + to)
  else {
    depth++
    window.location.hash = to
  }
}

/** Retour arrière : historique interne si disponible, sinon page de repli. */
export function back(fallback = '/') {
  if (depth > 0) {
    depth--
    window.history.back()
  } else navigate(fallback, true)
}
