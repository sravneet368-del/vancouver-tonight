import { useState, type Dispatch, type SetStateAction } from 'react'
import { Link } from 'react-router'
import {
  ArrowDownWideNarrow,
  Bookmark,
  CalendarDays,
  Check,
  ChevronDown,
  Moon,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { afterHours, allTags, filtered, initial, type Filters } from '../shared/catalog.ts'
import { areas } from '../shared/config.ts'
import { addDays, weekend } from '../shared/time.ts'
import { useApp } from './context'
import { Skyline } from './Art'
import { currency, dateLabel, Empty, Sheet, signInPath, Tick, VenueCard } from './ui'

type Props = {
  filters: Filters
  setFilters: Dispatch<SetStateAction<Filters>>
  sort: string
  setSort: (s: string) => void
  saved?: boolean
}
const covers = [0, 10, 15, 20, 25, 30, 40, 50]

export function Dates() {
  const { guide, date, changeDate } = useApp()
  return (
    <div className="dates" role="group" aria-label="Night">
      {[guide.friday, addDays(guide.friday, 1)].map((d) => (
        <button key={d} onClick={() => changeDate(d)} aria-pressed={date === d}>
          {dateLabel(d)}
        </button>
      ))}
    </div>
  )
}

function FilterSheet({
  values,
  close,
  apply,
  genres,
  vibes,
  saved,
}: {
  values: Filters
  close: () => void
  apply: (f: Filters) => void
  genres: string[]
  vibes: string[]
  saved?: boolean
}) {
  const { account, cards } = useApp()
  const [draft, setDraft] = useState(values)
  const update = (value: Partial<Filters>) => setDraft({ ...draft, ...value })
  const result = filtered(
    cards,
    { ...draft, favourites: !!account.user && (saved || draft.favourites) },
    account.favourites,
  )
  return (
    <Sheet title="Filters" close={close}>
      <div className="sheet-body controls">
        <fieldset>
          <legend>Area</legend>
          <div className="options">
            {['', ...areas].map((area) => (
              <button key={area} aria-pressed={draft.area === area} onClick={() => update({ area })}>
                {area || 'All'}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="form-pair">
          <label>
            Genre tonight
            <select value={draft.genre} onChange={(e) => update({ genre: e.target.value })}>
              <option value="">All genres</option>
              {genres.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <label>
            Vibe
            <select value={draft.vibe} onChange={(e) => update({ vibe: e.target.value })}>
              <option value="">All vibes</option>
              {vibes.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        </div>
        <fieldset>
          <legend>
            Max cover <span className="muted">CAD</span>
          </legend>
          <div className="options">
            {[null, ...covers].map((n) => (
              <button
                key={n ?? 'any'}
                aria-pressed={draft.maxCover === n}
                onClick={() => update({ maxCover: n })}
              >
                {n == null ? 'Any' : n === 0 ? 'Free' : currency(n)}
              </button>
            ))}
          </div>
        </fieldset>
        <button
          className="option-row"
          aria-pressed={draft.openLate}
          onClick={() => update({ openLate: !draft.openLate })}
        >
          <Moon size={19} />
          Open past 2 am
          <Tick active={draft.openLate} />
        </button>
        {account.user && !saved && (
          <button
            className="option-row"
            aria-pressed={draft.favourites}
            onClick={() => update({ favourites: !draft.favourites })}
          >
            <Bookmark size={19} />
            Saved only
            <Tick active={draft.favourites} />
          </button>
        )}
        <p className="muted small">
          {result.unknown
            ? `${result.unknown} excluded with TBC ${result.fields.join(' or ')}.`
            : 'Cover, genre and closing time use confirmed details for this night.'}
        </p>
      </div>
      <div className="sheet-actions">
        <button className="text-button" onClick={() => setDraft({ ...initial, search: draft.search })}>
          Reset
        </button>
        <button className="btn primary" onClick={() => apply(draft)}>
          Show {result.items.length} venue{result.items.length === 1 ? '' : 's'}
        </button>
      </div>
    </Sheet>
  )
}

function Dropdown({
  value,
  label,
  options,
  change,
}: {
  value: string
  label: string
  options: readonly string[]
  change: (s: string) => void
}) {
  return (
    <label className={'dropdown' + (value ? ' on' : '')}>
      <span>{value || label}</span>
      <ChevronDown size={16} />
      <select aria-label={label} value={value} onChange={(e) => change(e.target.value)}>
        <option value="">All · {label}</option>
        {options.map((x) => (
          <option key={x} value={x}>
            {x}
          </option>
        ))}
      </select>
    </label>
  )
}
const sorts = [
  ['verdict', 'Best verdict'],
  ['cover', 'Lowest cover'],
  ['reports', 'Most reports'],
  ['name', 'Name A–Z'],
]
export default function Home({ filters, setFilters, sort, setSort, saved }: Props) {
  const { account, guide, date, changeDate, cards, now } = useApp()
  const extra = afterHours(guide, now)
  const [show, setShow] = useState(false)
  const genres = [
    ...new Set([
      ...allTags(guide.venues, 'genres'),
      ...guide.nights.flatMap((n) => (n.genre ? [n.genre] : [])),
    ]),
  ].sort()
  const vibes = allTags(guide.venues, 'vibes')
  const { items, fields, unknown } = filtered(
    cards,
    { ...filters, favourites: !!(account.user && (saved || filters.favourites)) },
    account.favourites,
  )
  const update = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }))
  const active = [
    filters.area,
    filters.genre,
    filters.vibe,
    filters.maxCover != null,
    filters.openLate,
    filters.favourites && !saved && account.user,
  ].filter(Boolean).length
  const coverLabel =
    filters.maxCover == null ? '' : filters.maxCover === 0 ? 'Free' : '≤ ' + currency(filters.maxCover)
  if (sort === 'cover') items.sort((a, b) => (a.night?.cover ?? Infinity) - (b.night?.cover ?? Infinity))
  if (sort === 'reports') items.sort((a, b) => (b.summary?.count ?? 0) - (a.summary?.count ?? 0))
  if (sort === 'name') items.sort((a, b) => a.venue.name.localeCompare(b.venue.name))
  const reset = () => setFilters(initial)
  if (saved && !account.user)
    return (
      <div className="narrow">
        <Empty
          title="Save your shortlist"
          action={
            <Link to={signInPath('/saved')} className="btn primary">
              Sign in
            </Link>
          }
        >
          Sign in to bookmark venues and compare your picks here.
        </Empty>
        <Link className="back" to="/">
          Browse the lineup
        </Link>
      </div>
    )
  return (
    <>
      <section className="hero" aria-label="Weekend guide">
        <Skyline />
        <div className="hero-copy">
          <h1>
            {saved ? 'Saved venues' : 'Weekend lineup'}
            <span>.</span>
          </h1>
          <Dates />
        </div>
      </section>
      {extra && (
        <button
          className="late-switch"
          onClick={() => changeDate(date === extra ? guide.friday : extra)}
        >
          <Moon size={16} />
          {date === extra
            ? 'After hours · ' + dateLabel(extra) + ' · Back to next weekend'
            : 'Still out? See ' + dateLabel(extra) + ' after hours'}
        </button>
      )}
      {weekend(now).thursday && (
        <p className="thursday">
          <CalendarDays size={17} />
          Friday list publishes Thursday evening
        </p>
      )}
      <div className="toolbar">
        <div className="search">
          <Search size={20} />
          <input
            type="search"
            value={filters.search}
            aria-label="Search venues"
            placeholder="Search venues, music, vibes"
            onChange={(e) => update({ search: e.target.value })}
          />
          {filters.search && (
            <button className="icon" aria-label="Clear search" onClick={() => update({ search: '' })}>
              <X size={18} />
            </button>
          )}
        </div>
        <button className={'filters-button' + (active ? ' on' : '')} onClick={() => setShow(true)}>
          <SlidersHorizontal size={18} />
          Filters{active > 0 && <b>{active}</b>}
        </button>
        <div className="desktop-tools">
          <Dropdown
            label="Area"
            value={filters.area}
            options={areas}
            change={(area) => update({ area })}
          />
          <Dropdown
            label="Genre"
            value={filters.genre}
            options={genres}
            change={(genre) => update({ genre })}
          />
          <Dropdown
            label="Vibe"
            value={filters.vibe}
            options={vibes}
            change={(vibe) => update({ vibe })}
          />
          <Dropdown
            label="Max cover"
            value={coverLabel}
            options={covers.map((n) => (n === 0 ? 'Free' : '≤ ' + currency(n)))}
            change={(s) => update({ maxCover: s === '' ? null : s === 'Free' ? 0 : Number(s.slice(3)) })}
          />
          <button
            className={'dropdown' + (filters.openLate ? ' on' : '')}
            aria-pressed={filters.openLate}
            onClick={() => update({ openLate: !filters.openLate })}
          >
            {filters.openLate ? <Check size={16} /> : <Moon size={16} />}Past 2 am
          </button>
          {account.user && !saved && (
            <button
              className={'dropdown saved-filter' + (filters.favourites ? ' on' : '')}
              aria-pressed={filters.favourites}
              onClick={() => update({ favourites: !filters.favourites })}
            >
              <Bookmark size={16} />
              Saved
            </button>
          )}
        </div>
      </div>
      {active > 0 && (
        <div className="mobile-selected">
          {filters.area && (
            <button onClick={() => update({ area: '' })}>
              {filters.area}
              <X size={14} />
            </button>
          )}
          {filters.genre && (
            <button onClick={() => update({ genre: '' })}>
              {filters.genre}
              <X size={14} />
            </button>
          )}
          {filters.vibe && (
            <button onClick={() => update({ vibe: '' })}>
              {filters.vibe}
              <X size={14} />
            </button>
          )}
          {coverLabel && (
            <button onClick={() => update({ maxCover: null })}>
              {coverLabel}
              <X size={14} />
            </button>
          )}
          {filters.openLate && (
            <button onClick={() => update({ openLate: false })}>
              Past 2 am
              <X size={14} />
            </button>
          )}
          {account.user && filters.favourites && !saved && (
            <button onClick={() => update({ favourites: false })}>
              Saved
              <X size={14} />
            </button>
          )}
        </div>
      )}
      <div className="result-line">
        <span className="count" aria-live="polite">
          {items.length} venue{items.length === 1 ? '' : 's'}
        </span>
        {(active > 0 || filters.search) && (
          <button className="text-button" onClick={reset}>
            Clear all
          </button>
        )}
        <label className="sort">
          <ArrowDownWideNarrow size={16} />
          {sorts.find((s) => s[0] === sort)?.[1]}
          <ChevronDown size={14} />
          <select aria-label="Sort venues" value={sort} onChange={(e) => setSort(e.target.value)}>
            {sorts.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {unknown > 0 && (
        <p className="exclusion">
          {unknown} venue{unknown === 1 ? '' : 's'} excluded because {fields.join(' or ')} is TBC.{' '}
          <button
            className="text-button"
            onClick={() =>
              update({
                genre: fields.includes('tonight’s genre') ? '' : filters.genre,
                vibe: fields.includes('vibe') ? '' : filters.vibe,
                maxCover: fields.includes('cover') ? null : filters.maxCover,
                openLate: fields.includes('closing time') ? false : filters.openLate,
              })
            }
          >
            Clear those filters
          </button>
        </p>
      )}
      {items.length ? (
        <section className="grid" aria-label="Venues">
          {items.map((card) => (
            <VenueCard key={card.venue.id} card={card} />
          ))}
        </section>
      ) : saved && !account.favourites.length ? (
        <Empty
          title="No saved venues yet"
          action={
            <Link className="btn primary" onClick={reset} to="/">
              Explore the lineup
            </Link>
          }
        >
          Tap the bookmark on a venue to save it here.
        </Empty>
      ) : (
        <Empty
          title="No venues match"
          action={
            <button className="btn secondary" onClick={reset}>
              Reset search and filters
            </button>
          }
        >
          Try another area or clear a filter.
        </Empty>
      )}
      <div className="end-note">
        All prices in CAD · TBC means unconfirmed · 19+ <Link to="/about">How it works</Link>
      </div>
      {show && (
        <FilterSheet
          values={filters}
          saved={saved}
          close={() => setShow(false)}
          apply={(value) => {
            setFilters(value)
            setShow(false)
          }}
          genres={genres}
          vibes={vibes}
        />
      )}
    </>
  )
}
