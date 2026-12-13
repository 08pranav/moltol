import { MandiProvider } from './MandiProvider'
import { usePath } from './nav'
import { Login } from './Login'
import { Demo } from './Demo'
import { Shell } from './Shell'
import { NotFound } from '../NotFound'
import type { Role } from './types'
import './mandi.css'

const ROLES: Role[] = ['farmer', 'spoke', 'hub', 'buyer']

export default function MandiApp() {
  const path = usePath()
  const role = ROLES.find((r) => path === `/${r}`)
  return (
    <MandiProvider>
      {path === '/' ? (
        <Login />
      ) : path === '/demo' ? (
        <Demo />
      ) : role ? (
        <main className="md-app">
          <Shell role={role} />
        </main>
      ) : (
        <NotFound />
      )}
    </MandiProvider>
  )
}
