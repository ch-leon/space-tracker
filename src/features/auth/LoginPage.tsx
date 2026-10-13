import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { MC, CBCaption, CBDots, mcPanel } from '../../design-system'
import { useAuth } from '../../contexts/AuthContext'

/**
 * Magic-link login (BAK-339). One family account — enter email, open the link.
 */
export function LoginPage() {
  const { mode, status, family, signInWithMagicLink } = useAuth()
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (mode === 'local' || (status === 'ready' && family)) {
    return <Navigate to="/quests" replace />
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSending(true)
    const result = await signInWithMagicLink(email)
    setSending(false)
    if (result.error) {
      setError(result.error)
      setSentTo(null)
      return
    }
    setSentTo(email.trim())
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-mc-paper px-4 text-mc-ink">
      <CBDots opacity={0.12} />
      <div className="relative w-full max-w-md" style={mcPanel({ padding: 28, background: MC.paperHi })}>
        <p className="font-display text-mc-night text-sm tracking-wide">SPACE TRACKER</p>
        <h1 className="mt-1 font-display text-4xl leading-none">FAMILY LOGIN</h1>
        <div className="mt-3">
          <CBCaption style={{ whiteSpace: 'normal' }}>One household account — magic link by email.</CBCaption>
        </div>

        {sentTo ? (
          <div className="mt-6 rounded-xl border-2 border-mc-ink bg-mc-gold px-4 py-3">
            <p className="font-display text-lg">CHECK YOUR EMAIL</p>
            <p className="mt-1 font-body text-sm font-bold">
              Link sent to <span className="underline">{sentTo}</span>. Open it on this device.
            </p>
          </div>
        ) : (
          <form className="mt-6 flex flex-col gap-3" onSubmit={onSubmit}>
            <label className="font-display text-sm tracking-wide" htmlFor="login-email">
              EMAIL
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-xl border-2 border-mc-ink bg-mc-paper px-3 py-2 font-body font-bold outline-none"
              placeholder="you@example.com"
            />
            {error && (
              <p role="alert" className="font-body text-sm font-bold text-mc-night">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={sending}
              className="cb-raise mt-2 rounded-xl border-2 border-mc-ink bg-mc-gold px-4 py-3 font-display text-xl tracking-wide disabled:opacity-50"
            >
              {sending ? 'SENDING…' : 'SEND MAGIC LINK'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
