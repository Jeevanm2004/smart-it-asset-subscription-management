import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, CreditCard, Laptop, ShieldCheck, TrendingUp } from 'lucide-react'
import { useAuth } from '../components/AuthContext'
import { useToast } from '../components/ToastContext'
import { extractApiError } from '../utils/format'

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@payassured.demo', pass: 'Admin@123', desc: 'Full access' },
  { label: 'Manager', email: 'manager@payassured.demo', pass: 'Manager@123', desc: 'Assets & subs' },
  { label: 'Viewer', email: 'viewer@payassured.demo', pass: 'Viewer@123', desc: 'Read-only' },
]

const HIGHLIGHTS = [
  {
    icon: Laptop,
    title: 'Centralized IT Asset Lifecycle',
    desc: 'Track hardware, warranties, QR labels, and employee assignment audit trails.',
  },
  {
    icon: CreditCard,
    title: 'Recurring SaaS & Cloud Spend',
    desc: 'Normalized INR monthly/annual cost math with calendar-accurate renewals.',
  },
  {
    icon: TrendingUp,
    title: 'Budget & License Optimization',
    desc: 'Spot underutilized (<50%) seats, budget variance, and 30-day IST alerts.',
  },
]

export function LoginPage() {
  const { login, register } = useAuth()
  const { showSuccess, showError } = useToast()
  const navigate = useNavigate()

  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      if (mode === 'login') {
        await login(email, password)
        showSuccess('Signed in successfully.')
      } else {
        await register(fullName, email, password)
        showSuccess('Account created (Viewer role).')
      }
      navigate('/')
    } catch (err) {
      const msg = extractApiError(err)
      setError(msg)
      showError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen relative overflow-hidden bg-slate-950 flex items-center justify-center px-4 py-12">
      {/* Ambient gradient glows */}
      <div className="pointer-events-none absolute -top-40 -left-40 h-96 w-96 rounded-full bg-indigo-600/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-violet-600/20 blur-3xl" />

      <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left brand showcase */}
        <div className="lg:col-span-6 space-y-6 text-white px-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-200">
            <ShieldCheck className="h-3.5 w-3.5 text-indigo-300" />
            PayAssured Internal Technology Management
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
            Smart IT Asset &amp; Subscription Management System
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-lg">
            A unified operational console for hardware inventory, employee allocation, INR
            recurring spend analytics, and upcoming renewal governance.
          </p>

          <div className="space-y-4 pt-2">
            {HIGHLIGHTS.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-3.5">
                <div className="rounded-xl bg-white/10 border border-white/10 p-2.5 text-indigo-300 shrink-0">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{title}</p>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right auth card */}
        <div className="lg:col-span-6">
          <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/20 p-6 sm:p-8 space-y-5 max-w-md mx-auto">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {mode === 'login' ? 'Welcome back' : 'Create a viewer account'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {mode === 'login'
                  ? 'Sign in with your organization credentials or a local demo role.'
                  : 'Self-registered accounts start with read-only Viewer permissions.'}
              </p>
            </div>

            <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode('login')
                  setError(null)
                }}
                className={`flex-1 py-2 rounded-lg transition-all ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register')
                  setError(null)
                }}
                className={`flex-1 py-2 rounded-lg transition-all ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Register (Viewer)
              </button>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700 font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="label-text">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="input-field"
                    placeholder="Your name"
                  />
                </div>
              )}
              <div>
                <label className="label-text">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field"
                  placeholder="admin@payassured.demo"
                />
              </div>
              <div>
                <label className="label-text">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field"
                  placeholder="Enter password"
                />
              </div>
              <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                {submitting
                  ? mode === 'login'
                    ? 'Signing in...'
                    : 'Creating account...'
                  : mode === 'login'
                    ? 'Sign In to Workspace'
                    : 'Create Account'}
              </button>
            </form>

            {mode === 'login' && (
              <div className="pt-4 border-t border-slate-100">
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Quick Demo Login (Click to fill)
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {DEMO_ACCOUNTS.map((acct) => (
                    <button
                      key={acct.label}
                      type="button"
                      onClick={() => {
                        setEmail(acct.email)
                        setPassword(acct.pass)
                        setError(null)
                      }}
                      className={`rounded-xl border px-2.5 py-2 text-center transition-all ${
                        email === acct.email
                          ? 'border-indigo-500 bg-indigo-50 ring-2 ring-indigo-500/20'
                          : 'border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50'
                      }`}
                    >
                      <p className="text-xs font-semibold text-slate-900">{acct.label}</p>
                      <p className="text-[10px] text-slate-500">{acct.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
