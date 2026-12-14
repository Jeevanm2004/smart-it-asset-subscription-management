import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  ChevronRight,
  Clock,
  CreditCard,
  Laptop,
  LayoutDashboard,
  LogOut,
  Menu,
  PiggyBank,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { useAuth } from './AuthContext'
import { CommandPalette } from './CommandPalette'
import { AvatarInitials } from './UI'

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/employees', label: 'Employees', icon: Users },
  { to: '/assets', label: 'IT Assets', icon: Laptop },
  { to: '/subscriptions', label: 'Subscriptions', icon: CreditCard },
  { to: '/budget', label: 'Budget & Insights', icon: PiggyBank },
]

function getSectionLabel(pathname: string): string {
  if (pathname === '/') return 'Executive Overview'
  if (pathname.startsWith('/employees')) return 'People & Asset Directory'
  if (pathname.startsWith('/assets/new')) return 'Register New Hardware'
  if (pathname.startsWith('/assets/')) return 'Asset Lifecycle & QR'
  if (pathname.startsWith('/assets')) return 'IT Asset Inventory'
  if (pathname.startsWith('/subscriptions/new')) return 'New Recurring Subscription'
  if (pathname.startsWith('/subscriptions/')) return 'Subscription & Licenses'
  if (pathname.startsWith('/subscriptions')) return 'Software Subscriptions'
  if (pathname.startsWith('/budget')) return 'Budget, Savings & Reminders'
  return 'Workspace'
}

export function Layout() {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [])

  const sidebarContent = (
    <div className="flex h-full flex-col bg-gradient-to-b from-slate-950 via-slate-900 to-indigo-950 text-slate-100 border-r border-slate-800/80">
      <div className="flex items-center justify-between px-5 py-5 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/25 shrink-0">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-white">PayAssured</p>
            <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
              Smart IT Asset &amp; Subscription Management System
            </p>
          </div>
        </div>
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden text-slate-400 hover:text-white"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 pt-5 pb-2">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 px-2">
          Platform
        </p>
      </div>

      <nav className="flex-1 px-3 space-y-1">
        {navItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 ${
                isActive
                  ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-md shadow-indigo-950/50'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
                      isActive ? 'text-white' : 'text-slate-400 group-hover:text-indigo-300'
                    }`}
                  />
                  <span>{label}</span>
                </span>
                {isActive && <ChevronRight className="h-3.5 w-3.5 text-indigo-200" />}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="px-4 py-4 border-t border-white/10 space-y-3 bg-black/20">
        {user && (
          <div className="rounded-xl bg-white/5 border border-white/10 px-3 py-2.5 flex items-center gap-2.5">
            <AvatarInitials name={user.full_name} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1.5">
                <p className="text-xs font-semibold text-white truncate">{user.full_name}</p>
                <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-indigo-500/25 text-indigo-200 border border-indigo-400/20">
                  {user.role}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate mt-0.5">{user.email}</p>
            </div>
          </div>
        )}
        <button
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-slate-50 via-slate-50 to-indigo-50/40">
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-50 w-72 max-w-[85vw] h-full">{sidebarContent}</aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between bg-white/80 backdrop-blur-md border-b border-slate-200/80 px-4 py-3 sm:px-6 lg:px-8 xl:px-10">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden text-slate-700 hover:text-slate-900 p-1 rounded-lg hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
              <span className="font-medium text-slate-400">PayAssured</span>
              <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
              <span className="font-semibold text-slate-800">{getSectionLabel(pathname)}</span>
            </div>
            <span className="sm:hidden text-sm font-semibold text-slate-900 truncate">
              Smart IT Asset &amp; Subscription Management System
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-white hover:border-indigo-300 px-3 py-1.5 text-xs text-slate-500 transition-all shadow-xs"
            >
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <span className="hidden md:inline">Quick jump...</span>
              <kbd className="hidden sm:inline-flex items-center rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-400">
                ⌘K
              </kbd>
            </button>
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/80 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live MySQL
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 tabular-nums">
              <Clock className="h-3 w-3 text-slate-400" />
              INR (₹) · IST
            </span>
            <a
              href={`${import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'}/docs`}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 transition-colors"
            >
              <Sparkles className="h-3 w-3" /> API Docs
            </a>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 xl:px-10 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  )
}
