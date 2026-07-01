import { useEffect, useState } from 'react'

/**
 * State persisted to localStorage under `key`. Same shape as useState.
 * The seam the Supabase adapter replaces later (BAK-141) — screens use contexts,
 * contexts use this.
 */
export function usePersistentState<T>(key: string, initial: T | (() => T)) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      if (raw != null) return JSON.parse(raw) as T
    } catch {
      // corrupt/unavailable storage → fall back to initial
    }
    return typeof initial === 'function' ? (initial as () => T)() : initial
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // storage full/unavailable → ignore; state still works in-memory
    }
  }, [key, value])

  return [value, setValue] as const
}
