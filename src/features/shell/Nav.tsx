import { NavLink } from 'react-router-dom'
import { MC } from '../../design-system'
import type { NavItem } from './navItems'

export interface NavProps {
  items: NavItem[]
  orientation: 'vertical' | 'horizontal'
}

/** Shared nav rendering — used by both the desktop sidebar and the phone bottom bar. */
export function Nav({ items, orientation }: NavProps) {
  return (
    <nav
      aria-label="Main"
      className={orientation === 'vertical' ? 'flex flex-col gap-2 p-3' : 'grid flex-1 grid-cols-5'}
    >
      {items.map((item) => (
        <NavLink
          key={item.id}
          to={item.path}
          className={() =>
            [
              'flex items-center rounded-xl transition-colors',
              orientation === 'vertical' ? 'min-h-11 gap-2 px-3 py-2 font-display text-base tracking-wide' : 'min-h-12 flex-col justify-center py-1 font-body text-xs font-bold',
            ].join(' ')
          }
          style={({ isActive }) =>
            isActive
              ? {
                  background: MC.warm,
                  color: MC.ink,
                  border: `2px solid ${MC.gold}`,
                }
              : {
                  color: `${MC.paperHi}d9`,
                  border: '2px solid transparent',
                }
          }
        >
          <span aria-hidden className={orientation === 'vertical' ? 'text-2xl' : 'text-lg'}>
            {item.icon}
          </span>
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
