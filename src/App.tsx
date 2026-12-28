import { host } from './guideHost'
import { useCallback, useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router'
import { Bookmark, Compass, Info, ShieldCheck, UserRound, WifiOff, X } from 'lucide-react'
import { site } from '../shared/config.ts'
import { addDays, isNight, stamp, weekend } from '../shared/time.ts'
import { afterHours, cardsFor, initial, type Filters } from '../shared/catalog.ts'
import type { Account, Guide } from '../shared/types.ts'
import { ApiError, errorText, getGuide, guest, read, saveOnReturn, write } from './api'
import { AppContext, type Store } from './context'
import { Logo } from './Art'
import { Demo, Empty, Loading, nextPath } from './ui'
import Home from './Home'
import { VenuePage, ReportPage, ClaimPage } from './Venue'
import { About, AccountPage, SignIn } from './Account'
const Admin = lazy(() => import('./Admin'))

function Navigation({ account, demo }: { account: Account; demo: boolean }) {
  const items = [
    { label: 'Tonight', icon: Compass, to: '/' },
    { label: 'Saved', icon: Bookmark, to: '/saved' },
    ...(account.user?.role === 'admin' ? [{ label: 'Admin', icon: ShieldCheck, to: '/admin' }] : []),
    { label: 'About', icon: Info, to: '/about' },
    {
      label: account.user ? 'Account' : 'Sign in',
      icon: UserRound,
      to: account.user ? '/account' : '/signin',
    },
  ]
  return (
    <header className="topbar">
      <div className="container top-wrap">
        <Link to="/" className="brand" aria-label={site.name}>
          <Logo />
          {site.name}
        </Link>
        {demo && <Demo />}
        <nav aria-label="Main">
          {items.map(({ label, icon: Icon, to }) => (
            <NavLink key={to} to={to} end={to === '/'}>
              <Icon size={21} strokeWidth={1.9} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  )
}

const scrollPositions = new Map<string, number>()
export default function App() {
  const [guide, setGuide] = useState<Guide | undefined>(host.snapshot?.guide)
  const [account, setAccount] = useState<Account>(guest)
  const [offline, setOffline] = useState(false)
  const [ready, setReady] = useState(!!host.snapshot)
  const [loadError, setLoadError] = useState('')
  const [flash, setFlash] = useState('')
  const [now, setNow] = useState(Date.now)
  const [filters, setFilters] = useState<Filters>(initial)
  const [sort, setSort] = useState('verdict')
  const [picked, setPicked] = useState('')
  const home = { filters, setFilters, sort, setSort }
  const { pathname, search, key } = useLocation()
  const navigation = useNavigationType()
  const navigate = useNavigate()
  const timer = useRef<number>(0)
  const notify = useCallback((text: string) => {
    setFlash(text)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setFlash(''), 3800)
  }, [])
  const refreshGuide = useCallback(async () => {
    const { data, offline } = await getGuide()
    setGuide(data)
    setOffline(offline)
    if (offline) setAccount(guest)
  }, [])
  const refreshMe = useCallback(async () => {
    const current = await read<Account>('me')
    setAccount(current)
    return current
  }, [])
  const refresh = useCallback(async () => {
    setLoadError('')
    const [browse, auth] = await Promise.allSettled([refreshGuide(), refreshMe()])
    if (browse.status === 'rejected') setLoadError(errorText(browse.reason))
    if (auth.status === 'rejected') setAccount(guest)
    setReady(true)
  }, [refreshGuide, refreshMe])
  useEffect(() => {
    void refresh()
    const interval = window.setInterval(() => setNow(Date.now()), 15000)
    function resumed() {
      setNow(Date.now())
      if (document.visibilityState === 'visible') void refresh()
    }
    window.addEventListener('online', resumed)
    window.addEventListener('offline', resumed)
    document.addEventListener('visibilitychange', resumed)
    return () => {
      clearInterval(interval)
      window.removeEventListener('online', resumed)
      window.removeEventListener('offline', resumed)
      document.removeEventListener('visibilitychange', resumed)
    }
  }, [refresh])
  const selectedParam = new URLSearchParams(search).get('date')
  const friday = guide?.friday ?? weekend(now).friday
  const extra = guide && afterHours(guide, now)
  // A shared link must never silently present this weekend as the linked date.
  const date =
    pathname.startsWith('/venue/') && selectedParam && isNight(selectedParam)
      ? selectedParam
      : [selectedParam, picked, weekend(now).selected].find(
          (d) => d === friday || d === addDays(friday, 1) || (!!extra && d === extra),
        ) || friday
  const cards = useMemo(() => (guide ? cardsFor(guide, date, now) : []), [guide, date, now])
  useEffect(() => {
    if (
      guide &&
      !offline &&
      weekend(now).friday !== friday &&
      weekend(guide.now).friday !== weekend(now).friday &&
      Math.abs(guide.now - now) < 86400000
    ) {
      void refreshGuide().catch(() => {})
    }
  }, [now, friday, offline]) // Refresh the two-night payload at weekend rollover.
  useEffect(() => {
    document.title = site.name
    if (!guide) return
    const restore = navigation === 'POP' ? scrollPositions.get(key) : 0
    window.scrollTo(0, restore ?? 0)
    if (!restore) document.getElementById('content')?.focus({ preventScroll: true })
    const remember = () => scrollPositions.set(key, window.scrollY)
    window.addEventListener('scroll', remember, { passive: true })
    return () => window.removeEventListener('scroll', remember)
  }, [key, !!guide, navigation])
  useEffect(() => {
    if (new URLSearchParams(search).get('signin') === 'ok' && account.user && guide) {
      const destination = nextPath(sessionStorage.getItem('signin-next'))
      const requested = sessionStorage.getItem('signin-save')
      const pick = guide.venues.find((v) => v.id === requested)
      sessionStorage.removeItem('signin-next')
      sessionStorage.removeItem('signin-save')
      navigate(destination, { replace: true })
      if (pick) void saveOnReturn(pick, account, refreshMe).then(notify)
      else notify('Signed in')
    }
  }, [search, account, guide, navigate, notify, refreshMe])
  const mutate: Store['mutate'] = async (path, method, input = {}) => {
    if (offline) throw new Error('Reconnect to make changes.')
    try {
      return await write(path, method, input, account.csrf)
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setAccount(guest)
      throw e
    }
  }
  function changeDate(d: string) {
    setPicked(d)
    if (selectedParam) navigate(pathname + '?date=' + d, { replace: true })
  }
  const demo =
    guide?.demo ||
    guide?.nights.some((n) => n.sample) ||
    guide?.summaries.some((s) => s.sample) ||
    ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <Navigation account={account} demo={!!demo} />
      <main className="container" id="content" tabIndex={-1}>
        {loadError && (
          <div className="offline" role="alert">
            {loadError}{' '}
            <button className="text-button" onClick={refresh}>
              Retry
            </button>
          </div>
        )}
        {!guide || !ready ? (
          !loadError && <Loading />
        ) : (
          <AppContext.Provider
            value={{
              guide,
              account,
              now,
              date,
              changeDate,
              cards,
              offline,
              notify,
              refreshMe,
              refreshGuide:
                account.user?.role === 'admin'
                  ? async () => setGuide(await read<Guide>('admin/guide'))
                  : refreshGuide,
              mutate,
            }}
          >
            {offline && (
              <div className="offline" role="status">
                <WifiOff size={18} />
                Offline · Saved {stamp(guide.now)}. Live details TBC.{' '}
                <button className="text-button" onClick={refresh}>
                  Retry
                </button>
              </div>
            )}
            <Suspense fallback={<Loading />}>
              <Routes>
                <Route path="/" element={<Home {...home} />} />
                <Route path="/saved" element={<Home {...home} saved />} />
                <Route path="/venue/:id" element={<VenuePage />} />
                <Route path="/venue/:id/report" element={<ReportPage />} />
                <Route path="/venue/:id/claim" element={<ClaimPage />} />
                <Route path="/about" element={<About />} />
                <Route path="/account" element={<AccountPage />} />
                <Route path="/signin" element={<SignIn />} />
                <Route path="/admin" element={<Admin />} />
                <Route
                  path="*"
                  element={
                    <Empty
                      title="This page has moved"
                      action={
                        <Link className="btn primary" to="/">
                          Browse venues
                        </Link>
                      }
                    />
                  }
                />
              </Routes>
            </Suspense>
          </AppContext.Provider>
        )}
      </main>
      {flash && (
        <div className="toast" role="status">
          {flash}
          <button className="icon" aria-label="Dismiss message" onClick={() => setFlash('')}>
            <X size={16} />
          </button>
        </div>
      )}
    </>
  )
}
