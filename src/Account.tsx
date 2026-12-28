import { host } from './guideHost'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  LogOut,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react'
import { site } from '../shared/config.ts'
import { canReport, vancouver } from '../shared/time.ts'
import type { Report } from '../shared/types.ts'
import { useApp } from './context'
import { errorText, saveOnReturn } from './api'
import { Skyline, Poster } from './Art'
import { Action, Back, currency, dateLabel, nextPath, Notice, Sample, Sheet, venueLink } from './ui'

export function SignIn() {
  const { account, guide, mutate, refreshMe, notify, offline } = useApp()
  const [age, setAge] = useState(false)
  const [busy, setBusy] = useState(false)
  const { search, state } = useLocation()
  const pick = guide.venues.find((v) => v.id === state?.save)
  const query = new URLSearchParams(search)
  const [error, setError] = useState(
    query.get('signin') === 'failed' ? 'Sign-in didn’t finish. Try again or keep browsing.' : '',
  )
  const next = nextPath(query.get('next'))
  if (account.user && !busy)
    return (
      <Navigate to={account.user.role === 'admin' && !query.has('next') ? '/admin' : next} replace />
    )
  async function signIn(role?: 'user' | 'admin') {
    if (!age) {
      setError('Confirm you’re at least 19 to sign in.')
      return
    }
    setBusy(true)
    setError('')
    try {
      if (role) {
        await mutate('auth/demo', 'POST', { role, ageConfirmed: true })
        const me = await refreshMe()
        if (!me.user)
          throw new Error(
            host.review
              ? 'Reopen the review and try again.'
              : 'Use the HTTPS demo in Safari, or open localhost in Chrome with cookies enabled.',
          )
        notify(
          pick
            ? await saveOnReturn(pick, me, refreshMe)
            : role === 'admin'
              ? 'Signed in as demo admin'
              : 'Signed in as demo user',
        )
      } else {
        const result = await mutate<{ url: string }>('auth/google', 'POST', { ageConfirmed: true })
        sessionStorage.setItem('signin-next', next)
        if (pick) sessionStorage.setItem('signin-save', pick.id)
        else sessionStorage.removeItem('signin-save')
        window.location.assign(result.url)
      }
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="narrow sign-in">
      <Back />
      <Skyline />
      <h1 className="page-title">
        Sign in<span>.</span>
      </h1>
      <p className="intro">
        {pick
          ? 'Sign in to save ' + pick.name + ' to your shortlist.'
          : 'Save your picks, share a night out and help others decide where to go.'}
      </p>
      <div className="panel controls">
        {guide.demo && (
          <div className="demo-copy">
            <strong>{host.review ? 'Review demo' : 'Local demo'}</strong>
            <p>
              {host.review
                ? 'Use fictional details. Try both roles in this tab by signing out between visits. Changes stay in this tab.'
                : 'Try either role without a Google account. Demo activity stays in this local database.'}
            </p>
          </div>
        )}
        <label className="check">
          <input type="checkbox" checked={age} onChange={(e) => setAge(e.target.checked)} />
          <span>I’m 19 or older</span>
        </label>
        {error && <Notice>{error}</Notice>}
        {guide.demo ? (
          <div className="stack fine">
            <button className="btn primary" disabled={busy || offline} onClick={() => signIn('user')}>
              <UserRound size={19} />
              Continue as demo user
            </button>
            <button className="btn secondary" disabled={busy || offline} onClick={() => signIn('admin')}>
              <ShieldCheck size={19} />
              Continue as demo admin
            </button>
          </div>
        ) : (
          <button className="btn google" disabled={busy || offline} onClick={() => signIn()}>
            Continue with Google
          </button>
        )}
        <p className="small muted">
          {guide.demo
            ? 'Demo data is illustrative.'
            : 'We store your Google account identifier and email so you can return.'}{' '}
          <Link className="inline-link" to="/about">
            Privacy & moderation
          </Link>
        </p>
      </div>
      <Link className="text-button center" to="/">
        Keep browsing as a guest <ArrowRight size={15} />
      </Link>
    </div>
  )
}

export function AccountPage() {
  const { account, guide, now, date, refreshMe, refreshGuide, mutate, notify } = useApp()
  const [name, setName] = useState(account.user?.displayName ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [remove, setRemove] = useState<Report | 'account' | null>(null)
  const navigate = useNavigate()
  if (!account.user) return <Navigate to="/signin?next=/account" replace />
  async function action(type: 'name' | 'logout' | 'delete') {
    setBusy(true)
    setError('')
    try {
      if (type === 'name') await mutate('me', 'PATCH', { displayName: name })
      else if (type === 'logout') await mutate('auth/logout', 'POST')
      else if (remove)
        await mutate(remove === 'account' ? 'me' : 'reports/' + remove.id, 'DELETE', { confirm: true })
      if (type === 'logout' || (type === 'delete' && remove === 'account'))
        navigate('/', { replace: true })
      await refreshMe()
      if (type === 'delete' && remove !== 'account') await refreshGuide()
      notify(
        type === 'name'
          ? 'Name saved'
          : type === 'logout'
            ? 'Signed out'
            : remove === 'account'
              ? 'Account deleted'
              : 'Report deleted',
      )
      setRemove(null)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  const user = account.user
  const favourites = guide.venues.filter((v) => account.favourites.includes(v.id))
  return (
    <div className="narrow account">
      <Back />
      <h1 className="page-title">
        My account<span>.</span>
      </h1>
      <p className="muted intro">
        {user.email} · {user.role === 'admin' ? 'Admin' : 'Member'}
      </p>
      <form
        className="panel controls"
        onSubmit={(e) => {
          e.preventDefault()
          action('name')
        }}
      >
        <label>
          Display name
          <input required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="spread">
          <button type="button" className="text-button" disabled={busy} onClick={() => action('logout')}>
            <LogOut size={16} />
            Sign out
          </button>
          <Action secondary busy={busy} disabled={name.trim() === user.displayName}>
            Save name
          </Action>
        </div>
        {error && !remove && <Notice>{error}</Notice>}
      </form>
      {user.role === 'admin' && (
        <Link to="/admin" className="btn primary">
          <ShieldCheck size={17} />
          Open admin
        </Link>
      )}
      <section className="panel">
        <div className="spread">
          <h2>My reports</h2>
          <span className="muted">{account.reports.length}</span>
        </div>
        {!account.reports.length && (
          <p className="muted">
            Your submissions and their status will appear here.{' '}
            <Link className="inline-link" to="/">
              Find a venue
            </Link>
          </p>
        )}
        {account.reports.map((r) => {
          const v = guide.venues.find((v) => v.id === r.venueId)
          const editable =
            canReport(r.night, now) || (guide.demo && r.sample && r.night > vancouver(now).date)
          return (
            <article className="mine" key={r.id}>
              <div className="spread">
                <strong>{v?.name}</strong>
                <span className={'status ' + r.status}>{r.status}</span>
              </div>
              <p className="small muted">
                {dateLabel(r.night)} · {currency(r.coverPaid)} cover · Worth {r.worth}/5{' '}
                {r.sample && <Sample />}
              </p>
              {r.comment && <p>{r.comment}</p>}
              <div className="spread">
                {editable ? (
                  <Link className="text-button" to={'/venue/' + r.venueId + '/report?date=' + r.night}>
                    Edit report
                  </Link>
                ) : (
                  <span className="muted small">Editing closed</span>
                )}
                <button
                  className="text-button danger"
                  onClick={() => {
                    setError('')
                    setRemove(r)
                  }}
                >
                  Delete report
                </button>
              </div>
            </article>
          )
        })}
      </section>
      <section className="panel">
        <div className="spread">
          <h2>Favourites</h2>
          <Bookmark size={20} />
        </div>
        {favourites.length ? (
          favourites.map((v) => (
            <Link className="saved-row" key={v.id} to={venueLink(v.id, date)}>
              <Poster id={v.id} />
              {v.name}
              <ChevronRight size={18} />
            </Link>
          ))
        ) : (
          <p className="muted">
            Tap a bookmark on the{' '}
            <Link className="inline-link" to="/">
              lineup
            </Link>{' '}
            to save a venue.
          </p>
        )}
      </section>
      <button
        className="text-button danger"
        onClick={() => {
          setError('')
          setRemove('account')
        }}
      >
        <Trash2 size={16} />
        Delete account
      </button>
      {remove && (
        <Sheet
          title={remove === 'account' ? 'Delete account?' : 'Delete report?'}
          close={() => setRemove(null)}
        >
          <div className="sheet-body">
            <p>
              {remove === 'account'
                ? 'This removes your account, sessions, reports, favourites, claims, flags and any waitlist entry matching this email.'
                : 'Your report and its contribution to public totals will be removed.'}{' '}
              This can’t be undone.
            </p>
            {error && <Notice>{error}</Notice>}
          </div>
          <div className="sheet-actions">
            <button className="text-button" onClick={() => setRemove(null)}>
              Cancel
            </button>
            <button className="btn destructive" disabled={busy} onClick={() => action('delete')}>
              Confirm deletion
            </button>
          </div>
        </Sheet>
      )}
    </div>
  )
}

export function About() {
  const { guide, mutate, offline } = useApp()
  const [address, setAddress] = useState('')
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await mutate('waitlist', 'POST', { email: address })
      setDone(true)
      setAddress('')
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="narrow about">
      <Back />
      <h1 className="page-title">
        About the guide<span>.</span>
      </h1>
      <p className="intro">
        {site.name} is a 30-day pilot for people 19 and up choosing where to go on Friday and Saturday in
        Granville, Gastown and Yaletown.
      </p>
      <section className="panel">
        <h2>Get the weekend list</h2>
        {done ? (
          <p className="with-icon">
            <CheckCircle2 size={19} />
            {host.review
              ? 'Added to the local demo count. Address discarded.'
              : guide.demo
                ? 'Added to the local demo list. No email sent.'
                : 'You’re on the waitlist.'}
          </p>
        ) : (
          <form className="controls" onSubmit={submit}>
            <label>
              Email address
              <input
                type="email"
                autoComplete={host.review ? 'off' : 'email'}
                maxLength={254}
                required
                value={address}
                placeholder={guide.demo ? 'demo@example.invalid' : 'you@example.com'}
                onChange={(e) => setAddress(e.target.value)}
              />
            </label>
            {error && <Notice>{error}</Notice>}
            <Action busy={busy} disabled={offline}>
              Join waitlist <ArrowRight size={17} />
            </Action>
            <p className="small muted">
              {host.review
                ? 'Use a test address. The demo discards it and sends no email.'
                : guide.demo
                  ? 'Use a test address. No email leaves the demo.'
                  : 'By joining, you agree to receive pilot updates. No account required.'}
            </p>
          </form>
        )}
      </section>
      <section>
        <h2>How the picks work</h2>
        <p>
          A person checks public venue pages and event listings. Each verdict is an editorial call out of
          five, with a reason. Featured venues are labelled and only break ties. Sample labels mark
          examples.
        </p>
        <p>
          TBC means we couldn’t confirm it. Opening hours, drink prices and usual music are a guide.
          Check the event link before paying. Times are local to Vancouver. Night details expire at
          close, or 4 am if unknown.
        </p>
        <h2>Community reports</h2>
        <p>
          Signed-in visitors can report once per night at each venue. We review comments for abuse, spam
          and identifying details before publication. Only approved reports contribute to crowd scores,
          value and median cover. Use “Report comment” to request a second look.
        </p>
        {host.review ? (
          <>
            <h2>Review privacy</h2>
            <p>
              Use fictional inputs. Demo roles, saved venues, edits and reports live in this tab. They
              reset when the tab closes or the guide changes weekends. The waitlist counts test
              submissions and discards the address. This preview does not connect to Google or a live
              user database.
            </p>
          </>
        ) : (
          <>
            <h2>Privacy</h2>
            <p>
              We use a Google account ID, email, editable name and a secure sign-in cookie to manage your
              account. Your name, email, drinks count and pre-drink answer stay out of public reports.
              Approved amounts, scores, comments and dates are public. Keep personal details out of
              submissions.
            </p>
            <p>
              We store saved venues, corrections, flags and short-lived abuse counters. A waitlist
              address is only for pilot updates. Delete reports or your account in Account. Account
              deletion also removes a matching waitlist entry. Guest waitlist entries are due for removal
              at the end of the pilot.
            </p>
          </>
        )}
        <h2>Affiliate disclosure</h2>
        <p>
          There are no affiliate arrangements in this pilot. We’ll label any future paid links here and
          beside the link.
        </p>
        <p className="small">
          <a
            className="inline-link"
            href={import.meta.env.BASE_URL + 'licenses.txt'}
            target="_blank"
            rel="noreferrer"
          >
            App licences
          </a>
          {' · '}
          <a
            className="inline-link"
            href={import.meta.env.BASE_URL + 'font-licenses.txt'}
            target="_blank"
            rel="noreferrer"
          >
            Font licences
          </a>
        </p>
      </section>
    </div>
  )
}
