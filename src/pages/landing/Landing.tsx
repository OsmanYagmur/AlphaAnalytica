import { ArrowRight, ArrowUpRight, Download, FileText, Menu, X } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
// Metodoloji belgesi docs/ altındaki tek kaynaktan paketlenir (R27)
import methodologyPdf from '../../../docs/METODOLOJI.pdf?url'
import modelScreen1x from '../../assets/screens/model-1440.webp'
import modelScreen2x from '../../assets/screens/model-2880.webp'
import portfoyScreen1x from '../../assets/screens/portfoy-1440.webp'
import portfoyScreen2x from '../../assets/screens/portfoy-2880.webp'
import tahsisScreen1x from '../../assets/screens/tahsis-1440.webp'
import tahsisScreen2x from '../../assets/screens/tahsis-2880.webp'
import { ROLE_HOME } from '../../components/AppShell'
import { Gauge } from '../../components/Gauge'
import { Logo } from '../../components/Logo'
import { SeasonalityChart } from '../../components/charts'
import { GradeBadge, ScoreBar, SkipToContent, cx } from '../../components/ui'
import { FIRMS } from '../../data'
import { strengthLabel } from '../../engine/factors'
import { SECTOR_IDS, type AlternativeIndicatorConfig } from '../../engine/modelConfig'
import { MAIN_ID, prefersReducedMotion, useFocusMainOnMount } from '../../lib/a11y'
import { formatNumber, formatTL } from '../../lib/format'
import { navigate } from '../../lib/router'
import { MODEL_MANAGER_PIN, actions } from '../../store/appStore'
import { useActiveConfig, useFirmView } from '../../store/evaluations'
import {
  AUDIENCES,
  CAPABILITIES,
  COMPARISON,
  INTERFACES,
  PILLARS,
  PROBLEMS,
  RISKS,
  SALES_STEPS,
  CONTACT_EMAIL,
  SCENARIOS,
  SLOGAN,
  TEAM,
  type Scenario,
} from './content'
import { EvaluationFlow } from './EvaluationFlow'

const SECTIONS = [
  { id: 'problem', label: 'Problem' },
  { id: 'cozum', label: 'Çözüm' },
  { id: 'urun', label: 'Ürün' },
  { id: 'demo', label: 'Demo' },
  { id: 'pazar', label: 'Kimler için' },
  { id: 'riskler', label: 'Riskler' },
  { id: 'ekip', label: 'Ekip' },
] as const

type SectionId = (typeof SECTIONS)[number]['id']

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
}

function openDemo() {
  navigate('/demo')
}

function openScenario(s: Scenario) {
  actions.login(s.role)
  navigate(s.path)
}

// ---------------------------------------------------------------------------
// Yapı taşları
// ---------------------------------------------------------------------------

function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('mx-auto w-full max-w-6xl px-5 sm:px-8', className)}>{children}</div>
}

/** Bölüm: üstte ince çizgi, solda başlık, sağda kısa açıklama; içerik altında tam genişlikte. */
function Section({ id, label, title, lead, children }: { id: SectionId; label: string; title: string; lead?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-16 border-t border-line">
      <Container className="py-16 sm:py-24">
        <div className="grid gap-x-12 gap-y-5 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="text-sm font-medium text-accent">{label}</p>
            <h2 className="mt-3 text-2xl font-semibold leading-[1.15] tracking-tight text-navy sm:text-32">{title}</h2>
          </div>
          {lead && <p className="text-base leading-relaxed text-muted sm:text-lg lg:col-span-5 lg:col-start-8 lg:pt-9">{lead}</p>}
        </div>
        <div className="mt-12 sm:mt-14">{children}</div>
      </Container>
    </section>
  )
}

/** Bölüm içi alt başlık: altında lacivert çizgi, sağında isteğe bağlı not. */
function SubHead({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-navy pb-3">
      <h3 className="text-lg font-semibold text-navy">{children}</h3>
      {note && <p className="text-sm text-muted">{note}</p>}
    </div>
  )
}

function ButtonPrimary({ children, onClick, tone = 'navy', className }: { children: ReactNode; onClick: () => void; tone?: 'navy' | 'white'; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'group inline-flex h-11 items-center justify-center gap-2 rounded-md px-5 text-base font-medium transition-colors',
        tone === 'navy' ? 'bg-navy text-white hover:bg-navy-soft' : 'bg-white text-navy hover:bg-subtle',
        className,
      )}
    >
      {children}
      <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
    </button>
  )
}

// ---------------------------------------------------------------------------
// Üst menü
// ---------------------------------------------------------------------------

/** Ekranın üst üçte birindeki bölüm (menüde işaretlenir). */
function useActiveSection(): SectionId | null {
  const [active, setActive] = useState<SectionId | null>(null)
  useEffect(() => {
    const onScroll = () => {
      const line = window.innerHeight * 0.33
      let current: SectionId | null = null
      for (const s of SECTIONS) {
        const el = document.getElementById(s.id)
        if (el && el.getBoundingClientRect().top <= line) current = s.id
      }
      setActive(current)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return active
}

function TopNav() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const activeSection = useActiveSection()
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  const go = (id: string) => {
    setOpen(false)
    scrollToSection(id)
  }
  return (
    <header className={cx('sticky top-0 z-40 border-b bg-canvas transition-colors', scrolled || open ? 'border-line' : 'border-transparent')}>
      <Container className="flex h-16 items-center gap-8">
        <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Sayfanın başına dön" className="shrink-0">
          <Logo tone="dark" />
        </button>
        <nav className="ml-auto hidden items-center gap-6 lg:flex" aria-label="Bölümler">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => go(s.id)}
              aria-current={activeSection === s.id ? 'true' : undefined}
              className={cx(
                'border-b py-1 text-sm transition-colors hover:text-navy',
                activeSection === s.id ? 'border-navy font-medium text-navy' : 'border-transparent text-muted',
              )}
            >
              {s.label}
            </button>
          ))}
        </nav>
        <button type="button" onClick={openDemo} className="ml-auto hidden h-9 items-center rounded-md bg-navy px-4 text-sm font-medium text-white transition-colors hover:bg-navy-soft sm:inline-flex lg:ml-0">
          Demoyu aç
        </button>
        <button type="button" className="ml-auto rounded p-1.5 text-navy hover:bg-subtle sm:ml-0 lg:hidden" onClick={() => setOpen((o) => !o)} aria-label="Menü" aria-expanded={open}>
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </Container>
      {open && (
        <div className="border-t border-line lg:hidden">
          <Container className="flex flex-col py-2">
            {SECTIONS.map((s) => (
              <button key={s.id} type="button" onClick={() => go(s.id)} className="border-b border-line py-3 text-left text-base text-ink last:border-b-0">
                {s.label}
              </button>
            ))}
            <button type="button" onClick={openDemo} className="mt-3 mb-2 inline-flex h-11 items-center justify-center rounded-md bg-navy text-base font-medium text-white sm:hidden">
              Demoyu aç
            </button>
          </Container>
        </div>
      )}
    </header>
  )
}

// ---------------------------------------------------------------------------
// Giriş — canlı örnek değerlendirme
// ---------------------------------------------------------------------------

function LiveEvaluation() {
  const view = useFirmView('defne-kirtasiye')
  if (!view) return null
  const ev = view.evaluation
  return (
    <figure>
      <div className="rounded-lg border border-line bg-surface">
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <p className="font-semibold text-navy">{view.firm.name}</p>
            <p className="mt-0.5 text-xs text-muted">
              {view.config.sectors[view.firm.sectorId].label} · {view.firm.city}
            </p>
          </div>
          <GradeBadge grade={ev.grade} large />
        </div>
        <div className="px-5 pb-5 pt-3">
          <div className="flex justify-center">
            <Gauge score={ev.score} size={196} />
          </div>
          <div className="mt-3 space-y-3">
            <ScoreBar label="Geleneksel analiz (bilanço)" score={ev.traditional.score} strength={strengthLabel(ev.traditional.score, view.config)} />
            <ScoreBar label="Alternatif veri" score={ev.alternative.score} strength={strengthLabel(ev.alternative.score, view.config)} />
          </div>
          <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-line pt-3 text-sm">
            <span className="text-muted">Önerilen limit</span>
            <span className="num text-base font-semibold text-navy">{formatTL(ev.limit.limit)}</span>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-13 leading-relaxed text-muted">
        Canlı örnek, demo verisi. Bilançosu tek başına zayıf görünen bir kırtasiye, alternatif veriyle kredi alabilir hale geliyor.
      </figcaption>
    </figure>
  )
}

function Hero() {
  const config = useActiveConfig()
  const indicatorCount = SECTOR_IDS.reduce((a, id) => a + Object.keys(config.sectors[id].indicators as Record<string, AlternativeIndicatorConfig>).length, 0)
  const facts = [
    { value: formatNumber(SECTOR_IDS.length), label: 'sektör modeli' },
    { value: formatNumber(indicatorCount), label: 'alternatif gösterge' },
    { value: formatNumber(FIRMS.length), label: 'örnek firma' },
    { value: '3', label: 'rol bazlı arayüz' },
  ]
  return (
    <section>
      <Container className="grid items-start gap-x-16 gap-y-12 pb-14 pt-12 sm:pt-20 lg:grid-cols-12 lg:pb-20">
        <div className="lg:col-span-7 lg:pt-6">
          <p className="text-sm font-medium text-accent">Dinamik bilançolar ile risk analizi</p>
          <h1 className="mt-5 text-5xl font-light leading-[1.04] tracking-[-0.02em] text-navy lg:text-display">
            Her sektör <span className="font-semibold">kendi ölçüsüyle</span>.
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-relaxed text-muted">
            AlphaAnalytica, firmaların mizan ve beyanname verisini sektöre özgü alternatif veriyle birleştirir. Sezonsallığı ayıklar, diğer bankalardaki riskleri izler; skor, not, limit ve teminat önerisini gerekçesiyle üretir.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-4">
            <ButtonPrimary onClick={openDemo}>Canlı demoyu aç</ButtonPrimary>
            <button type="button" onClick={() => scrollToSection('cozum')} className="text-base font-medium text-navy underline decoration-line decoration-1 underline-offset-[6px] transition-colors hover:decoration-navy">
              Nasıl çalışır?
            </button>
          </div>
        </div>
        <div className="lg:col-span-5">
          <LiveEvaluation />
        </div>
      </Container>
      <Container>
        <dl className="grid grid-cols-2 border-t border-line sm:grid-cols-4">
          {facts.map((f, i) => (
            <div key={f.label} className={cx('flex items-baseline gap-2 py-5', i > 0 && 'sm:border-l sm:border-line sm:pl-6', i % 2 === 1 && 'max-sm:border-l max-sm:border-line max-sm:pl-5', i >= 2 && 'max-sm:border-t max-sm:border-line')}>
              <dd className="num text-2xl font-semibold text-navy">{f.value}</dd>
              <dt className="text-sm text-muted">{f.label}</dt>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Problem
// ---------------------------------------------------------------------------

function ProblemSection() {
  const view = useFirmView('palandoken-turizm')
  return (
    <Section
      id="problem"
      label="Problem"
      title="Kredi kararları firmanın bugününü değil, geçen yılını görüyor"
      lead="KOBİ’lerin finansmana erişiminde en büyük engel, kararların yalnızca geçmiş döneme ait finansal tablolara dayanması. Sağlıklı işletmeler reddedilirken bozulmakta olanlar geç fark ediliyor."
    >
      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-12">
        <ul className="border-b border-line lg:col-span-5">
          {PROBLEMS.map((p) => (
            <li key={p.title} className="border-t border-line py-5">
              <h3 className="font-semibold text-navy">{p.title}</h3>
              <p className="mt-1.5 text-base leading-relaxed text-muted">{p.text}</p>
            </li>
          ))}
        </ul>
        {view && (
          <figure className="self-start lg:sticky lg:top-24 lg:col-span-7">
            <div className="rounded-lg border border-line bg-surface p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="font-semibold text-navy">Kış turizmi acentesinin aylık cirosu</h3>
                <span className="text-xs text-muted">{view.firm.name}</span>
              </div>
              <div className="mt-4">
                <SeasonalityChart months={view.evaluation.alternative.seasonalFit.months} expected={view.evaluation.alternative.seasonalFit.expected} actual={view.evaluation.alternative.seasonalFit.actual} />
              </div>
            </div>
            <figcaption className="mt-3 text-13 leading-relaxed text-muted">
              Yaz aylarında ciro yıllık ortalamanın çok altında. Sezon profili bilinmeden bakıldığında bu bir bozulma gibi görünür; oysa beklenen desenle birebir örtüşüyor. Demo verisi.
            </figcaption>
          </figure>
        )}
      </div>
    </Section>
  )
}

// ---------------------------------------------------------------------------
// Çözüm
// ---------------------------------------------------------------------------

function Comparison() {
  return (
    <>
      {/* Geniş ekran: üç sütunlu tablo */}
      <table className="hidden w-full text-base md:table">
        <thead>
          <tr className="border-b border-line text-left text-sm">
            <th className="w-1/5 py-3 pr-6 font-normal text-muted" />
            <th className="w-2/5 py-3 pr-6 font-normal text-muted">Geleneksel yaklaşım</th>
            <th className="py-3 font-semibold text-navy">AlphaAnalytica</th>
          </tr>
        </thead>
        <tbody>
          {COMPARISON.map((c) => (
            <tr key={c.topic} className="border-b border-line align-top">
              <th scope="row" className="py-4 pr-6 text-left font-medium text-navy">
                {c.topic}
              </th>
              <td className="py-4 pr-6 text-muted">{c.classic}</td>
              <td className="py-4 text-ink">{c.ours}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {/* Dar ekran: konu başına alt alta iki satır */}
      <dl className="md:hidden">
        {COMPARISON.map((c) => (
          <div key={c.topic} className="border-b border-line py-4">
            <dt className="font-medium text-navy">{c.topic}</dt>
            <dd className="mt-2 grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
              <span className="text-faint">Geleneksel</span>
              <span className="text-muted">{c.classic}</span>
              <span className="font-medium text-navy">AlphaAnalytica</span>
              <span className="text-ink">{c.ours}</span>
            </dd>
          </div>
        ))}
      </dl>
    </>
  )
}

function SolutionSection() {
  return (
    <Section
      id="cozum"
      label="Çözüm"
      title="Geleneksel analizle alternatif veriyi tek bir açıklanabilir skorda birleştiriyoruz"
      lead="Bilanço firmanın sağlamlığını, alternatif veri bugününü gösterir. AlphaAnalytica ikisini birlikte değerlendirir; sezonsallığı ayıklar, erken uyarıları nota yansıtır ve her kararı gerekçesiyle sunar."
    >
      <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
        {PILLARS.map((p) => (
          <div key={p.title} className="border-t border-navy pt-4">
            <h3 className="font-semibold text-navy">{p.title}</h3>
            <p className="mt-2 text-base leading-relaxed text-muted">{p.text}</p>
          </div>
        ))}
      </div>

      <div className="mt-20">
        <SubHead note="Bir adım seçin; örnek firmanın o adımdaki sonucu canlı hesaplanır.">Değerlendirme akışı</SubHead>
        <div className="mt-6">
          <EvaluationFlow />
        </div>
      </div>

      <div className="mt-20">
        <SubHead>Mevcut yaklaşımdan farkı</SubHead>
        <Comparison />
        <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
          Tüm formüller, parametreler ve demo senaryoları açık bir metodoloji belgesindedir.
          <a href={methodologyPdf} download="AlphaAnalytica - Metodoloji.pdf" className="inline-flex items-center gap-1.5 font-medium text-accent hover:underline">
            <FileText size={15} aria-hidden="true" />
            Metodolojiyi indir (PDF)
          </a>
        </p>
      </div>
    </Section>
  )
}

// ---------------------------------------------------------------------------
// Ürün
// ---------------------------------------------------------------------------

const INTERFACE_ROLES = ['tahsis', 'portfoy', 'model'] as const

/** Tahsis ve Portföy doğrudan açılır; Model Yöneticisi PIN istediği için rol seçimine gider. */
function openInterface(role: (typeof INTERFACE_ROLES)[number]) {
  if (role === 'model') return openDemo()
  actions.login(role)
  navigate(ROLE_HOME[role])
}

/** Ürün ekran görüntüleri (scripts/screenshots.mjs ile üretilir), INTERFACES sırasıyla. */
const SCREENS = [
  { x1: tahsisScreen1x, x2: tahsisScreen2x },
  { x1: portfoyScreen1x, x2: portfoyScreen2x },
  { x1: modelScreen1x, x2: modelScreen2x },
] as const

const SHORT_TITLES = ['Tahsis', 'Portföy', 'Model'] as const

/** Üç arayüzün gerçek ekran görüntüleri; sekmeler ok tuşlarıyla da gezilir. */
function ProductScreens() {
  const [active, setActive] = useState(0)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const select = (i: number, focus = false) => {
    const next = (i + INTERFACES.length) % INTERFACES.length
    setActive(next)
    if (focus) tabs.current[next]?.focus()
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') select(active + 1, true)
    else if (e.key === 'ArrowLeft') select(active - 1, true)
    else return
    e.preventDefault()
  }
  const screen = SCREENS[active]
  return (
    <figure className="mb-16">
      <div role="tablist" aria-label="Ürün ekranları" onKeyDown={onKeyDown} className="flex gap-x-7 border-b border-line">
        {INTERFACES.map((it, i) => {
          const selected = i === active
          return (
            <button
              key={it.title}
              ref={(el) => {
                tabs.current[i] = el
              }}
              type="button"
              role="tab"
              id={`screen-tab-${i}`}
              aria-selected={selected}
              aria-controls="screen-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => select(i)}
              className={cx(
                '-mb-px whitespace-nowrap border-b-2 pb-3 text-base font-medium transition-colors',
                selected ? 'border-navy text-navy' : 'border-transparent text-muted hover:text-ink',
              )}
            >
              <span className="sm:hidden">{SHORT_TITLES[i]}</span>
              <span className="max-sm:hidden">{it.title}</span>
            </button>
          )
        })}
      </div>
      <div id="screen-panel" role="tabpanel" aria-labelledby={`screen-tab-${active}`} className="mt-6">
        <img
          key={active}
          src={screen.x1}
          srcSet={`${screen.x1} 1440w, ${screen.x2} 2880w`}
          sizes="(min-width: 1152px) 1088px, 100vw"
          width={1440}
          height={900}
          alt={INTERFACES[active].screen.alt}
          loading="lazy"
          decoding="async"
          className="block h-auto w-full rounded-lg border border-line bg-surface"
        />
      </div>
      <figcaption className="mt-3 flex flex-wrap justify-between gap-x-8 gap-y-1 text-13 leading-relaxed text-muted">
        <span className="max-w-3xl">{INTERFACES[active].screen.caption}</span>
        <span>Ekran görüntüsü · Model v1.0, demo verisi</span>
      </figcaption>
    </figure>
  )
}

function ProductSection() {
  return (
    <Section
      id="urun"
      label="Ürün"
      title="Kredi sürecinin üç rolü için üç arayüz"
      lead="Tahsis ekibi karar verir, portföy ekibi izler, model ekibi parametreleri yönetir. Üç arayüz aynı hesaplama motorunu ve aynı model sürümünü paylaşır."
    >
      <ProductScreens />
      <div className="grid border-y border-navy lg:grid-cols-3 lg:divide-x lg:divide-line">
        {INTERFACES.map((it, i) => (
          <button
            key={it.title}
            type="button"
            onClick={() => openInterface(INTERFACE_ROLES[i])}
            className={cx('group flex flex-col py-7 text-left transition-colors hover:bg-surface lg:px-7', i > 0 && 'max-lg:border-t max-lg:border-line', i === 0 && 'lg:pl-0', i === 2 && 'lg:pr-0')}
          >
            <h3 className="text-xl font-semibold text-navy">{it.title}</h3>
            <p className="mt-1.5 text-base text-muted">{it.text}</p>
            <ul className="mt-5 w-full flex-1 border-t border-line text-sm text-ink">
              {it.points.map((p) => (
                <li key={p} className="border-b border-line py-2.5 leading-snug">
                  {p}
                </li>
              ))}
            </ul>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-accent">
              {i === 2 ? 'PIN ile giriş' : 'Arayüzü aç'}
              <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>
        ))}
      </div>

      <div className="mt-20">
        <SubHead>Altyapı</SubHead>
        <dl>
          {CAPABILITIES.map((c) => (
            <div key={c.title} className="grid gap-x-10 gap-y-1 border-b border-line py-4 md:grid-cols-12">
              <dt className="font-medium text-navy md:col-span-4">{c.title}</dt>
              <dd className="text-base leading-relaxed text-muted md:col-span-8">{c.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Section>
  )
}

// ---------------------------------------------------------------------------
// Demo
// ---------------------------------------------------------------------------

/** Demo senaryosu satırı: tamamı tıklanabilir, not ve limit motordan canlı hesaplanır. */
function ScenarioRow({ scenario }: { scenario: Scenario }) {
  const view = useFirmView(scenario.firmId)
  if (!view) return null
  const ev = scenario.role === 'portfoy' ? view.current : view.evaluation
  const decisionGrade = scenario.role === 'portfoy' ? view.decision?.system.grade : null
  const capped = ev.override.capped
  return (
    <li>
      <button type="button" onClick={() => openScenario(scenario)} className="group grid w-full items-center gap-x-8 gap-y-3 border-b border-line py-5 text-left transition-colors hover:bg-surface md:grid-cols-12 md:px-3">
        <span className="md:col-span-6">
          <span className="block text-xs text-muted">{scenario.role === 'portfoy' ? 'Portföy Yöneticisi' : 'Tahsis Yöneticisi'}</span>
          <span className="mt-1 block font-semibold text-navy">{scenario.title}</span>
          <span className="mt-1 block text-sm leading-relaxed text-muted">{scenario.text}</span>
        </span>
        <span className="text-sm md:col-span-3">
          <span className="block text-ink">{view.firm.name}</span>
          <span className="num mt-0.5 block text-muted">{ev.limit.limit > 0 ? formatTL(ev.limit.limit) : 'Limit yok'}</span>
        </span>
        <span className="flex items-center gap-1.5 md:col-span-2">
          {decisionGrade && decisionGrade !== ev.grade && (
            <>
              <GradeBadge grade={decisionGrade} />
              <ArrowRight size={13} className="text-faint" />
            </>
          )}
          {capped && (
            <>
              <GradeBadge grade={ev.baseGrade} />
              <ArrowRight size={13} className="text-faint" />
            </>
          )}
          <GradeBadge grade={ev.grade} />
        </span>
        <span className="hidden justify-end text-faint transition-colors group-hover:text-navy md:col-span-1 md:flex">
          <ArrowRight size={18} className="transition-transform group-hover:translate-x-0.5" />
        </span>
      </button>
    </li>
  )
}

function DemoSection() {
  return (
    <Section
      id="demo"
      label="Demo"
      title="Hikâyeleri canlı demoda inceleyin"
      lead="Demo, 10 sektörden hayali firmalarla gerçek bir kredi sürecini canlandırır. Aşağıdaki senaryolar sizi doğrudan ilgili ekrana götürür; notlar ve limitler model tarafından şu anda hesaplanır."
    >
      <ul className="border-t border-navy">
        {SCENARIOS.map((s) => (
          <ScenarioRow key={s.firmId} scenario={s} />
        ))}
        <li>
          <button
            type="button"
            onClick={() => {
              actions.login('tahsis')
              navigate('/tahsis/yeni')
            }}
            className="group grid w-full items-center gap-x-8 gap-y-3 border-b border-line py-5 text-left transition-colors hover:bg-surface md:grid-cols-12 md:px-3"
          >
            <span className="md:col-span-6">
              <span className="block text-xs text-muted">Tahsis Yöneticisi</span>
              <span className="mt-1 block font-semibold text-navy">Kendi mizanınızı yükleyin</span>
              <span className="mt-1 block text-sm leading-relaxed text-muted">
                Mizanı (PDF, Excel veya CSV) ve kurumlar vergisi beyannamesini yükleyin; hesap kodları okunur, başvuru sektörün ölçütleriyle değerlendirilip kuyruğa eklenir.
              </span>
            </span>
            <span className="text-sm md:col-span-5">
              <span className="block text-ink">Dosyalar tarayıcıda okunur, sunucuya gönderilmez</span>
              <span className="mt-0.5 block text-muted">Örnek mizan ve beyanname ekranda indirilebilir</span>
            </span>
            <span className="hidden justify-end text-faint transition-colors group-hover:text-navy md:col-span-1 md:flex">
              <ArrowRight size={18} className="transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>
        </li>
        <li>
          <button type="button" onClick={openDemo} className="group grid w-full items-center gap-x-8 gap-y-3 border-b border-line py-5 text-left transition-colors hover:bg-surface md:grid-cols-12 md:px-3">
            <span className="md:col-span-6">
              <span className="block text-xs text-muted">Model Yöneticisi</span>
              <span className="mt-1 block font-semibold text-navy">Parametreyi değiştirin, etkisini görün</span>
              <span className="mt-1 block text-sm leading-relaxed text-muted">
                Alternatif verinin ağırlığını değiştirin; kaydetmeden önce hangi firmanın notunun ve limitinin nasıl değişeceğini görün, yeni sürüm olarak yayımlayın.
              </span>
            </span>
            <span className="text-sm md:col-span-5">
              <span className="block text-ink">Rol seçiminden PIN ile girilir</span>
              <span className="mt-0.5 block text-muted">
                Demo PIN’i <span className="num font-medium text-ink">{MODEL_MANAGER_PIN}</span>
              </span>
            </span>
            <span className="hidden justify-end text-faint transition-colors group-hover:text-navy md:col-span-1 md:flex">
              <ArrowRight size={18} className="transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>
        </li>
      </ul>
      <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
        <ButtonPrimary onClick={openDemo}>Demoyu baştan keşfedin</ButtonPrimary>
        <p className="max-w-xl text-sm leading-relaxed text-muted">Demo verileri hayalidir. Yaptığınız değişiklikler yalnızca sizin tarayıcınızda saklanır; Ctrl+Shift+R demoyu sıfırlar.</p>
      </div>
    </Section>
  )
}

// ---------------------------------------------------------------------------
// Ticari potansiyel
// ---------------------------------------------------------------------------

function MarketSection() {
  return (
    <Section
      id="pazar"
      label="Kimler için"
      title="Risk analizine ihtiyaç duyan her kurum için"
      lead="AlphaAnalytica, kurumlara doğrudan satılan bir B2B çözümüdür. Model parametreleri ve sektör göstergeleri her kurumun portföyüne ve risk iştahına göre uyarlanır."
    >
      <SubHead>Hedef kitle</SubHead>
      <dl>
        {AUDIENCES.map((a) => (
          <div key={a.title} className="grid gap-x-10 gap-y-1 border-b border-line py-4 md:grid-cols-12">
            <dt className="font-medium text-navy md:col-span-4">{a.title}</dt>
            <dd className="text-base leading-relaxed text-muted md:col-span-8">{a.text}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-20">
        <SubHead>B2B satış süreci</SubHead>
        <ol className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-4">
          {SALES_STEPS.map((s, i) => (
            <li key={s.title} className="border-b border-line py-5 lg:border-b-0">
              <span className="num text-sm text-faint">{i + 1}</span>
              <p className="mt-2 font-semibold text-navy">{s.title}</p>
              <p className="mt-1.5 text-base leading-relaxed text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </Section>
  )
}

// ---------------------------------------------------------------------------
// Riskler
// ---------------------------------------------------------------------------

function RiskSection() {
  return (
    <Section
      id="riskler"
      label="Riskler"
      title="Riskleri biliyor, önlemlerini ürüne yerleştiriyoruz"
      lead="Bir risk değerlendirme ürününün kendisi de güvenilir olmalı. Olası riskleri ve her birine karşı aldığımız önlemleri açıkça paylaşıyoruz."
    >
      <div className="hidden gap-x-10 border-b border-navy pb-3 text-sm text-muted md:grid md:grid-cols-12">
        <span className="md:col-span-5">Risk</span>
        <span className="md:col-span-7">Önlem</span>
      </div>
      <dl className="max-md:border-t max-md:border-navy">
        {RISKS.map((r) => (
          <div key={r.risk} className="grid gap-x-10 gap-y-1.5 border-b border-line py-4 md:grid-cols-12">
            <dt className="font-medium text-navy md:col-span-5">{r.risk}</dt>
            <dd className="text-base leading-relaxed text-muted md:col-span-7">{r.measure}</dd>
          </div>
        ))}
      </dl>
    </Section>
  )
}

// ---------------------------------------------------------------------------
// Ekip
// ---------------------------------------------------------------------------

const AVATAR = 'h-24 w-24 shrink-0 rounded-md sm:h-28 sm:w-28'

/** Fotoğrafı olmayan ekip üyesi için nötr insan silueti. */
function Silhouette() {
  return (
    <svg viewBox="0 0 112 112" aria-hidden className={AVATAR}>
      <rect width="112" height="112" className="fill-subtle" />
      <circle cx="56" cy="44" r="19" className="fill-line-strong" />
      <path d="M19 112c0-22.5 16.6-39 37-39s37 16.5 37 39z" className="fill-line-strong" />
    </svg>
  )
}

function TeamLink({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-navy underline decoration-line decoration-1 underline-offset-4 transition-colors hover:decoration-navy">
      {label}
      <ArrowUpRight size={14} className="text-faint" />
    </a>
  )
}

function TeamSection() {
  return (
    <Section id="ekip" label="Ekip" title="AlphaAnalytica ekibi" lead="Veri mühendisliği, yapay zekâ ve veri analizini tek bir sistem mimarisi altında birleştiren bir ekip.">
      {TEAM.length === 0 ? (
        <p className="border-y border-line py-6 text-muted">Ekibimizi çok yakında burada tanıtacağız.</p>
      ) : (
        <ul className="border-t border-navy">
          {TEAM.map((m) => (
            <li key={m.name} className="flex flex-col gap-5 border-b border-line py-6 sm:flex-row sm:items-center sm:gap-7">
              {m.photo ? <img src={m.photo} alt={m.name} loading="lazy" width={112} height={112} className={cx(AVATAR, 'object-cover')} /> : <Silhouette />}
              <div className="min-w-0 flex-1">
                <p className="text-lg font-semibold text-navy">{m.name}</p>
                <p className="mt-0.5 text-sm text-ink">
                  {m.badge && <span className="font-medium">{m.badge} · </span>}
                  {m.role}
                </p>
                {m.responsibility && <p className="mt-2 max-w-2xl text-base leading-relaxed text-muted">{m.responsibility}</p>}
                {m.education && <p className="mt-1.5 text-sm text-muted">{m.education}</p>}
              </div>
              {(m.cv || m.links?.linkedin || m.links?.website) && (
                <div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-2.5 sm:flex-col sm:items-end">
                  {m.links?.linkedin && <TeamLink href={m.links.linkedin} label="LinkedIn" />}
                  {m.links?.website && <TeamLink href={m.links.website} label={m.links.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')} />}
                  {m.cv && (
                    <a
                      href={`./cv/${m.cv}`}
                      download={`${m.name} - CV.pdf`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-md border border-navy px-3 text-sm font-medium text-navy transition-colors hover:bg-navy hover:text-white"
                    >
                      <Download size={14} />
                      CV indir
                    </a>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

// ---------------------------------------------------------------------------
// Kapanış ve alt bilgi
// ---------------------------------------------------------------------------

function Closing() {
  return (
    <footer className="bg-navy text-white">
      <Container className="grid items-end gap-x-12 gap-y-8 py-16 sm:py-20 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <p className="text-32 font-light leading-[1.1] tracking-[-0.01em] sm:text-5xl">
            Demoyu <span className="font-semibold">kendiniz</span> deneyin.
          </p>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-on-navy">Hayali firmalarla hazırlanmış canlı demo tarayıcınızda çalışır; kurulum ya da hesap gerekmez.</p>
        </div>
        <div className="lg:col-span-4 lg:justify-self-end">
          <ButtonPrimary onClick={openDemo} tone="white">
            Canlı demoyu aç
          </ButtonPrimary>
        </div>
      </Container>
      <div className="border-t border-white/15">
        <Container className="flex flex-col gap-x-10 gap-y-6 py-8 lg:flex-row lg:items-center">
          <div className="shrink-0">
            <Logo />
            <p className="mt-2.5 text-sm text-on-navy-muted">{SLOGAN}</p>
          </div>
          <nav className="flex flex-wrap gap-x-6 gap-y-2 lg:ml-auto" aria-label="Alt menü">
            {SECTIONS.map((s) => (
              <button key={s.id} type="button" onClick={() => scrollToSection(s.id)} className="text-sm text-on-navy transition-colors hover:text-white">
                {s.label}
              </button>
            ))}
            <a href={methodologyPdf} download="AlphaAnalytica - Metodoloji.pdf" className="text-sm text-on-navy transition-colors hover:text-white">
              Metodoloji (PDF)
            </a>
          </nav>
        </Container>
        <Container className="flex flex-wrap justify-between gap-x-8 gap-y-2 pb-8 text-xs leading-relaxed text-on-navy-muted">
          <span>
            © 2026 AlphaAnalytica
            {CONTACT_EMAIL && (
              <>
                {' · '}
                <a href={`mailto:${CONTACT_EMAIL}`} className="text-on-navy underline-offset-4 transition-colors hover:text-white hover:underline">
                  {CONTACT_EMAIL}
                </a>
              </>
            )}
          </span>
          <span>Demodaki firma adları ve tüm finansal veriler hayalidir.</span>
        </Container>
      </div>
    </footer>
  )
}

/** Girişim tanıtım sayfası: ekibi ve projeyi anlatır, canlı demoya yönlendirir. */
export function Landing() {
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])
  useFocusMainOnMount()
  return (
    <div className="min-h-screen bg-canvas">
      <SkipToContent />
      <TopNav />
      <main id={MAIN_ID} tabIndex={-1} className="focus:outline-none">
        <Hero />
        <ProblemSection />
        <SolutionSection />
        <ProductSection />
        <DemoSection />
        <MarketSection />
        <RiskSection />
        <TeamSection />
      </main>
      <Closing />
    </div>
  )
}
