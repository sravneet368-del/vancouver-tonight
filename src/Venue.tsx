import { host } from './guideHost'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Flag,
  MapPin,
  MessageSquarePlus,
  Minus,
  Plus,
  TrainFront,
  UsersRound,
} from 'lucide-react'
import { claimLimit, commentLimit, site } from '../shared/config.ts'
import { addDays, canReport, isNight, stamp, vancouver } from '../shared/time.ts'
import type { Card, PublicReport, Report, Venue } from '../shared/types.ts'
import { read, errorText } from './api'
import { useApp } from './context'
import { Poster } from './Art'
import {
  Action,
  Back,
  Byline,
  currency,
  dateLabel,
  Empty,
  External,
  FavButton,
  Loading,
  Music,
  nightHours,
  Notice,
  range,
  Sample,
  Sheet,
  signInPath,
  Tags,
  venueLink,
  Verdict,
} from './ui'

function useVenue() {
  const { id } = useParams()
  return useApp().cards.find((c) => c.venue.id === id)
}
function Missing() {
  return (
    <Empty
      title="Venue unavailable"
      action={
        <Link className="btn primary" to="/">
          Browse venues
        </Link>
      }
    >
      This venue may have left the pilot.
    </Empty>
  )
}
export function SignInRequired({ action }: { action: string }) {
  const { pathname, search } = useLocation()
  return (
    <div className="narrow">
      <Back />
      <Empty
        title="Sign in to continue"
        action={
          <Link className="btn primary" to={signInPath(pathname + search)}>
            Sign in
          </Link>
        }
      >
        You need an account to {action}. Browsing stays open to everyone.
      </Empty>
    </div>
  )
}
function Rows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="info-rows">
      {rows.map(([key, value]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>{value || 'TBC'}</dd>
        </div>
      ))}
    </dl>
  )
}

function Comments({ venue: v }: { venue: Venue }) {
  const { account, mutate, date, notify, offline } = useApp()
  const [rows, setRows] = useState<PublicReport[] | undefined>(() => host.snapshot?.comments(v.id))
  const [failure, setFailure] = useState('')
  const [flag, setFlag] = useState('')
  const [sent, setSent] = useState<string[]>([])
  const [retry, setRetry] = useState(0)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let live = true
    setRows(undefined)
    setFailure('')
    if (!offline)
      read<PublicReport[]>('venues/' + v.id + '/reports')
        .then((r) => {
          if (live) setRows(r)
        })
        .catch((e) => {
          if (live) setFailure(errorText(e))
        })
    return () => {
      live = false
    }
  }, [v.id, retry, offline])
  async function submit() {
    setBusy(true)
    try {
      await mutate('reports/' + flag + '/flag', 'POST')
      setSent([...sent, flag])
      setFlag('')
      notify('Comment sent for review')
    } catch (e) {
      notify(errorText(e))
      setFlag('')
    } finally {
      setBusy(false)
    }
  }
  if (offline) return <p>Reconnect to read public comments.</p>
  if (failure)
    return (
      <p className="muted">
        {failure}{' '}
        <button className="text-button" onClick={() => setRetry(retry + 1)}>
          Retry
        </button>
      </p>
    )
  if (!rows) return <Loading>Loading reports…</Loading>
  if (!rows.length)
    return <p className="muted">No approved reports yet. Went out here? Share what you paid.</p>
  return (
    <div className="comments">
      {rows.map((r) => (
        <article className="comment" key={r.id}>
          <div className="spread">
            <span className="small">
              {dateLabel(r.night)} {r.sample && <Sample />}
            </span>
            {r.comment &&
              (account.user ? (
                <button className="flag" disabled={sent.includes(r.id)} onClick={() => setFlag(r.id)}>
                  <Flag size={13} />
                  {sent.includes(r.id) ? 'Sent' : 'Report comment'}
                </button>
              ) : (
                <Link className="flag" to={signInPath(venueLink(v.id, date))}>
                  <Flag size={13} />
                  Report comment
                </Link>
              ))}
          </div>
          {r.comment && <p>{r.comment}</p>}
          <span className="muted small">
            {currency(r.coverPaid)} paid · Busy {r.busy}/5 · Worth it {r.worth}/5
          </span>
        </article>
      ))}
      {flag && (
        <Sheet title="Report this comment?" close={() => setFlag('')}>
          <div className="sheet-body">
            <p>An admin will review it for spam, personal details or abuse.</p>
          </div>
          <div className="sheet-actions">
            <button className="text-button" onClick={() => setFlag('')}>
              Cancel
            </button>
            <button className="btn primary" disabled={busy} onClick={submit}>
              Send for review
            </button>
          </div>
        </Sheet>
      )}
    </div>
  )
}

function reportUrl(venueId: string, date: string) {
  return '/venue/' + venueId + '/report?date=' + date
}
function ReportLinks({ card }: { card: Card }) {
  const { account, date, now, offline, guide } = useApp()
  const id = card.venue.id
  const { date: today } = vancouver(now)
  const previous = addDays(today, -1)
  const real = canReport(date, now)
  const preview = guide.demo && date > today && [guide.friday, addDays(guide.friday, 1)].includes(date)
  const existing = account.reports.find((r) => r.venueId === id && r.night === date)
  const yesterday = previous !== date && canReport(previous, now)
  function url(d: string) {
    return account.user ? reportUrl(id, d) : signInPath(reportUrl(id, d))
  }
  if (offline) return <p className="muted">Reconnect to add a report.</p>
  return (
    <div className="report-links">
      {existing && <span className={'status ' + existing.status}>Your report · {existing.status}</span>}
      {real || preview ? (
        <Link to={url(date)} className="btn primary">
          <MessageSquarePlus size={18} />
          {existing ? 'Edit my report' : preview ? 'Try a demo report' : 'Add a report'}
        </Link>
      ) : (
        <span className="small muted">
          {today > date
            ? 'Reports have closed for this night.'
            : 'Reports open ' + dateLabel(date) + ' in Vancouver.'}
        </span>
      )}
      {yesterday && (
        <Link className="text-button" to={url(previous)}>
          Report {dateLabel(previous)} before noon <ArrowRight size={15} />
        </Link>
      )}
      {!account.user && (real || preview || yesterday) && (
        <span className="small muted">Sign-in required to report.</span>
      )}
    </div>
  )
}
export function VenuePage() {
  const card = useVenue()
  const { date, account, offline } = useApp()
  const { state } = useLocation()
  if (!card) return <Missing />
  const { venue: v, night: n, summary: s } = card
  const claimPath = '/venue/' + v.id + '/claim?date=' + date
  const menuLinks = v.menuUrl
    ? [
        v.menuUrl,
        ...v.sources.filter(
          (url) =>
            url !== v.menuUrl && /(?:beer|cocktail|drink)s?[-_/]menu/i.test(new URL(url).pathname),
        ),
      ]
    : []
  return (
    <div className="detail">
      <Back to={state?.from === '/saved' ? '/saved' : '/'}>
        {state?.from === '/saved' ? 'Saved venues' : 'Weekend lineup'}
      </Back>
      <div className="detail-hero">
        <Poster id={v.id} />
        <div className="title-block">
          <Byline venue={v} sample={n?.sample} />
          <h1>{v.name}</h1>
          <Music card={card} />
        </div>
        <FavButton venue={v} />
      </div>
      <Tags values={v.vibes} />
      <div className="detail-grid">
        <div className="stack">
          <section className="panel feature-panel">
            <div className="spread">
              <h2>{dateLabel(date)}</h2>
              <span className="small muted">Prices in CAD</span>
            </div>
            <Verdict card={card} detail />
            {card.stale && (
              <Link to="/" className="inline-link">
                View the current lineup
              </Link>
            )}
            <Rows
              rows={[
                ['DJ / act', n?.act],
                ['Genre tonight', n?.genre],
                ['Hours tonight', nightHours(n)],
                ['Guestlist', n?.guestlist],
                ['Queue', n?.queue],
              ]}
            />
            {n?.sourceUrl && n.checkedOn ? (
              <div className="source-line">
                <External href={n.sourceUrl}>Night source</External>
                <span>Checked {n.checkedOn}</span>
              </div>
            ) : (
              <p className="small muted">
                Unconfirmed details stay TBC. Check with the venue before paying.
              </p>
            )}
            {n?.updatedAt ? (
              <div className="muted small">Updated {stamp(n.updatedAt)} · Vancouver time</div>
            ) : null}
            {v.ticketUrl && <External href={v.ticketUrl}>Tickets or guestlist</External>}
            <ReportLinks card={card} />
          </section>
          <section className="panel">
            <h2>Inside & at the door</h2>
            <Rows
              rows={[
                ['Usual music', v.genres.join(', ')],
                ['Typical hours', v.hours],
                ['Door', v.door],
                ['Dress code', v.dressCode],
                ['Venue age', v.ageLimit],
                ['Beer', range(v.beerMin, v.beerMax)],
                ['Cocktails', range(v.cocktailMin, v.cocktailMax)],
              ]}
            />
            <p className="small muted">
              19+ guide. Check each event’s ID policy.{' '}
              {v.menuNote && v.menuNote + ' · Regular menu examples, before extras.'}
            </p>
            {menuLinks.length > 0 && (
              <div className="link-row">
                {menuLinks.map((url) => {
                  const beer = /beers?[-_/]menu/i.test(new URL(url).pathname)
                  return (
                    <External key={url} href={url}>
                      {menuLinks.length > 1 && beer ? 'Beer menu' : 'View drink menu'}
                    </External>
                  )
                })}
              </div>
            )}
          </section>
          <section className="panel">
            <h2>Getting home</h2>
            <p className="with-icon">
              <MapPin size={17} />
              {v.address}, Vancouver
            </p>
            <p className="with-icon">
              <TrainFront size={17} />
              Nearest SkyTrain · {v.skytrain || 'TBC'}
            </p>
            <p className="small muted">
              Station suggestions are approximate. Check the last train or a NightBus before heading out.
            </p>
            <div className="link-row">
              <External href={site.tripPlanner}>Trip planner</External>
              <External href={site.nightBus}>NightBus</External>
            </div>
          </section>
        </div>
        <div className="stack">
          <section className="panel">
            <div className="spread">
              <h2>Community reports</h2>
              {s?.sample && <Sample />}
            </div>
            {s && (
              <>
                <p className="with-icon muted small">
                  <UsersRound size={16} />
                  {s.count} approved · Last {dateLabel(s.lastDate)}
                </p>
                <div className="metrics compact">
                  <div>
                    <span>Median paid</span>
                    <strong>{currency(s.medianCover)}</strong>
                  </div>
                  <div>
                    <span>Busy</span>
                    <strong>
                      {s.busy}
                      <small>/5</small>
                    </strong>
                  </div>
                  <div>
                    <span>Worth it</span>
                    <strong>
                      {s.worth}
                      <small>/5</small>
                    </strong>
                  </div>
                </div>
                <p className="small muted">
                  {s.sample ? 'Includes simulated reports for the demo. ' : ''}Past payments don’t
                  confirm tonight’s cover.
                </p>
              </>
            )}
            <Comments venue={v} />
          </section>
          <section className="panel">
            <h2>Venue sources</h2>
            <p className="muted small">Profile checked {v.lastVerified}</p>
            <div className="link-row">
              {v.website && <External href={v.website}>Website</External>}
              {v.instagram && <External href={v.instagram}>Instagram</External>}
            </div>
            <details>
              <summary>
                All profile links ({v.sources.length})<ChevronDown size={17} />
              </summary>
              {v.sources.map((url, i) => (
                <div key={url}>
                  <External href={url}>
                    {i + 1}. {new URL(url).hostname.replace(/^www\./, '')}
                  </External>
                </div>
              ))}
              {v.skytrain && <External href={site.stationMap}>TransLink station map</External>}
            </details>
            {!offline && (
              <Link to={account.user ? claimPath : signInPath(claimPath)} className="btn secondary">
                Claim or correct this venue
              </Link>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

function FeedbackTitle({ venue, date, title }: { venue: Venue; date: string; title: string }) {
  return (
    <>
      <Back to={venueLink(venue.id, date)}>{venue.name}</Back>
      <h1 className="page-title">
        {title}
        <span>.</span>
      </h1>
      <div className="mini-profile">
        <Poster id={venue.id} />
        <div>
          <strong>{venue.name}</strong>
          <p className="muted small">
            {venue.area} · {dateLabel(date)}
          </p>
        </div>
      </div>
    </>
  )
}

function Scale({
  label,
  value,
  change,
  ends,
}: {
  label: string
  value: number | null
  change: (v: number) => void
  ends: string[]
}) {
  return (
    <fieldset className="score">
      <legend>{label}</legend>
      <div className="steps">
        {[1, 2, 3, 4, 5].map((x) => (
          <button
            type="button"
            key={x}
            onClick={() => change(x)}
            aria-pressed={value === x}
            aria-label={label + ' ' + x}
          >
            {x}
          </button>
        ))}
      </div>
      <div className="spread muted small">
        <span>{ends[0]}</span>
        <span>{ends[1]}</span>
      </div>
    </fieldset>
  )
}

function ReportForm({
  venue: v,
  date,
  existing,
  preview,
}: {
  venue: Venue
  date: string
  existing?: Report
  preview: boolean
}) {
  const { mutate, refreshMe, refreshGuide } = useApp()
  const [cover, setCover] = useState(existing?.coverPaid.toString() ?? '')
  const [drinks, setDrinks] = useState(existing?.drinks ?? 0)
  const [predrank, setPredrank] = useState<boolean | null>(existing?.predrank ?? null)
  const [busy, setBusy] = useState<number | null>(existing?.busy ?? null)
  const [worth, setWorth] = useState<number | null>(existing?.worth ?? null)
  const [comment, setComment] = useState(existing?.comment ?? '')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!cover.trim() || predrank == null || !busy || !worth) {
      setError('Add the cover, answer the pre-drinks question and choose both scores.')
      return
    }
    setWorking(true)
    setError('')
    try {
      await mutate(existing ? 'reports/' + existing.id : 'reports', existing ? 'PUT' : 'POST', {
        venueId: v.id,
        night: date,
        coverPaid: Number(cover),
        drinks,
        predrank,
        busy,
        worth,
        comment,
        demoPreview: preview,
      })
      setDone(true)
      window.scrollTo(0, 0)
      await Promise.allSettled([refreshMe(), refreshGuide()])
    } catch (err) {
      setError(errorText(err))
    } finally {
      setWorking(false)
    }
  }
  if (done)
    return (
      <div className="panel success">
        <CheckCircle2 size={36} />
        <h2>Pending review</h2>
        <p>Thanks for sharing. Only approved reports appear on the guide.</p>
        <Link className="btn primary" to="/account">
          My reports
        </Link>
        <Link className="text-button" to={venueLink(v.id, date)}>
          Back to {v.name}
        </Link>
      </div>
    )
  return (
    <form className="controls report-form" onSubmit={submit}>
      {preview && (
        <p className="small muted">Demo preview · Future-night submissions are marked SAMPLE.</p>
      )}
      <div className="form-pair">
        <label>
          Cover paid (CAD)
          <span className="price-input">
            <span>$</span>
            <input
              type="number"
              required
              min="0"
              max="2000"
              step=".01"
              inputMode="decimal"
              placeholder="0 if free"
              value={cover}
              onChange={(e) => setCover(e.target.value)}
            />
          </span>
        </label>
        <fieldset>
          <legend>Drinks bought inside</legend>
          <div className="stepper">
            <button
              type="button"
              aria-label="One fewer drink"
              disabled={!drinks}
              onClick={() => setDrinks(drinks - 1)}
            >
              <Minus size={17} />
            </button>
            <output>{drinks}</output>
            <button
              type="button"
              aria-label="One more drink"
              disabled={drinks >= 50}
              onClick={() => setDrinks(drinks + 1)}
            >
              <Plus size={17} />
            </button>
          </div>
        </fieldset>
      </div>
      <fieldset>
        <legend>Did you pre-drink?</legend>
        <div className="steps">
          {[true, false].map((x) => (
            <button
              type="button"
              key={String(x)}
              aria-pressed={predrank === x}
              onClick={() => setPredrank(x)}
            >
              {x ? 'Yes' : 'No'}
            </button>
          ))}
        </div>
      </fieldset>
      <Scale label="How busy was it?" value={busy} change={setBusy} ends={['Quiet', 'Packed']} />
      <Scale label="Worth it?" value={worth} change={setWorth} ends={['Skip it', 'Absolutely']} />
      <label>
        <span className="spread">
          <span>
            One-line comment <span className="muted">(optional)</span>
          </span>
          <span className="small muted">
            {comment.length}/{commentLimit}
          </span>
        </span>
        <input
          value={comment}
          placeholder="What should someone know?"
          maxLength={commentLimit}
          onChange={(e) => setComment(e.target.value)}
        />
      </label>
      {error && <Notice>{error}</Notice>}
      <Action busy={working}>
        {existing ? 'Save and resubmit' : 'Submit report'}
        <ArrowRight size={18} />
      </Action>
      <p className="small muted">
        Reviewed before posting. No names or personal details. You can edit until noon the next day,
        Vancouver time.
      </p>
    </form>
  )
}

export function ReportPage() {
  const card = useVenue()
  const { account, date, now, guide } = useApp()
  const { search } = useLocation()
  if (!card) return <Missing />
  if (!account.user) return <SignInRequired action="share a report" />
  const raw = new URLSearchParams(search).get('date')
  const night = raw && isNight(raw) ? raw : date
  const preview =
    guide.demo && night > vancouver(now).date && [guide.friday, addDays(guide.friday, 1)].includes(night)
  const existing = account.reports.find((r) => r.venueId === card.venue.id && r.night === night)
  return (
    <div className="narrow report-page">
      <FeedbackTitle venue={card.venue} date={night} title={existing ? 'Edit report' : 'Add a report'} />
      {canReport(night, now) || preview ? (
        <ReportForm
          key={night + card.venue.id}
          venue={card.venue}
          date={night}
          existing={existing}
          preview={preview}
        />
      ) : (
        <Empty
          title="Reporting is closed"
          action={
            <Link to="/account" className="btn primary">
              My reports
            </Link>
          }
        >
          Share a report on the date you went or before noon the following day.
        </Empty>
      )}
    </div>
  )
}

export function ClaimPage() {
  const card = useVenue()
  const { account, date, mutate, notify } = useApp()
  const navigate = useNavigate()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (!card) return <Missing />
  if (!account.user) return <SignInRequired action="request a correction" />
  const { venue } = card
  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await mutate('claims', 'POST', { venueId: venue.id, message })
      navigate(venueLink(venue.id, date), { replace: true })
      notify('Request sent to the curator')
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="narrow">
      <FeedbackTitle venue={venue} date={date} title="Claim or correct" />
      <form className="controls" onSubmit={submit}>
        <p>
          Tell us what needs to change or how you represent the venue. Include a public link. An admin
          checks every request. Claims don’t grant editing access.
        </p>
        <label>
          Message · {message.length}/{claimLimit}
          <textarea
            required
            minLength={5}
            maxLength={claimLimit}
            rows={5}
            value={message}
            onChange={(e) => setMessage(e.target.value.replace(/[\r\n]/g, ' '))}
            placeholder="Describe the correction and share a source"
          />
        </label>
        <p className="small muted">
          Please leave out private contact information and personal documents.
        </p>
        {error && <Notice>{error}</Notice>}
        <Action busy={busy}>Send for review</Action>
      </form>
    </div>
  )
}
