import type { areas, doors } from './config.ts'

export type Role = 'user' | 'admin'
export type Area = (typeof areas)[number]
export type Door = (typeof doors)[number]
export type Venue = {
  id: string
  name: string
  area: Area
  address: string
  skytrain: string | null
  ageLimit: string | null
  hours: string | null
  dressCode: string | null
  door: Door | null
  beerMin: number | null
  beerMax: number | null
  cocktailMin: number | null
  cocktailMax: number | null
  menuNote: string | null
  menuUrl: string | null
  vibes: string[]
  genres: string[]
  ticketUrl: string | null
  website: string | null
  instagram: string | null
  sources: string[]
  lastVerified: string
  featured: boolean
}
export type Night = {
  stale?: boolean
  venueId: string
  date: string
  act: string | null
  genre: string | null
  cover: number | null
  guestlist: string | null
  opens: string | null
  closes: string | null
  verdict: number | null
  reason: string | null
  queue: string | null
  sourceUrl: string | null
  checkedOn: string | null
  updatedAt: number
  sample: boolean
}
export type Summary = {
  venueId: string
  count: number
  medianCover: number
  busy: number
  worth: number
  lastDate: string
  sample: boolean
}
export type ReportInput = {
  venueId: string
  night: string
  coverPaid: number
  drinks: number
  predrank: boolean
  busy: number
  worth: number
  comment: string
}
export type Report = ReportInput & {
  id: string
  status: 'pending' | 'approved' | 'rejected'
  submittedAt: number
  sample: boolean
}
export type PublicReport = Omit<Report, 'predrank' | 'status' | 'drinks'>
export type Claim = {
  id: string
  venueId: string
  message: string
  status: 'pending' | 'resolved' | 'dismissed'
  submittedAt: number
  sample: boolean
}
export type Guide = {
  venues: Venue[]
  nights: Night[]
  summaries: Summary[]
  friday: string
  demo: boolean
  now: number
}
export type Account = {
  user: { id: string; displayName: string; email: string; role: Role } | null
  csrf: string | null
  favourites: string[]
  reports: Report[]
  demo: boolean
}
export type Queues = {
  reports: (Report & { flags: number })[]
  claims: Claim[]
  totals: { waitlist: number; users: number; interest: number; reports: number; approved: number }
}
export type Card = { venue: Venue; night: Night | null; summary: Summary | null; stale: boolean }
