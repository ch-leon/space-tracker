import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { CB, cbPanel } from '../../design-system'

/**
 * Blocks Quests / shell data paths until a family session exists (BAK-339).
 * Local (no Supabase env) mode is always ready with SEED_FAMILY.
 */
export function RequireAuth() {
  const { mode, status, family } = useAuth()

  if (mode === 'local') return <Outlet />

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cb-paper">
        <div style={cbPanel({ padding: 24, background: CB.paperHi })}>
          <p className="font-display text-2xl">LOADING CREW…</p>
        </div>
      </div>
    )
  }

  if (!family) return <Navigate to="/login" replace />

  return <Outlet />
}
