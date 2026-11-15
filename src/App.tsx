import { Suspense, lazy, useEffect } from 'react'
import { ROLE_HOME } from './components/AppShell'
import { SiteAnalytics } from './components/SiteAnalytics'
import { Toaster, showToast } from './components/toast'
import { navigate, useRouteSegments } from './lib/router'
import { Login } from './pages/Login'
import { Landing } from './pages/landing/Landing'
import { actions, useAppState } from './store/appStore'
import type { Role } from './store/types'

// Arayüz ekranları rol başına ayrı pakette: tanıtım sayfası açılırken yüklenmez (R27)
const TahsisRoutes = lazy(() => import('./routes/TahsisRoutes'))
const PortfoyRoutes = lazy(() => import('./routes/PortfoyRoutes'))
const ModelRoutes = lazy(() => import('./routes/ModelRoutes'))

/** Gizli "Demo'yu sıfırla" kısayolu: Ctrl+Shift+R (Mac'te ⌘+Shift+R da). */
function useResetShortcut() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'r') {
        e.preventDefault()
        e.stopPropagation()
        actions.resetDemo()
        showToast('Demo sıfırlandı', 'Kararlar ve model konfigürasyonu başlangıç durumuna (v1.0) döndü.', 'info')
      }
    }
    window.addEventListener('keydown', onKey, { capture: true })
    return () => window.removeEventListener('keydown', onKey, { capture: true })
  }, [])
}

function usePresentationMode() {
  const presentation = useAppState((s) => s.presentation)
  useEffect(() => {
    document.documentElement.classList.toggle('presentation', presentation)
  }, [presentation])
}

const SECTION_ROLE: Record<string, Role> = { tahsis: 'tahsis', portfoy: 'portfoy', model: 'model' }

function Routes() {
  const role = useAppState((s) => s.role)
  const segments = useRouteSegments()
  const section = segments[0]
  const sectionRole = section ? SECTION_ROLE[section] : undefined

  // Ana adres tanıtım sayfası, /demo rol seçimi (her zaman erişilebilir).
  // Arayüz sayfalarında rol yoksa rol seçimine; rol başka arayüze aitse kendi ana sayfasına yönlendir.
  const isPublic = section === undefined || section === 'demo'
  const redirect = isPublic ? null : !role ? '/demo' : sectionRole !== role ? ROLE_HOME[role] : null
  useEffect(() => {
    if (redirect !== null) navigate(redirect)
  }, [redirect])

  if (section === undefined) return <Landing />
  if (section === 'demo') return <Login />
  if (!role || redirect !== null) return null

  const Screens = role === 'tahsis' ? TahsisRoutes : role === 'portfoy' ? PortfoyRoutes : ModelRoutes
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" aria-busy="true" />}>
      <Screens segments={segments} />
    </Suspense>
  )
}

export default function App() {
  useResetShortcut()
  usePresentationMode()
  return (
    <>
      <Routes />
      <Toaster />
      <SiteAnalytics />
    </>
  )
}
