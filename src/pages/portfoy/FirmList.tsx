import { AlertTriangle, ChevronRight, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { AppShell } from '../../components/AppShell'
import { Badge, Card, ModelVersionTag, SortTh, cx, inputClass } from '../../components/ui'
import { gradeRank } from '../../engine/rating'
import { formatDate, formatPercent, formatTL } from '../../lib/format'
import { navigate } from '../../lib/router'
import { createListMemory, nextSort, sortRows, type SortState, type SortValue } from '../../lib/sort'
import { useActiveVersion, useFirmViews, type FirmView } from '../../store/evaluations'
import { PORTFOLIO_STATUS_LABELS, approvedLimit, hasEarlyWarning, type PortfolioStatus } from '../../store/portfolio'
import { GradeChange, PortfolioStatusBadge } from './common'

const FILTERS: (PortfolioStatus | 'all')[] = ['all', 'approved', 'revisedApproved', 'rejected', 'pending']

type SortKey = 'firm' | 'sector' | 'status' | 'grade' | 'limit' | 'utilization' | 'decidedAt'

const STATUS_ORDER: Record<PortfolioStatus, number> = { approved: 0, revisedApproved: 1, pending: 2, rejected: 3 }

/** Firmaya girip dönünce filtre, sıralama ve kaydırma konumu korunur. */
const memory = createListMemory({ status: 'all' as PortfolioStatus | 'all', query: '', sort: null as SortState<SortKey> | null })

export function PortfolioFirmList() {
  const views = useFirmViews()
  const version = useActiveVersion()
  const [status, setStatus] = useState<PortfolioStatus | 'all'>(memory.get().status)
  const [query, setQuery] = useState(memory.get().query)
  const [sort, setSort] = useState<SortState<SortKey> | null>(memory.get().sort)
  useEffect(() => memory.set({ status, query, sort }), [status, query, sort])
  useEffect(() => {
    const y = memory.takeScroll()
    if (y !== null) window.scrollTo(0, y)
  }, [])
  const open = (firmId: string) => {
    memory.rememberScroll()
    navigate(`/portfoy/firma/${firmId}`)
  }
  const onSort = (key: SortKey) => setSort((cur) => nextSort(cur, key, key === 'limit' || key === 'utilization' || key === 'decidedAt' ? 'desc' : 'asc'))

  const count = (s: PortfolioStatus | 'all') => (s === 'all' ? views.length : views.filter((v) => v.status === s).length)
  const rows = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR')
    const accessors: Record<SortKey, (v: FirmView) => SortValue> = {
      firm: (v) => v.firm.name,
      sector: (v) => v.config.sectors[v.firm.sectorId].label,
      status: (v) => STATUS_ORDER[v.status],
      grade: (v) => gradeRank(v.current.grade),
      limit: (v) => (approvedLimit(v) > 0 ? approvedLimit(v) : null),
      utilization: (v) => (approvedLimit(v) > 0 ? (v.decision?.utilization ?? 0) : null),
      decidedAt: (v) => v.decision?.decidedAt ?? null,
    }
    const base = views
      .filter((v) => status === 'all' || v.status === status)
      .filter((v) => !q || v.firm.name.toLocaleLowerCase('tr-TR').includes(q) || v.firm.vkn.includes(q))
      .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.firm.name.localeCompare(b.firm.name, 'tr'))
    return sortRows(base, sort, accessors)
  }, [views, status, query, sort])

  return (
    <AppShell role="portfoy" title="Firma Listesi" actions={<ModelVersionTag version={version} />}>
      <Card bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-line px-5 py-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex w-fit flex-wrap gap-1 rounded-md border border-line bg-subtle p-0.5">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setStatus(f)}
                className={cx(
                  'whitespace-nowrap rounded px-3 py-1.5 text-13',
                  status === f ? 'bg-surface font-medium text-navy shadow-card' : 'text-muted hover:text-ink',
                )}
              >
                {f === 'all' ? 'Tümü' : PORTFOLIO_STATUS_LABELS[f]}
                <span className="num ml-1.5 text-xs text-faint">{count(f)}</span>
              </button>
            ))}
          </div>
          <div className="relative xl:w-72">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <input className={cx(inputClass, 'pl-8')} placeholder="Firma adı veya VKN" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Ara" />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm">
            <thead>
              <tr className="border-b border-line bg-subtle/60 text-left">
                <SortTh label="Firma" sortKey="firm" sort={sort} onSort={onSort} className="px-5 py-2.5" />
                <SortTh label="Sektör" sortKey="sector" sort={sort} onSort={onSort} className="px-3 py-2.5" />
                <SortTh label="Durum" sortKey="status" sort={sort} onSort={onSort} className="px-3 py-2.5" />
                <SortTh label="Not (karar → güncel)" sortKey="grade" sort={sort} onSort={onSort} className="px-3 py-2.5" />
                <SortTh label="Onaylı limit" sortKey="limit" sort={sort} onSort={onSort} align="right" className="px-3 py-2.5" />
                <SortTh label="Kullanım" sortKey="utilization" sort={sort} onSort={onSort} align="right" className="px-3 py-2.5" />
                <SortTh label="Karar tarihi" sortKey="decidedAt" sort={sort} onSort={onSort} className="px-3 py-2.5" />
                <th className="w-8">
                  <span className="sr-only">Aç</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((v) => {
                const limit = approvedLimit(v)
                return (
                  <tr key={v.firm.id} onClick={() => open(v.firm.id)} className="cursor-pointer border-b border-line last:border-b-0 hover:bg-subtle/60">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-1.5 font-medium text-ink">
                        <button
                          type="button"
                          className="rounded-sm text-left font-medium hover:underline"
                          onClick={(e) => {
                            e.stopPropagation()
                            open(v.firm.id)
                          }}
                        >
                          {v.firm.name}
                        </button>
                        {v.firm.segment === 'holding' && <Badge tone="navy">Holding</Badge>}
                        {v.firm.imported && <Badge tone="accent">Dosyadan</Badge>}
                        {hasEarlyWarning(v) && v.status !== 'pending' && (
                          <span title="Erken uyarı">
                            <span className="sr-only">Erken uyarı</span>
                            <AlertTriangle size={14} aria-hidden="true" className={v.current.earlyWarnings.critical.length ? 'text-negative' : 'text-warning-mark'} />
                          </span>
                        )}
                      </div>
                      <div className="num text-xs text-muted">
                        {v.firm.city} · VKN {v.firm.vkn}
                      </div>
                    </td>
                    <td className="px-3 py-3">{v.config.sectors[v.firm.sectorId].label}</td>
                    <td className="px-3 py-3">
                      <PortfolioStatusBadge view={v} />
                    </td>
                    <td className="px-3 py-3">
                      <GradeChange from={v.decision?.system.grade ?? null} to={v.current.grade} />
                    </td>
                    <td className="num whitespace-nowrap px-3 py-3 text-right">{limit > 0 ? formatTL(limit) : <span className="text-muted">—</span>}</td>
                    <td className="num whitespace-nowrap px-3 py-3 text-right">{limit > 0 ? formatPercent(v.decision?.utilization ?? 0, 0) : <span className="text-muted">—</span>}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-muted">{v.decision ? formatDate(v.decision.decidedAt) : 'Karar bekleniyor'}</td>
                    <td className="pr-4 text-faint">
                      <ChevronRight size={16} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </AppShell>
  )
}
