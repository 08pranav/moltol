import { lazy, Suspense } from 'react'
import { NotFound } from './NotFound'
import Preview from './Preview'
import MandiApp from './mandi/MandiApp'

const ChatDemo = lazy(() => import('./channels/web/ChatDemo'))
const Styleguide = lazy(() => import('./Styleguide'))

function Loading() {
  return (
    <main className="status-page" role="status" aria-live="polite">
      <p>Loading…</p>
    </main>
  )
}

/** The public link is view-only: the demo, the chat on its own and the style guide. Nothing else. */
export default function App() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  if (path === '/preview') return <Preview />
  const mandi = ['/', '/demo', '/farmer', '/spoke', '/hub', '/buyer']
  if (mandi.includes(path)) return <MandiApp />
  if (path === '/chat') {
    return (
      <Suspense fallback={<Loading />}>
        <ChatDemo />
      </Suspense>
    )
  }
  if (path === '/styleguide') {
    return (
      <Suspense fallback={<Loading />}>
        <Styleguide />
      </Suspense>
    )
  }
  return <NotFound />
}
