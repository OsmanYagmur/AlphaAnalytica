import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { CornerLabels, DemoDataTag, ROLE_HOME } from '../components/AppShell'
import { MAIN_ID, useFocusMainOnMount } from '../lib/a11y'
import { Logo } from '../components/Logo'
import { SkipToContent, cx } from '../components/ui'
import { navigate } from '../lib/router'
import { MODEL_MANAGER_PIN, actions } from '../store/appStore'
import type { Role } from '../store/types'

function enter(role: Role) {
  actions.login(role)
  navigate(ROLE_HOME[role])
}

const ROW = 'grid w-full items-center gap-x-8 gap-y-2 border-b border-line px-1 py-5 text-left sm:grid-cols-[minmax(0,1fr)_auto] sm:px-3'

function RoleRow({ role, title, description }: { role: Role; title: string; description: string }) {
  return (
    <li>
      <button type="button" onClick={() => enter(role)} className={cx(ROW, 'group transition-colors hover:bg-surface')}>
        <span>
          <span className="block text-lg font-semibold text-navy">{title}</span>
          <span className="mt-1 block text-sm leading-relaxed text-muted">{description}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-accent">
          Demo girişi
          <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
        </span>
      </button>
    </li>
  )
}

/** Model Yöneticisi yetkili erişimdir: satır, PIN girişine açılır. */
function ModelManagerRow() {
  const [open, setOpen] = useState(false)
  const [pin, setPin] = useState('')
  const [error, setError] = useState(false)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (pin === MODEL_MANAGER_PIN) {
      enter('model')
    } else {
      setError(true)
      setPin('')
    }
  }

  const text = (
    <span>
      <span className="block text-lg font-semibold text-navy">Model Yöneticisi</span>
      <span className="mt-1 block text-sm leading-relaxed text-muted">Formüller, ağırlıklar ve eşikler; etki simülasyonu ve sürümleme. Yetkili erişim.</span>
    </span>
  )

  if (!open) {
    return (
      <li>
        <button type="button" onClick={() => setOpen(true)} className={cx(ROW, 'group transition-colors hover:bg-surface')}>
          {text}
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-accent">
            PIN ile giriş
            <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
          </span>
        </button>
      </li>
    )
  }
  return (
    <li className={ROW}>
      {text}
      <form onSubmit={submit}>
        <label className="mb-1.5 block text-xs text-muted" htmlFor="pin">
          Demo PIN
        </label>
        <div className="flex gap-2">
          <input
            id="pin"
            autoFocus
            inputMode="numeric"
            maxLength={4}
            value={pin}
            onChange={(e) => {
              setPin(e.target.value.replace(/\D/g, ''))
              setError(false)
            }}
            className={cx('num h-10 w-32 rounded-md border bg-surface px-3 text-center text-base tracking-[0.4em] text-navy pointer-coarse:min-h-11', error ? 'border-negative' : 'border-line-strong focus-visible:border-navy')}
            aria-invalid={error}
            aria-describedby="pin-error"
          />
          <button type="submit" className="h-10 rounded-md bg-navy px-4 pointer-coarse:min-h-11 text-sm font-medium text-white transition-colors hover:bg-navy-soft">
            Giriş
          </button>
        </div>
        <p id="pin-error" className={cx('mt-1.5 text-xs', error ? 'text-negative' : 'invisible')}>
          PIN hatalı. Tekrar deneyin.
        </p>
      </form>
    </li>
  )
}

export function Login() {
  useFocusMainOnMount()
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <SkipToContent />
      <div className="absolute left-4 top-4">
        <button type="button" onClick={() => navigate('/')} className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-sm text-muted transition-colors hover:text-navy">
          <ArrowLeft size={15} />
          Tanıtım sayfası
        </button>
      </div>
      <div className="absolute right-4 top-4">
        <DemoDataTag />
      </div>
      <main id={MAIN_ID} tabIndex={-1} className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-5 py-20 focus:outline-none sm:px-8">
        <Logo size="xl" tone="dark" />
        <p className="mt-7 text-xl text-navy sm:text-2xl">Dinamik Bilançolar ile Risk Analizi</p>
        <p className="mt-1.5 text-base text-muted sm:text-base">Alternatif veriyle desteklenen risk değerlendirme platformu</p>
        <h1 className="mt-12 border-b border-navy pb-3 text-sm text-muted">Demoya hangi rolle girmek istersiniz?</h1>
        <ul>
          <RoleRow role="tahsis" title="Tahsis Yöneticisi" description="Başvuru kuyruğu, firma değerlendirmesi, sistem önerisi ve kredi kararı." />
          <RoleRow role="portfoy" title="Portföy Yöneticisi" description="Portföy özeti, not ve sektör dağılımı, erken uyarı takibi ve karar detayları." />
          <ModelManagerRow />
        </ul>
      </main>
      <CornerLabels />
    </div>
  )
}
