import { lazy, Suspense } from 'react'
import { NotFound } from './NotFound'
import Preview from './Preview'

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
  if (path === '/' || path === '/preview') return <Preview />
  if (path === '/dashboard') return <Preview buyer="dashboard" />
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
