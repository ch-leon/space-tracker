import { NavLink } from 'react-router-dom'
import type { NavItem } from './navItems'

export interface NavProps {
  items: NavItem[]
  orientation: 'vertical' | 'horizontal'
}

const HARD_SHADOW = 'shadow-[3px_3px_0_0_var(--color-cb-ink)]'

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
          className={({ isActive }) =>
            [
              'flex items-center gap-2 font-display tracking-wide',
              orientation === 'vertical' ? 'px-3 py-2 text-base' : 'flex-1 flex-col justify-center py-1.5 text-xs',
              isActive
                ? `bg-cb-yellow text-cb-ink border-[3.5px] border-cb-ink -translate-y-0.5 ${HARD_SHADOW}`
                : 'text-cb-paper-hi/85 border-[3.5px] border-transparent cb-lift hover:border-cb-paper-hi/40 hover:text-cb-paper-hi',
            ].join(' ')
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
