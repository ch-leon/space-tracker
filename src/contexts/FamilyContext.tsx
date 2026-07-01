/* eslint-disable react-refresh/only-export-components -- context module exports a provider + hook by design */
import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react'
import type { Activity, Child, Completion } from '../types'
import { usePersistentState } from '../lib/storage'
import { newId } from '../lib/id'
import { SEED_ACTIVITIES, SEED_CHILDREN } from '../data/seed'

interface FamilyValue {
  children: Child[]
  activities: Activity[]
  completions: Completion[]
  addChild: (input: Omit<Child, 'id'>) => Child
  updateChild: (id: string, patch: Partial<Omit<Child, 'id'>>) => void
  /** Removes a child (and their assignments/completions). No-op if it's the last child. */
  removeChild: (id: string) => void
  /** Upsert by id. Prunes completions for children no longer assigned. */
  saveActivity: (activity: Activity) => void
  deleteActivity: (id: string) => void
  toggleCompletion: (activityId: string, childId: string, date: string) => void
  isComplete: (activityId: string, childId: string, date: string) => boolean
}

const FamilyContext = createContext<FamilyValue | null>(null)

export function FamilyProvider({ children: node }: { children: ReactNode }) {
  const [children, setChildren] = usePersistentState<Child[]>('st_children', SEED_CHILDREN)
  const [activities, setActivities] = usePersistentState<Activity[]>('st_activities', SEED_ACTIVITIES)
  const [completions, setCompletions] = usePersistentState<Completion[]>('st_completions', [])

  const addChild = useCallback(
    (input: Omit<Child, 'id'>): Child => {
      const child: Child = { ...input, id: newId('child') }
      setChildren((prev) => [...prev, child])
      return child
    },
    [setChildren],
  )

  const updateChild = useCallback(
    (id: string, patch: Partial<Omit<Child, 'id'>>) => {
      setChildren((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)))
    },
    [setChildren],
  )

  const removeChild = useCallback(
    (id: string) => {
      if (children.length <= 1) return // whole op is a no-op — never strip the last child (or its data)
      setChildren((prev) => prev.filter((c) => c.id !== id))
      setActivities((prev) => prev.map((a) => ({ ...a, assignees: a.assignees.filter((cid) => cid !== id) })))
      setCompletions((prev) => prev.filter((c) => c.childId !== id))
    },
    [children, setChildren, setActivities, setCompletions],
  )

  const saveActivity = useCallback(
    (activity: Activity) => {
      setActivities((prev) => {
        const exists = prev.some((a) => a.id === activity.id)
        return exists ? prev.map((a) => (a.id === activity.id ? activity : a)) : [...prev, activity]
      })
      // prune completions for children no longer assigned to this activity
      setCompletions((prev) => prev.filter((c) => c.activityId !== activity.id || activity.assignees.includes(c.childId)))
    },
    [setActivities, setCompletions],
  )

  const deleteActivity = useCallback(
    (id: string) => {
      setActivities((prev) => prev.filter((a) => a.id !== id))
      setCompletions((prev) => prev.filter((c) => c.activityId !== id))
    },
    [setActivities, setCompletions],
  )

  const toggleCompletion = useCallback(
    (activityId: string, childId: string, date: string) => {
      setCompletions((prev) => {
        const idx = prev.findIndex((c) => c.activityId === activityId && c.childId === childId && c.date === date)
        if (idx >= 0) return prev.filter((_, i) => i !== idx)
        return [...prev, { activityId, childId, date }]
      })
    },
    [setCompletions],
  )

  const isComplete = useCallback(
    (activityId: string, childId: string, date: string) =>
      completions.some((c) => c.activityId === activityId && c.childId === childId && c.date === date),
    [completions],
  )

  const value = useMemo<FamilyValue>(
    () => ({
      children,
      activities,
      completions,
      addChild,
      updateChild,
      removeChild,
      saveActivity,
      deleteActivity,
      toggleCompletion,
      isComplete,
    }),
    [children, activities, completions, addChild, updateChild, removeChild, saveActivity, deleteActivity, toggleCompletion, isComplete],
  )

  return <FamilyContext.Provider value={value}>{node}</FamilyContext.Provider>
}

export function useFamily(): FamilyValue {
  const ctx = useContext(FamilyContext)
  if (!ctx) throw new Error('useFamily must be used within a FamilyProvider')
  return ctx
}
