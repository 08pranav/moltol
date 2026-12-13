import ChatDemo from './channels/web/ChatDemo'
import Preview from './Preview'
import Styleguide from './Styleguide'

export default function App() {
  const path = window.location.pathname
  if (path.startsWith('/styleguide')) return <Styleguide />
  if (path.startsWith('/preview')) return <Preview />
  if (path.startsWith('/chat')) return <ChatDemo />
  return (
    <main style={{ padding: '2rem' }}>
      <h1>Moltol</h1>
      <p>One photo, one quantity, live bids. Demo data only.</p>
      <p>
        <a href="/chat">Farmer chat</a> · <a href="/preview">Both screens</a> ·{' '}
        <a href="/styleguide">Style guide</a>
      </p>
    </main>
  )
}
