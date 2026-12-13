import { useState, type FormEvent } from 'react'
import { go } from './nav'
import { ROLE_HINT, ROLE_LABEL, type Role } from './types'

const ROLES: Role[] = ['farmer', 'spoke', 'hub', 'buyer']

export function Login() {
  const [role, setRole] = useState<Role>('farmer')
  const [id, setId] = useState('')
  const [pin, setPin] = useState('')
  const ok = id.trim().length > 0 && /^\d{4}$/.test(pin)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (ok) go(`/${role}`)
  }

  return (
    <main className="md-login">
      <p className="md-eyebrow">One marketplace, every role</p>
      <h1>Moltol</h1>
      <p className="md-meta">Sign in and continue your work. Demo data only.</p>
      <form onSubmit={submit} className="md-form">
        <fieldset className="md-roles">
          <legend>I am signing in as</legend>
          {ROLES.map((r) => (
            <label key={r} className={`md-role ${role === r ? 'md-role--on' : ''}`}>
              <input type="radio" name="role" checked={role === r} onChange={() => setRole(r)} />
              <strong>{ROLE_LABEL[r]}</strong>
              <span>{ROLE_HINT[r]}</span>
            </label>
          ))}
        </fieldset>
        <label>
          Account ID
          <input
            value={id}
            onChange={(e) => setId(e.target.value)}
            placeholder="e.g. KA-2048"
            autoComplete="off"
          />
        </label>
        <label>
          4-digit PIN
          <input
            type="password"
            inputMode="numeric"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="1234"
            autoComplete="off"
          />
        </label>
        <p className="md-meta">Demo sign-in: any account ID and any 4-digit PIN.</p>
        <button type="submit" className="md-btn" disabled={!ok}>
          Continue as {ROLE_LABEL[role]}
        </button>
      </form>
      <p className="md-links">
        <a href="/demo" onClick={(e) => (e.preventDefault(), go('/demo'))}>
          Watch all four roles side by side
        </a>
        <a href="/chat">Farmer WhatsApp alerts demo</a>
      </p>
    </main>
  )
}
