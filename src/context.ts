import { createContext, useContext } from 'react'
import type { Account, Card, Guide } from '../shared/types.ts'

export type Store = {
  guide: Guide
  account: Account
  now: number
  date: string
  changeDate: (d: string) => void
  cards: Card[]
  offline: boolean
  notify: (msg: string) => void
  refreshMe: () => Promise<Account>
  refreshGuide: () => Promise<void>
  mutate: <T = unknown>(path: string, method: string, input?: unknown) => Promise<T>
}
export const AppContext = createContext<Store | null>(null)
export function useApp() {
  return useContext(AppContext)!
}
