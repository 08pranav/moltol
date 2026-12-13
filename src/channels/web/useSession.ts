import { useEffect, useState, useSyncExternalStore } from 'react'
import type { Lot } from '../../engine'
import { DemoSession, type SessionOptions } from './session'

/** Creates one session for the page and keeps its clock running while mounted. */
export function useDemoSession(options?: SessionOptions): DemoSession {
  const [session] = useState(() => new DemoSession(options))
  useEffect(() => {
    session.start()
    return () => session.stop()
  }, [session])
  return session
}

export function useSessionLot(session: DemoSession): Lot | null {
  return useSyncExternalStore(session.subscribe, session.getLot)
}

/** Engine time in ms, refreshed on every clock tick */
export function useEngineNow(session: DemoSession): number {
  return useSyncExternalStore(session.subscribeClock, session.getNow)
}
