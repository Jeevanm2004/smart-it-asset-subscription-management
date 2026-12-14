import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CreditCard,
  Laptop,
  LayoutDashboard,
  PiggyBank,
  Search,
  Users,
  X,
} from 'lucide-react'
import { assetsApi, employeesApi, subscriptionsApi } from '../api/client'
import type { Asset, Employee, Subscription } from '../types'
import { StatusBadge } from './UI'

interface PaletteItem {
  id: string
  group: 'Pages' | 'IT Assets' | 'Subscriptions' | 'Employees'
  title: string
  subtitle: string
  badge?: string
  to: string
}

const STATIC_PAGES: PaletteItem[] = [
  {
    id: 'page-dashboard',
    group: 'Pages',
    title: 'Technology Management Dashboard',
    subtitle: 'KPIs, charts, upcoming renewals & warranties',
    to: '/',
  },
  {
    id: 'page-employees',
    group: 'Pages',
    title: 'Employee Management',
    subtitle: 'Directory, departments & assigned assets',
    to: '/employees',
  },
  {
    id: 'page-assets',
    group: 'Pages',
    title: 'IT Assets Inventory',
    subtitle: 'Search hardware, statuses & assignments',
    to: '/assets',
  },
  {
    id: 'page-subscriptions',
    group: 'Pages',
    title: 'Software Subscriptions',
    subtitle: 'Licenses, utilization & renewals',
    to: '/subscriptions',
  },
  {
    id: 'page-budget',
    group: 'Pages',
    title: 'Budget, Insights & Reminders',
    subtitle: 'Monthly budget, savings & email digests',
    to: '/budget',
  },
]

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [assets, setAssets] = useState<Asset[]>([])
  const [subs, setSubs] = useState<Subscription[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loaded, setLoaded] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => {
    if (!open) {
      setQuery('')
      setActiveIndex(0)
      return
    }
    if (loaded) return
    Promise.all([assetsApi.list(), subscriptionsApi.list(), employeesApi.list()])
      .then(([a, s, e]) => {
        setAssets(a)
        setSubs(s)
        setEmployees(e)
        setLoaded(true)
      })
      .catch(() => {})
  }, [open, loaded])

  const allItems = useMemo<PaletteItem[]>(() => {
    const assetItems: PaletteItem[] = assets.map((a) => ({
      id: `asset-${a.id}`,
      group: 'IT Assets',
      title: `${a.asset_code} · ${a.asset_name}`,
      subtitle: `${a.brand} ${a.model} · SN: ${a.serial_number}`,
      badge: a.asset_status,
      to: `/assets/${a.id}`,
    }))
    const subItems: PaletteItem[] = subs.map((s) => ({
      id: `sub-${s.id}`,
      group: 'Subscriptions',
      title: s.subscription_name,
      subtitle: `${s.service_provider} · ${s.billing_cycle}`,
      badge: s.subscription_status,
      to: `/subscriptions/${s.id}`,
    }))
    const empItems: PaletteItem[] = employees.map((e) => ({
      id: `emp-${e.id}`,
      group: 'Employees',
      title: `${e.employee_name} (${e.employee_id})`,
      subtitle: `${e.department} · ${e.email}`,
      badge: e.employment_status,
      to: `/assets?employee=${e.id}`,
    }))
    return [...STATIC_PAGES, ...assetItems, ...subItems, ...empItems]
  }, [assets, subs, employees])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return allItems.slice(0, 10)
    return allItems
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q)
      )
      .slice(0, 12)
  }, [allItems, query])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0))
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault()
        navigate(filtered[activeIndex].to)
        onClose()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, filtered, activeIndex, navigate, onClose])

  if (!open) return null

  const groupIcon = (group: PaletteItem['group']) => {
    if (group === 'IT Assets') return <Laptop className="h-4 w-4 text-indigo-500 shrink-0" />
    if (group === 'Subscriptions')
      return <CreditCard className="h-4 w-4 text-cyan-600 shrink-0" />
    if (group === 'Employees') return <Users className="h-4 w-4 text-emerald-600 shrink-0" />
    if (group === 'Pages') return <LayoutDashboard className="h-4 w-4 text-slate-500 shrink-0" />
    return <PiggyBank className="h-4 w-4 text-slate-500 shrink-0" />
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-slate-950/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden animate-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to pages, assets, subscriptions, or employees..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close quick search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-0.5">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No matching pages, assets, subscriptions, or employees.
            </p>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  navigate(item.to)
                  onClose()
                }}
                onMouseEnter={() => setActiveIndex(idx)}
                className={`w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                  idx === activeIndex ? 'bg-indigo-50 text-indigo-950' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {groupIcon(item.group)}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{item.title}</p>
                    <p className="text-xs text-slate-500 truncate">{item.subtitle}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {item.badge && <StatusBadge status={item.badge} />}
                  <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                    {item.group}
                  </span>
                </div>
              </button>
            ))
          )}
        </div>

        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <span>Use ↑ ↓ to navigate · Enter to open</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  )
}
