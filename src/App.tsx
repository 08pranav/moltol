import ChatDemo from './channels/web/ChatDemo'
import Preview from './Preview'
import Styleguide from './Styleguide'

export default function App() {
  const path = window.location.pathname
  if (path.startsWith('/styleguide')) return <Styleguide />
  if (path.startsWith('/preview')) return <Preview />
  if (path.startsWith('/chat')) return <ChatDemo />
  return <Preview />
}
