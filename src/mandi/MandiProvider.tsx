import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from 'react'
import { reduce, seed, type Action } from './store'
import type { MandiState } from './types'

const KEY = 'moltol.mandi.v3'

function load(): MandiState {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as MandiState
      if (Array.isArray(parsed.lots) && typeof parsed.seq === 'number') return parsed
    }
  } catch {
    // unreadable storage: start from the seed
  }
  return seed(Date.now())
}

interface Ctx {
  state: MandiState
  now: number
  dispatch: (a: Action) => void
  reset: () => void
}

const MandiContext = createContext<Ctx | null>(null)

export function MandiProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reduce, undefined, load)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      // storage full or blocked: the demo still works in memory
    }
  }, [state])

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const reset = useCallback(() => dispatch({ type: 'reset', now: Date.now() }), [])
  const value = useMemo(() => ({ state, now, dispatch, reset }), [state, now, reset])
  return <MandiContext.Provider value={value}>{children}</MandiContext.Provider>
}

export function useMandi(): Ctx {
  const ctx = useContext(MandiContext)
  if (!ctx) throw new Error('useMandi needs MandiProvider')
  return ctx
}
