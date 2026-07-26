import { Outlet } from 'react-router-dom'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { useViewport } from '../../hooks/useViewport'
import { Header } from './Header'
import { Nav } from './Nav'
import { FAMILY_NAV, GOALS_NAV, MINI_APP_NAV, SHOP_NAV, type NavItem } from './navItems'

export function Shell() {
  const { enabledMiniApps } = useAppSettings()
  const { phone } = useViewport()

  const navItems: NavItem[] = [...enabledMiniApps.map((id) => MINI_APP_NAV[id]), GOALS_NAV, SHOP_NAV, FAMILY_NAV]

  return (
    <div className="flex min-h-screen flex-col bg-cb-paper text-cb-ink sm:flex-row">
      {!phone && (
        <aside className="w-56 shrink-0 border-r-[3.5px] border-cb-ink bg-cb-ink">
          <div className="flex items-center gap-2 border-b-[3.5px] border-cb-paper/20 p-4">
            <span aria-hidden className="text-2xl">
              🚀
            </span>
            <span className="font-display text-cb-yellow text-lg tracking-wide">SPACE TRACKER</span>
          </div>
          <Nav items={navItems} orientation="vertical" />
        </aside>
      )}

      <div className="flex flex-1 flex-col">
        <Header />
        <main className="flex-1 p-4 pb-24 sm:pb-4">
          <Outlet />
        </main>
      </div>

      {phone && (
        <div
          className="fixed inset-x-0 bottom-0 z-40 flex border-t-[3.5px] border-cb-ink bg-cb-ink"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          <Nav items={navItems} orientation="horizontal" />
        </div>
      )}
    </div>
  )
}
