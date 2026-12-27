import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  Check,
  Clock3,
  FlaskConical,
  LoaderCircle,
  MapPin,
  Music2,
  Sparkle,
  UsersRound,
  X,
} from 'lucide-react'
import { shortDate, clockTime, stamp } from '../shared/time.ts'
import type { Card, Night, Venue } from '../shared/types.ts'
import { useApp } from './context'
import { errorText } from './api'
import { Poster } from './Art'

export function currency(n: number | null | undefined) {
  return n == null ? 'TBC' : '$' + (Number.isInteger(n) ? n : n.toFixed(2))
}
export function range(a: number | null, b: number | null) {
  if (a == null || b == null) return 'TBC'
  return a === b ? currency(a) : currency(a) + '–' + currency(b)
}
export function nightHours(n: Night | null) {
  if (!n?.opens && !n?.closes) return 'TBC'
  return (n.opens ? clockTime(n.opens) : 'TBC') + ' – ' + (n.closes ? clockTime(n.closes) : 'TBC')
}
export const dateLabel = (date: string) =>
  shortDate(date, { weekday: 'short', month: 'short', day: 'numeric' })
export function venueLink(id: string, date: string) {
  return '/venue/' + id + '?date=' + date
}
export function signInPath(from: string) {
  return '/signin?next=' + encodeURIComponent(from)
}
export function nextPath(next: string | null) {
  return next &&
    /^\/(?:venue\/[a-z0-9-]+(?:\/(?:claim|report))?|saved|account|admin|about)?(?:\?date=\d{4}-\d\d-\d\d)?$/.test(
      next,
    )
    ? next
    : '/account'
}
export function Back({ to = '/', children = 'Weekend lineup' }: { to?: string; children?: ReactNode }) {
  const navigate = useNavigate()
  const { state } = useLocation()
  return (
    <Link
      to={to}
      className="back"
      onClick={(e) => {
        if (state?.from === to) {
          e.preventDefault()
          navigate(-1)
        }
      }}
    >
      <ArrowLeft size={18} />
      {children}
    </Link>
  )
}
export function Loading({ children = 'Loading the guide…' }: { children?: ReactNode }) {
  return (
    <div className="loading" role="status">
      <LoaderCircle size={21} className="spin" />
      {children}
    </div>
  )
}
export function Notice({ children }: { children: ReactNode }) {
  return (
    <p className="notice" role="alert">
      {children}
    </p>
  )
}
export function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="external" href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <ArrowUpRight size={16} />
    </a>
  )
}
export function Sheet({
  title,
  close,
  children,
  wide = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = before
    }
  }, [])
  return (
    <dialog
      className={wide ? 'wide' : ''}
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current!.getBoundingClientRect()
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
            close()
        }
      }}
    >
      <div className="sheet-head">
        <h2>{title}</h2>
        <button type="button" className="icon" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}
export function Empty({
  title,
  children,
  action,
}: {
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="empty panel">
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}
export function Demo() {
  return (
    <span className="demo">
      <FlaskConical size={13} />
      Demo data
    </span>
  )
}
export function Sample() {
  return <span className="sample">Sample</span>
}
export function Featured() {
  return (
    <span className="featured">
      <Sparkle size={11} fill="currentColor" />
      Featured
    </span>
  )
}
export function Byline({ venue, sample }: { venue: Venue; sample?: boolean }) {
  return (
    <div className="byline">
      <span>
        <MapPin size={13} />
        {venue.area}
      </span>
      {sample && <Sample />}
      {venue.featured && <Featured />}
    </div>
  )
}

export function FavButton({ venue }: { venue: Venue }) {
  const { account, mutate, refreshMe, notify, offline } = useApp()
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const saved = account.favourites.includes(venue.id)
  async function toggle() {
    if (!account.user) {
      navigate(signInPath(pathname + search), { state: { save: venue.id } })
      return
    }
    setBusy(true)
    try {
      await mutate('favourites/' + venue.id, saved ? 'DELETE' : 'PUT')
      await refreshMe()
      notify(saved ? 'Removed from saved' : venue.name + ' saved')
    } catch (e) {
      notify(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <button
      className={'icon save' + (saved ? ' active' : '')}
      onClick={toggle}
      aria-label={(saved ? 'Unsave ' : 'Save ') + venue.name}
      aria-pressed={saved}
      disabled={busy || offline}
    >
      <Bookmark size={22} fill={saved ? 'currentColor' : 'none'} />
    </button>
  )
}
export function Tags({ values }: { values: string[] }) {
  return (
    <div className="tags">
      {values.length ? values.map((tag) => <span key={tag}>{tag}</span>) : <span>Vibe TBC</span>}
    </div>
  )
}
export function Music({ card }: { card: Card }) {
  const { venue: v, night: n } = card
  return (
    <span className="music">
      <Music2 size={15} /> {n?.genre ?? 'Genre TBC'}
      {!n?.genre && v.genres.length > 0 && <span>Usually {v.genres.slice(0, 2).join(' / ')}</span>}
    </span>
  )
}

export function Verdict({ card, detail = false }: { card: Card; detail?: boolean }) {
  const { venue: v, night: n, stale } = card
  const drink = v.beerMin != null ? range(v.beerMin, v.beerMax) : range(v.cocktailMin, v.cocktailMax)
  return (
    <>
      <div className="metrics">
        <div className={n?.verdict ? 'rated' : ''}>
          <span>Verdict</span>
          <strong>
            {n?.verdict ? (
              <>
                {n.verdict}
                <small>/5</small>
              </>
            ) : (
              'TBC'
            )}
          </strong>
        </div>
        <div>
          <span>Cover</span>
          <strong>{n?.cover === 0 ? 'Free' : currency(n?.cover)}</strong>
        </div>
        <div className={drink.length > 8 ? 'smaller' : ''}>
          <span>{v.beerMin != null ? 'Beer' : v.cocktailMin != null ? 'Cocktails' : 'Drinks'}</span>
          <strong>{drink}</strong>
        </div>
      </div>
      {stale ? (
        <p className="expired">Night ended · Details expired</p>
      ) : n?.reason ? (
        <p className="reason">{n.reason}</p>
      ) : (
        <p className="no-pick">
          {detail
            ? 'No curator verdict for this night yet.'
            : v.hours
              ? 'Typical hours · ' + v.hours
              : v.door
                ? 'Usual door · ' + v.door
                : 'Verdict pending for this night.'}
        </p>
      )}
    </>
  )
}
export function Stamp({ card }: { card: Card }) {
  const { night, venue } = card
  return (
    <span
      title={
        night?.updatedAt
          ? 'Tonight updated ' + stamp(night.updatedAt)
          : 'Venue verified ' + venue.lastVerified
      }
    >
      <Clock3 size={13} />
      {night?.updatedAt ? stamp(night.updatedAt) : 'Checked ' + shortDate(venue.lastVerified)}
    </span>
  )
}
export function VenueCard({ card }: { card: Card }) {
  const { venue: v, night: n, summary: s } = card
  const { date } = useApp()
  const { pathname, search } = useLocation()
  return (
    <article className="venue-card">
      <div className="card-top">
        <Poster id={v.id} />
        <div className="title-block">
          <Byline venue={v} sample={n?.sample} />
          <h2>
            <Link to={venueLink(v.id, date)} state={{ from: pathname + search }}>
              {v.name}
            </Link>
          </h2>
          <Music card={card} />
        </div>
        <FavButton venue={v} />
      </div>
      <Tags values={v.vibes} />
      <Verdict card={card} />
      <div className="card-foot">
        <span>
          <UsersRound size={15} />
          {s ? (
            <>
              {s.count} report{s.count === 1 ? '' : 's'} · {currency(s.medianCover)} median{' '}
              {s.sample && !n?.sample && <Sample />}
            </>
          ) : (
            'No reports yet'
          )}
        </span>
        <Stamp card={card} />
      </div>
    </article>
  )
}
export function Action({
  busy,
  children,
  disabled = false,
  secondary = false,
}: {
  busy: boolean
  children: ReactNode
  disabled?: boolean
  secondary?: boolean
}) {
  return (
    <button
      type="submit"
      className={'btn ' + (secondary ? 'secondary' : 'primary')}
      disabled={disabled || busy}
    >
      {busy ? (
        <>
          <LoaderCircle className="spin" size={18} />
          Saving…
        </>
      ) : (
        children
      )}
    </button>
  )
}
export function Tick({ active }: { active: boolean }) {
  return <span className={'tick' + (active ? ' checked' : '')}>{active && <Check size={14} />}</span>
}
