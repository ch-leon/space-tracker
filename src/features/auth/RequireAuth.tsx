import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { MC, mcPanel } from '../../design-system'

/**
 * Blocks Quests / shell data paths until a family session exists (BAK-339).
 * Local (no Supabase env) mode is always ready with SEED_FAMILY.
 */
export function RequireAuth() {
  const { mode, status, family } = useAuth()

  if (mode === 'local') return <Outlet />

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-mc-paper">
        <div style={mcPanel({ padding: 24, background: MC.paperHi })}>
          <p className="font-display text-2xl">LOADING CREW…</p>
        </div>
      </div>
    )
  }

  if (!family) return <Navigate to="/login" replace />

  return <Outlet />
}
