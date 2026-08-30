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
      className={orientation === 'vertical' ? 'flex flex-col gap-2 p-3' : 'flex flex-1 items-stretch justify-around'}
    >
      {items.map((item) => (
        <NavLink
          key={item.id}
          to={item.path}
          className={() =>
            [
              'flex items-center gap-2 rounded-xl font-display tracking-wide transition-colors',
              orientation === 'vertical' ? 'px-3 py-2 text-base' : 'flex-1 flex-col justify-center py-1.5 text-xs',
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
          <span aria-hidden className={orientation === 'vertical' ? 'text-xl' : 'text-lg'}>
            {item.icon}
          </span>
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
