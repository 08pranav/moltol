import Styleguide from './Styleguide'

export default function App() {
  if (window.location.pathname.startsWith('/styleguide')) return <Styleguide />
  return (
    <main style={{ padding: '2rem' }}>
      <h1>Moltol</h1>
      <p>One photo, one quantity, live bids. Demo data only.</p>
      <p>
        <a href="/styleguide">Style guide</a>
      </p>
    </main>
  )
}
