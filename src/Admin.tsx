import { host } from './guideHost'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import {
  ArrowDownToLine,
  ArrowRight,
  Check,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Flag,
  Plus,
  RefreshCw,
  Search,
  Sparkle,
  X,
} from 'lucide-react'
import { areas, doors } from '../shared/config.ts'
import { columns, importHeader, missing, parseSheet, withField, type Field } from '../shared/bulk.ts'
import { addDays, isNight, vancouver } from '../shared/time.ts'
import { blankNight, nightInput } from '../shared/validate.ts'
import type { Night, Queues, Venue } from '../shared/types.ts'
import { useApp } from './context'
import { errorText, read } from './api'
import { Action, Back, currency, dateLabel, Empty, Featured, Loading, Notice, Sample, Sheet } from './ui'
import { Poster } from './Art'
import './admin.css'

function Moderation({ queue, reload }: { queue: Queues; reload: () => Promise<void> }) {
  const { guide, notify, mutate, refreshGuide, refreshMe } = useApp()
  const [kind, setKind] = useState<'reports' | 'claims'>('reports')
  const [working, setWorking] = useState('')
  const [error, setError] = useState('')
  async function decide(id: string, seenAt: number, status: string) {
    setWorking(id)
    setError('')
    try {
      await mutate('admin/' + kind + '/' + id, 'PUT', { status, seenAt })
      await Promise.all([reload(), refreshGuide(), refreshMe()])
      notify('Decision saved')
    } catch (err) {
      setError(errorText(err))
    } finally {
      setWorking('')
    }
  }
  return (
    <section className="moderation">
      <div className="spread">
        <div className="switch">
          {(['reports', 'claims'] as const).map((k) => (
            <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>
              {k === 'reports' ? 'Reports' : 'Claims'} <b>{queue[k].length}</b>
            </button>
          ))}
        </div>
        <button
          className="icon"
          onClick={() => {
            void reload()
          }}
          aria-label="Refresh queue"
        >
          <RefreshCw size={17} />
        </button>
      </div>
      {error && <Notice>{error}</Notice>}
      {queue[kind].length === 0 ? (
        <Empty title="Queue clear">No {kind} waiting for review.</Empty>
      ) : (
        <div className="review-grid">
          {queue[kind].map((item) => {
            const venue = guide.venues.find((v) => v.id === item.venueId)
            const report = 'night' in item
            const flagged = report && item.flags > 0
            return (
              <article key={item.id} className="panel review">
                <div className="review-header">
                  <Poster id={item.venueId} />
                  <div>
                    <h2>{venue?.name}</h2>
                    <span className="small muted">
                      {report ? dateLabel(item.night) : 'Venue request'} {item.sample && <Sample />}
                    </span>
                  </div>
                  {flagged ? (
                    <span className="status rejected">
                      <Flag size={12} />
                      {item.flags}
                    </span>
                  ) : (
                    <span className="status pending">Pending</span>
                  )}
                </div>
                {report ? (
                  <>
                    <div className="review-stats">
                      <span>
                        Cover <b>{currency(item.coverPaid)}</b>
                      </span>
                      <span>
                        Busy <b>{item.busy}/5</b>
                      </span>
                      <span>
                        Worth it <b>{item.worth}/5</b>
                      </span>
                    </div>
                    <p className="review-quote">{item.comment || 'No public comment.'}</p>
                  </>
                ) : (
                  <p className="review-quote">{item.message}</p>
                )}
                <div className="form-pair">
                  <button
                    className="btn secondary"
                    disabled={!!working}
                    onClick={() => decide(item.id, item.submittedAt, report ? 'rejected' : 'dismissed')}
                  >
                    <X size={17} />
                    {report ? 'Reject' : 'Dismiss'}
                  </button>
                  <button
                    className="btn primary"
                    disabled={!!working}
                    onClick={() => decide(item.id, item.submittedAt, report ? 'approved' : 'resolved')}
                  >
                    <Check size={17} />
                    {flagged ? 'Keep' : report ? 'Approve' : 'Resolve'}
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
      <p className="small muted">
        {kind === 'claims'
          ? 'Resolving a claim never edits the listing. Check the public evidence and make any changes in Venues.'
          : 'Check comments for personal details, spam or abuse. Flagged comments remain public until rejected.'}{' '}
        Up to 100 at a time.
      </p>
    </section>
  )
}

function Query({ value, change }: { value: string; change: (s: string) => void }) {
  return (
    <label className="search">
      <Search size={18} />
      <input
        type="search"
        aria-label="Find a venue"
        placeholder="Find a venue"
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  )
}
function find(venues: Venue[], q: string) {
  return venues.filter((v) =>
    (v.name + ' ' + v.area + ' ' + v.id).toLowerCase().includes(q.trim().toLowerCase()),
  )
}
type TextKey =
  | 'id'
  | 'name'
  | 'address'
  | 'skytrain'
  | 'ageLimit'
  | 'hours'
  | 'dressCode'
  | 'menuNote'
  | 'menuUrl'
  | 'ticketUrl'
  | 'website'
  | 'instagram'
  | 'lastVerified'
function EditVenue({ venue, close, create }: { venue: Venue; close: () => void; create: boolean }) {
  const { notify, mutate, refreshGuide, now } = useApp()
  const [value, setValue] = useState(venue)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const today = vancouver(now).date
  function field(key: TextKey, label: string, type = 'text', required = false) {
    return (
      <label>
        {label}
        <input
          type={type}
          required={required}
          placeholder={required ? 'Required' : 'TBC'}
          max={key === 'lastVerified' ? today : undefined}
          value={value[key] ?? ''}
          onChange={(e) => setValue({ ...value, [key]: e.target.value || null })}
        />
      </label>
    )
  }
  function price(key: 'beerMin' | 'beerMax' | 'cocktailMin' | 'cocktailMax', label: string) {
    return (
      <label>
        {label}
        <input
          type="number"
          min="0"
          max="2000"
          step=".01"
          inputMode="decimal"
          placeholder="TBC"
          value={value[key] ?? ''}
          onChange={(e) =>
            setValue({ ...value, [key]: e.target.value === '' ? null : e.target.valueAsNumber })
          }
        />
      </label>
    )
  }
  const split = (s: FormDataEntryValue | null, sep: string) =>
    String(s ?? '')
      .split(sep)
      .map((t) => t.trim())
      .filter((t) => t && t.toUpperCase() !== 'TBC')
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const row = {
      ...value,
      vibes: split(data.get('vibes'), ','),
      genres: split(data.get('genres'), ','),
      sources: split(data.get('sources'), '\n'),
    }
    setBusy(true)
    setError('')
    try {
      await mutate('admin/venues/' + row.id, create ? 'POST' : 'PUT', row)
      await refreshGuide()
      notify('Venue saved')
      close()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Sheet title={create ? 'Add venue' : 'Edit venue'} close={close} wide>
      <form className="edit-venue" onSubmit={submit}>
        <div className="sheet-body controls">
          {create && field('id', 'Venue ID · lowercase with hyphens', 'text', true)}
          <div className="form-pair">
            {field('name', 'Venue name', 'text', true)}
            <label>
              Area
              <select
                value={value.area}
                onChange={(e) => setValue({ ...value, area: e.target.value as Venue['area'] })}
              >
                {areas.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
          </div>
          {field('address', 'Address', 'text', true)}
          <div className="form-pair">
            {field('skytrain', 'Nearest SkyTrain')}
            {field('ageLimit', 'Venue age policy')}
          </div>
          {field('hours', 'Typical weekend hours')}
          <div className="form-pair">
            <label>
              Door
              <select
                value={value.door ?? ''}
                onChange={(e) => setValue({ ...value, door: (e.target.value || null) as Venue['door'] })}
              >
                <option value="">TBC</option>
                {doors.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
            {field('dressCode', 'Dress code')}
          </div>
          <label>
            Vibes · comma separated
            <input name="vibes" defaultValue={value.vibes.join(', ')} />
          </label>
          <label>
            Genres · comma separated
            <input name="genres" defaultValue={value.genres.join(', ')} />
          </label>
          <div className="form-pair">
            {price('beerMin', 'Beer low · CAD')}
            {price('beerMax', 'Beer high · CAD')}
            {price('cocktailMin', 'Cocktail low · CAD')}
            {price('cocktailMax', 'Cocktail high · CAD')}
          </div>
          {field('menuUrl', 'Menu URL for prices', 'url')}
          {field('menuNote', 'Menu sizes or scope')}
          {field('ticketUrl', 'Tickets / guestlist URL', 'url')}
          {field('website', 'Website', 'url')}
          {field('instagram', 'Instagram URL', 'url')}
          <label>
            Source URLs · one per line
            <textarea required name="sources" rows={4} defaultValue={value.sources.join('\n')} />
          </label>
          {field('lastVerified', 'Date checked', 'date', true)}
          <label className="check">
            <input
              type="checkbox"
              checked={value.featured}
              onChange={(e) => setValue({ ...value, featured: e.target.checked })}
            />
            Featured
          </label>
        </div>
        {error && <Notice>{error}</Notice>}
        <div className="sheet-actions">
          <button type="button" className="text-button" onClick={close}>
            Cancel
          </button>
          <Action busy={busy}>Save venue</Action>
        </div>
      </form>
    </Sheet>
  )
}

function Venues() {
  const { guide, mutate, notify, refreshGuide, now } = useApp()
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<Venue>()
  const [busy, setBusy] = useState(false)
  async function toggle(v: Venue) {
    setBusy(true)
    try {
      await mutate('admin/venues/' + v.id + '/featured', 'PUT', { featured: !v.featured })
      await refreshGuide()
      notify(v.featured ? 'Featured removed' : 'Labelled Featured')
    } catch (err) {
      notify(errorText(err))
    } finally {
      setBusy(false)
    }
  }
  function add() {
    setEdit({
      id: '',
      name: '',
      area: 'Granville',
      address: '',
      skytrain: null,
      ageLimit: null,
      hours: null,
      dressCode: null,
      door: null,
      beerMin: null,
      beerMax: null,
      cocktailMin: null,
      cocktailMax: null,
      menuNote: null,
      menuUrl: null,
      vibes: [],
      genres: [],
      ticketUrl: null,
      website: null,
      instagram: null,
      sources: [],
      lastVerified: vancouver(now).date,
      featured: false,
    })
  }
  const items = find(guide.venues, q)
  return (
    <>
      <div className="spread tools">
        <Query value={q} change={setQ} />
        <button className="btn secondary" onClick={add}>
          <Plus size={16} />
          Add venue
        </button>
      </div>
      {items.length ? (
        items.map((v) => (
          <div key={v.id} className="venue-row">
            <button className="row-title" onClick={() => setEdit(v)}>
              <Poster id={v.id} />
              <span>
                <strong>{v.name}</strong>
                <small>
                  {v.area} · {v.lastVerified}
                </small>
              </span>
            </button>
            {v.featured && <Featured />}
            <button
              className={'icon' + (v.featured ? ' active' : '')}
              aria-label={(v.featured ? 'Unfeature ' : 'Feature ') + v.name}
              aria-pressed={v.featured}
              disabled={busy}
              onClick={() => toggle(v)}
            >
              <Sparkle size={18} fill={v.featured ? 'currentColor' : 'none'} />
            </button>
            <button className="icon" onClick={() => setEdit(v)} aria-label={'Edit ' + v.name}>
              <ChevronRight size={18} />
            </button>
          </div>
        ))
      ) : (
        <p>No venues match.</p>
      )}
      {edit && <EditVenue venue={edit} create={!edit.id} close={() => setEdit(undefined)} />}
    </>
  )
}

function DateBar({ date, choose }: { date: string; choose: (d: string) => void }) {
  const { guide, notify } = useApp()
  const [typed, setTyped] = useState<string | null>(null)
  return (
    <div className="date-bar">
      {[guide.friday, addDays(guide.friday, 1)].map((d) => (
        <button key={d} aria-pressed={date === d} onClick={() => choose(d)}>
          {dateLabel(d)}
        </button>
      ))}
      <input
        type="date"
        aria-label="Choose another Friday or Saturday"
        value={typed ?? date}
        onChange={(e) => {
          const d = e.target.value
          if (isNight(d)) {
            setTyped(null)
            choose(d)
          } else setTyped(d)
        }}
        onBlur={() => {
          if (typed !== null) notify('Use a Friday or Saturday. Kept ' + dateLabel(date) + '.')
          setTyped(null)
        }}
      />
    </div>
  )
}

function Cell({
  row,
  field,
  label,
  venue,
  update,
}: {
  row: Night
  field: Field
  label: string
  venue: Venue
  update: (value: string) => void
}) {
  const numeric = field === 'cover' || field === 'verdict'
  const type = numeric
    ? 'number'
    : field === 'checkedOn'
      ? 'date'
      : field === 'sourceUrl'
        ? 'url'
        : 'text'
  return (
    <label className={'cell field-' + field}>
      <span>{label}</span>
      <input
        aria-label={venue.name + ' ' + label}
        placeholder={field === 'opens' || field === 'closes' ? 'HH:mm' : 'TBC'}
        type={type}
        min={field === 'cover' ? 0 : field === 'verdict' ? 1 : undefined}
        max={field === 'cover' ? 2000 : field === 'verdict' ? 5 : undefined}
        step={field === 'cover' ? '.01' : undefined}
        inputMode={field === 'cover' ? 'decimal' : field === 'verdict' ? 'numeric' : undefined}
        disabled={row.sample}
        value={row[field] ?? ''}
        onChange={(e) => update(e.target.value)}
      />
    </label>
  )
}

function missingProfile(v: Venue) {
  return [
    !v.hours && 'Hours',
    !v.genres.length && 'Usual genres',
    !v.vibes.length && 'Vibes',
    !v.door && 'Door',
    !v.dressCode && 'Dress code',
    !v.ageLimit && 'Age policy',
    !v.skytrain && 'Station',
    v.beerMin == null && 'Beer',
    v.cocktailMin == null && 'Cocktails',
  ].filter(Boolean)
}

function Tonight({ checklist, finishCheck }: { checklist: boolean; finishCheck: () => void }) {
  const { guide, mutate, now, notify, refreshGuide, date: defaultDate } = useApp()
  const [date, setDate] = useState(defaultDate)
  const [q, setQ] = useState('')
  const [saved, setSaved] = useState<Record<string, Night>>({})
  const [drafts, setDrafts] = useState<Record<string, Night>>({})
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sheet, setSheet] = useState(false)
  const [paste, setPaste] = useState('')
  const [importError, setImportError] = useState('')
  const [selected, setSelected] = useState('')
  const [onlyGaps, setOnlyGaps] = useState(false)
  const [profileGaps, setProfileGaps] = useState(false)
  const [editProfile, setEditProfile] = useState<Venue>()
  const [loadFailed, setLoadFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  const today = vancouver(now).date
  const dirty = Object.keys(drafts).length
  useEffect(() => {
    if (!dirty) return
    const onLeave = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    function leaveGuide(e: MouseEvent) {
      const link = e.target instanceof Element ? e.target.closest('a') : null
      if (
        !link ||
        link.target ||
        link.hasAttribute('download') ||
        link.pathname === import.meta.env.BASE_URL + 'admin' ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.button !== 0
      )
        return
      e.preventDefault()
      notify('Save or discard your edits in Tonight before leaving.')
    }
    window.addEventListener('beforeunload', onLeave)
    document.addEventListener('click', leaveGuide, true)
    return () => {
      window.removeEventListener('beforeunload', onLeave)
      document.removeEventListener('click', leaveGuide, true)
    }
  }, [dirty, notify])
  useEffect(() => {
    let live = true
    setLoading(true)
    setLoadFailed(false)
    setSaved({})
    setError('')
    read<Night[]>('admin/nights?date=' + date)
      .then((rows) => {
        if (live) setSaved(Object.fromEntries(rows.map((n) => [n.venueId, n])))
      })
      .catch((e) => {
        if (live) {
          setLoadFailed(true)
          setError(errorText(e))
        }
      })
      .finally(() => {
        if (live) setLoading(false)
      })
    return () => {
      live = false
    }
  }, [date, retry])
  function choose(d: string) {
    if (!isNight(d)) {
      notify('Choose a Friday or Saturday.')
      return
    }
    if (dirty) {
      notify('Save or discard your edits first.')
      return
    }
    setSelected('')
    setDate(d)
  }
  function row(id: string) {
    return drafts[id] ?? saved[id] ?? blankNight(id, date)
  }
  const change = (n: Night) => setDrafts((prev) => ({ ...prev, [n.venueId]: n }))
  const profiles = checklist && profileGaps
  const fieldsMissing = (v: Venue) => (profiles ? missingProfile(v) : missing(row(v.id)))
  const gaps = guide.venues.filter((v) => fieldsMissing(v).length > 0)
  const items = find(checklist || onlyGaps ? gaps : guide.venues, q)
  async function save() {
    setBusy(true)
    setError('')
    try {
      const entries = Object.values(drafts)
      for (const n of entries) {
        try {
          nightInput(n, today, now)
        } catch (e) {
          const label = guide.venues.find((v) => v.id === n.venueId)?.name ?? n.venueId
          editOne(n.venueId)
          throw new Error(label + ' · ' + errorText(e))
        }
      }
      await mutate('admin/nights', 'PUT', { entries })
      setDrafts({})
      setRetry(retry + 1)
      notify('Saved ' + entries.length + ' venue' + (entries.length === 1 ? '' : 's'))
      await refreshGuide()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  async function copy() {
    setBusy(true)
    setError('')
    try {
      const r = await mutate<{ copied: number }>('admin/copy', 'POST', { date })
      setRetry(retry + 1)
      notify(
        r.copied
          ? `${r.copied} rows copied with all details TBC`
          : 'No new rows to copy. Saved nights are untouched.',
      )
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  function importRows() {
    try {
      const rows = parseSheet(paste, guide.venues, date, today)
      setDrafts({ ...drafts, ...rows })
      setSheet(false)
      setPaste('')
      setQ('')
      setOnlyGaps(false)
      notify('Drafts loaded. Review before saving.')
    } catch (e) {
      setImportError(errorText(e))
    }
  }
  function editOne(id: string) {
    setSelected(id)
    setQ(id)
    setOnlyGaps(false)
    finishCheck()
  }
  const template = [
    importHeader,
    ...guide.venues.map((v) => v.id + '\tTBC'.repeat(columns.length)),
  ].join('\n')
  return (
    <>
      {checklist && (
        <div className="switch">
          <button
            aria-pressed={!profileGaps}
            onClick={() => {
              setProfileGaps(false)
              setQ('')
            }}
          >
            Night details
          </button>
          <button
            aria-pressed={profileGaps}
            onClick={() => {
              setProfileGaps(true)
              setQ('')
            }}
          >
            Venue profiles
          </button>
        </div>
      )}
      {!profiles && (
        <fieldset disabled={busy}>
          <DateBar date={date} choose={choose} />
        </fieldset>
      )}
      <div className="tools spread">
        <Query value={q} change={setQ} />
        {!checklist && (
          <>
            <button
              className="btn secondary"
              disabled={busy || loading || loadFailed}
              onClick={() => {
                setImportError('')
                setSheet(true)
              }}
            >
              <ClipboardPaste size={16} />
              Paste rows
            </button>
            <button
              className="btn secondary"
              disabled={busy || loading || loadFailed || !!dirty}
              onClick={copy}
            >
              <Copy size={16} />
              Copy last week
            </button>
          </>
        )}
      </div>
      {!checklist ? (
        <div className="help-text">
          <p>
            Blank means TBC. Add a public source and check date for any facts. Copy only brings forward
            last week’s roster and skips saved rows.
          </p>
          <label className="check">
            <input type="checkbox" checked={onlyGaps} onChange={(e) => setOnlyGaps(e.target.checked)} />
            TBC only
          </label>
        </div>
      ) : (
        <p className="muted">
          {gaps.length} of {guide.venues.length} need a check. A partial listing is fine. Leave unsourced
          facts TBC.
        </p>
      )}
      {error && (
        <Notice>
          {error}{' '}
          <button onClick={() => setRetry(retry + 1)} className="text-button">
            Reload
          </button>
        </Notice>
      )}
      {loadFailed && !profiles ? null : loading ? (
        <Loading />
      ) : !items.length ? (
        <Empty title={q ? 'No matching venues' : 'No outstanding fields'} />
      ) : checklist ? (
        items.map((v) => (
          <button
            className="venue-row checklist"
            key={v.id}
            onClick={() => (profiles ? setEditProfile(v) : editOne(v.id))}
          >
            <span>
              <strong>{v.name}</strong> <small>{fieldsMissing(v).join(' · ')}</small>
            </span>
            <ArrowRight size={17} />
          </button>
        ))
      ) : (
        <fieldset className="table-scroll" disabled={busy} aria-label="Night entries">
          <div className="edit-table">
            <div className="edit-line edit-head">
              <span>Venue</span>
              {columns.map(([k, label]) => (
                <span className={'field-' + k} key={k}>
                  {label}
                </span>
              ))}
            </div>
            {items.map((v) => {
              const n = row(v.id)
              const expanded = selected === v.id
              return (
                <div
                  className={
                    'edit-line' + (expanded ? ' expanded' : '') + (drafts[v.id] ? ' dirty' : '')
                  }
                  key={v.id}
                >
                  <div className="edit-title">
                    <span className="row-label">
                      {v.name} {n.sample && <Sample />}
                    </span>
                    <button
                      className="row-expand"
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => setSelected(expanded ? '' : v.id)}
                    >
                      {v.name}
                      {n.sample && <Sample />}
                      <ChevronRight size={16} />
                    </button>
                    {n.sample && (
                      <button className="text-button" onClick={() => change(blankNight(v.id, date))}>
                        Reset sample
                      </button>
                    )}
                  </div>
                  {columns.map(([key, label]) => (
                    <Cell
                      key={key}
                      row={n}
                      venue={v}
                      field={key}
                      label={label}
                      update={(value) => change(withField(n, key, value, today))}
                    />
                  ))}
                </div>
              )
            })}
          </div>
        </fieldset>
      )}
      {editProfile && (
        <EditVenue venue={editProfile} create={false} close={() => setEditProfile(undefined)} />
      )}
      {!!dirty && (
        <div className="save-bar">
          <span>{dirty} changed</span>
          <button
            className="text-button"
            disabled={busy}
            onClick={() => {
              setDrafts({})
              setError('')
            }}
          >
            Discard
          </button>
          <button
            className="btn primary"
            disabled={busy || loading || loadFailed || dirty > 40}
            onClick={save}
          >
            Save all
          </button>
        </div>
      )}
      {sheet && (
        <Sheet title="Paste from a spreadsheet" close={() => setSheet(false)} wide>
          <div className="sheet-body controls">
            <p>
              Paste up to 40 tab-separated rows for {dateLabel(date)}. Each pasted row replaces all
              fields for that venue on save. Use TBC for unknowns and HH:mm for local times. Paste only
              rows you intend to replace. Empty cells clear existing details.
            </p>
            <code>{importHeader.split('\t').join(' · ')}</code>
            <button
              className="text-button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(template)
                  setImportError('Template copied.')
                } catch {
                  setPaste(template)
                  setImportError('Select the template below to copy.')
                }
              }}
            >
              Copy venue template
            </button>
            <label>
              Rows
              <textarea
                rows={6}
                value={paste}
                onChange={(e) => {
                  setPaste(e.target.value)
                  setImportError('')
                }}
              />
            </label>
            {importError && <Notice>{importError}</Notice>}
          </div>
          <div className="sheet-actions">
            <button className="text-button" onClick={() => setSheet(false)}>
              Cancel
            </button>
            <button className="btn primary" onClick={importRows}>
              Load drafts
            </button>
          </div>
        </Sheet>
      )}
    </>
  )
}
function Exports({ queue }: { queue?: Queues }) {
  const { date: active } = useApp()
  const [date, setDate] = useState(active)
  return (
    <section className="panel exports">
      <h2>Export the guide</h2>
      <DateBar
        date={date}
        choose={(d) => {
          if (isNight(d)) setDate(d)
        }}
      />
      <p className="muted">
        The CSV includes the selected night. JSON includes the whole weekend. Both include venues and
        approved summaries. No emails, names of members or private comments.
      </p>
      <div className="form-pair">
        {['csv', 'json'].map((fmt) => (
          <a key={fmt} className="btn secondary" {...host.download(fmt, date)} download>
            <ArrowDownToLine size={17} />
            {fmt.toUpperCase()}
          </a>
        ))}
      </div>
      {queue && (
        <>
          <h2>Pilot counts</h2>
          <p>
            Waitlist {queue.totals.waitlist} · Accounts {queue.totals.users} · Reports{' '}
            {queue.totals.reports} · Approved {queue.totals.approved}
          </p>
          <span className="muted small">
            {host.review ? (
              'Demo totals exclude simulated accounts and sample reports. Waitlist addresses are discarded.'
            ) : (
              <>
                {queue.totals.interest} distinct emails across waitlist and accounts. Accounts exclude
                demo identities. Report counts exclude sample rows.
              </>
            )}
          </span>
        </>
      )}
    </section>
  )
}
const tabs = ['Queue', 'Tonight', 'Venues', 'TBC', 'Export'] as const
export default function Admin() {
  const { account } = useApp()
  const [tab, setTab] = useState<(typeof tabs)[number]>('Queue')
  const [queue, setQueue] = useState<Queues>()
  const [error, setError] = useState('')
  const [editorOpened, setEditorOpened] = useState(false)
  async function reload() {
    setError('')
    try {
      setQueue(await read<Queues>('admin/queue'))
    } catch (e) {
      setError(errorText(e))
    }
  }
  const allowed = account.user?.role === 'admin'
  useEffect(() => {
    if (allowed) void reload()
  }, [allowed])
  if (!allowed)
    return (
      <div className="narrow">
        <Back />
        <Empty
          title="Admin access required"
          action={
            <Link className="btn primary" to={account.user ? '/account' : '/signin'}>
              {account.user ? 'My account' : 'Sign in'}
            </Link>
          }
        >
          Only curators can edit listings and review reports.
        </Empty>
      </div>
    )
  return (
    <div className="admin">
      <div className="admin-heading">
        <span className="eyebrow">Admin</span>
        <h1>
          Curator desk<span>.</span>
        </h1>
      </div>
      <nav className="tabs" aria-label="Admin sections">
        {tabs.map((x) => (
          <button
            key={x}
            aria-pressed={x === tab}
            onClick={() => {
              setTab(x)
              if (x === 'Tonight' || x === 'TBC') setEditorOpened(true)
              if (x === 'Export' || x === 'Queue') void reload()
            }}
          >
            {x}
          </button>
        ))}
      </nav>
      {error && (
        <Notice>
          {error}{' '}
          <button className="text-button" onClick={reload}>
            Retry
          </button>
        </Notice>
      )}
      {tab === 'Queue' && (queue ? <Moderation queue={queue} reload={reload} /> : !error && <Loading />)}
      {editorOpened && (
        <div hidden={tab !== 'Tonight' && tab !== 'TBC'}>
          <Tonight checklist={tab === 'TBC'} finishCheck={() => setTab('Tonight')} />
        </div>
      )}
      {tab === 'Venues' && <Venues />}
      {tab === 'Export' && <Exports queue={queue} />}
    </div>
  )
}
