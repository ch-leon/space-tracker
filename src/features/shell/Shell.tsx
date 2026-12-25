import { Outlet } from 'react-router-dom'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { useViewport } from '../../hooks/useViewport'
import { MC } from '../../design-system'
import { Header } from './Header'
import { useParentAutoLock } from './useParentAutoLock'
import { Nav } from './Nav'
import { FAMILY_NAV, GOALS_NAV, MINI_APP_NAV, SHOP_NAV, type NavItem } from './navItems'

export function Shell() {
  const { enabledMiniApps } = useAppSettings()
  useParentAutoLock()
  const { phone } = useViewport()

  const navItems: NavItem[] = [...enabledMiniApps.map((id) => MINI_APP_NAV[id]), GOALS_NAV, SHOP_NAV, FAMILY_NAV]

  return (
    <div className="flex min-h-screen flex-col sm:flex-row" style={{ background: MC.paper, color: MC.ink }}>
      {!phone && (
        <aside className="sticky top-0 h-dvh w-56 shrink-0 overflow-y-auto" style={{ background: MC.night, borderRight: `2px solid ${MC.ink}` }}>
          <div
            className="flex items-center gap-2 p-4"
            style={{ borderBottom: `1px solid ${MC.paperHi}33` }}
          >
            <span className="font-display text-lg tracking-wide" style={{ color: MC.gold }}>
              THE CREW
            </span>
          </div>
          <Nav items={navItems} orientation="vertical" />
        </aside>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        <main className="flex-1 p-4 pb-36 sm:pb-4">
          <Outlet />
        </main>
      </div>

      {phone && (
        <div
          className="fixed inset-x-0 bottom-0 z-40 flex"
          style={{
            paddingBottom: 'env(safe-area-inset-bottom)',
            background: MC.night,
            borderTop: `2px solid ${MC.ink}`,
          }}
        >
          <Nav items={navItems} orientation="horizontal" />
        </div>
      )}
    </div>
  )
}
