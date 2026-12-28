import type { AnchorHTMLAttributes } from 'react'
import type { Guide, PublicReport } from '../shared/types.ts'

// Only the separate Pages build replaces this module. The regular app always uses the Worker.
export type GuideHost = {
  review: boolean
  request: (path: string, init: RequestInit) => Promise<Response>
  download: (
    format: string,
    date: string,
  ) => Pick<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'onClick'>
  snapshot?: { guide: Guide; comments: (venueId: string) => PublicReport[] }
}

export const host: GuideHost = {
  review: false,
  request: (path, init) => fetch('/api/' + path, { ...init, credentials: 'same-origin' }),
  download: (format, date) => ({ href: '/api/admin/export?' + new URLSearchParams({ format, date }) }),
}
