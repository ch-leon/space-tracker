/* eslint-disable react-refresh/only-export-components -- context module exports a provider + hook by design */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Activity, Child, Completion } from '../types'
import { usePersistentState } from '../lib/storage'
import { newId } from '../lib/id'
import { toggleCompletionIn } from '../lib/completions'
import { SEED_ACTIVITIES, SEED_CHILDREN } from '../data/seed'
import { AuthContext } from './AuthContext'
import { requireSupabase } from '../lib/supabase'
import {
  activityToRow,
  mapActivity,
  mapChild,
  mapCompletion,
  type ActivityRow,
  type AssigneeRow,
  type ChildRow,
  type CompletionRow,
} from '../lib/db/mappers'

interface FamilyValue {
  /** False until the first load finishes. */
  ready: boolean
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

function buildActivities(rows: ActivityRow[], assignees: AssigneeRow[]): Activity[] {
  const byAct = new Map<string, string[]>()
  for (const a of assignees) {
    const list = byAct.get(a.activity_id) ?? []
    list.push(a.child_id)
    byAct.set(a.activity_id, list)
  }
  return rows.map((r) => mapActivity(r, byAct.get(r.id) ?? []))
}

function LocalFamilyProvider({ children: node, useSeed }: { children: ReactNode; useSeed: boolean }) {
  const [children, setChildren] = usePersistentState<Child[]>('st_children', useSeed ? SEED_CHILDREN : [])
  const [activities, setActivities] = usePersistentState<Activity[]>(
    'st_activities',
    useSeed ? SEED_ACTIVITIES : [],
  )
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
      if (children.length <= 1) return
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
      setCompletions((prev) =>
        prev.filter((c) => c.activityId !== activity.id || activity.assignees.includes(c.childId)),
      )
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
      setCompletions((prev) => toggleCompletionIn(prev, activityId, childId, date))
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
      ready: true,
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
    [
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
    ],
  )

  return <FamilyContext.Provider value={value}>{node}</FamilyContext.Provider>
}

function SupabaseFamilyProvider({ familyId, children: node }: { familyId: string; children: ReactNode }) {
  const client = requireSupabase()
  const [children, setChildren] = useState<Child[]>([])
  const [activities, setActivities] = useState<Activity[]>([])
  const [completions, setCompletions] = useState<Completion[]>([])
  const [ready, setReady] = useState(false)

  const reload = useCallback(async () => {
    const [childRes, actRes, asgRes, compRes] = await Promise.all([
      client.from('child').select('*').eq('family_id', familyId),
      client.from('activity').select('*').eq('family_id', familyId),
      client.from('activity_assignee').select('*').eq('family_id', familyId),
      client.from('completion').select('*').eq('family_id', familyId),
    ])
    if (childRes.error) throw childRes.error
    if (actRes.error) throw actRes.error
    if (asgRes.error) throw asgRes.error
    if (compRes.error) throw compRes.error
    setChildren(((childRes.data ?? []) as ChildRow[]).map(mapChild))
    setActivities(buildActivities((actRes.data ?? []) as ActivityRow[], (asgRes.data ?? []) as AssigneeRow[]))
    setCompletions(((compRes.data ?? []) as CompletionRow[]).map(mapCompletion))
    setReady(true)
  }, [client, familyId])

  const safeReload = useCallback(() => {
    void reload().catch((err) => console.error('family reload failed', err))
  }, [reload])

  useEffect(() => {
    safeReload()
    const channel = client
      .channel(`family-${familyId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'child', filter: `family_id=eq.${familyId}` }, () => {
        safeReload()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'activity', filter: `family_id=eq.${familyId}` }, () => {
        safeReload()
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'activity_assignee', filter: `family_id=eq.${familyId}` },
        () => {
          safeReload()
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'completion', filter: `family_id=eq.${familyId}` },
        () => {
          safeReload()
        },
      )
      .subscribe()
    return () => {
      void client.removeChannel(channel)
    }
  }, [client, familyId, safeReload])

  const addChild = useCallback(
    (input: Omit<Child, 'id'>): Child => {
      const child: Child = { ...input, id: newId() }
      setChildren((prev) => [...prev, child])
      void client
        .from('child')
        .insert({
          id: child.id,
          family_id: familyId,
          name: child.name,
          avatar: child.avatar,
          color: child.color,
        })
        .then(({ error }) => {
          if (error) {
            console.error(error)
            safeReload()
          }
        })
      return child
    },
    [client, familyId, safeReload],
  )

  const updateChild = useCallback(
    (id: string, patch: Partial<Omit<Child, 'id'>>) => {
      setChildren((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)))
      void client
        .from('child')
        .update(patch)
        .eq('id', id)
        .eq('family_id', familyId)
        .then(({ error }) => {
          if (error) {
            console.error(error)
            safeReload()
          }
        })
    },
    [client, familyId, safeReload],
  )

  const removeChild = useCallback(
    (id: string) => {
      if (children.length <= 1) return
      setChildren((prev) => prev.filter((c) => c.id !== id))
      setActivities((prev) => prev.map((a) => ({ ...a, assignees: a.assignees.filter((cid) => cid !== id) })))
      setCompletions((prev) => prev.filter((c) => c.childId !== id))
      void client
        .from('child')
        .delete()
        .eq('id', id)
        .eq('family_id', familyId)
        .then(({ error }) => {
          if (error) {
            console.error(error)
            safeReload()
          }
        })
    },
    [children.length, client, familyId, safeReload],
  )

  const saveActivity = useCallback(
    (activity: Activity) => {
      setActivities((prev) => {
        const exists = prev.some((a) => a.id === activity.id)
        return exists ? prev.map((a) => (a.id === activity.id ? activity : a)) : [...prev, activity]
      })
      setCompletions((prev) =>
        prev.filter((c) => c.activityId !== activity.id || activity.assignees.includes(c.childId)),
      )
      void (async () => {
        const row = activityToRow(familyId, activity)
        const { error: upErr } = await client.from('activity').upsert(row)
        if (upErr) {
          console.error(upErr)
          safeReload()
          return
        }
        await client.from('activity_assignee').delete().eq('activity_id', activity.id)
        if (activity.assignees.length > 0) {
          const { error: asgErr } = await client.from('activity_assignee').insert(
            activity.assignees.map((child_id) => ({
              activity_id: activity.id,
              child_id,
              family_id: familyId,
            })),
          )
          if (asgErr) {
            console.error(asgErr)
            safeReload()
          }
        }
        // prune remote completions for removed assignees
        const { data: comps } = await client.from('completion').select('*').eq('activity_id', activity.id)
        const stale = ((comps ?? []) as CompletionRow[]).filter((c) => !activity.assignees.includes(c.child_id))
        for (const c of stale) {
          await client
            .from('completion')
            .delete()
            .eq('activity_id', c.activity_id)
            .eq('child_id', c.child_id)
            .eq('date', c.date)
        }
      })()
    },
    [client, familyId, safeReload],
  )

  const deleteActivity = useCallback(
    (id: string) => {
      setActivities((prev) => prev.filter((a) => a.id !== id))
      setCompletions((prev) => prev.filter((c) => c.activityId !== id))
      void client
        .from('activity')
        .delete()
        .eq('id', id)
        .eq('family_id', familyId)
        .then(({ error }) => {
          if (error) {
            console.error(error)
            safeReload()
          }
        })
    },
    [client, familyId, safeReload],
  )

  const toggleCompletion = useCallback(
    (activityId: string, childId: string, date: string) => {
      setCompletions((prev) => {
        const next = toggleCompletionIn(prev, activityId, childId, date)
        const nowOn = next.some((c) => c.activityId === activityId && c.childId === childId && c.date === date)
        void (async () => {
          if (nowOn) {
            const { error } = await client.from('completion').upsert({
              activity_id: activityId,
              child_id: childId,
              date,
              family_id: familyId,
            })
            if (error) {
              console.error(error)
              safeReload()
            }
          } else {
            const { error } = await client
              .from('completion')
              .delete()
              .eq('activity_id', activityId)
              .eq('child_id', childId)
              .eq('date', date)
            if (error) {
              console.error(error)
              safeReload()
            }
          }
        })()
        return next
      })
    },
    [client, familyId, safeReload],
  )

  const isComplete = useCallback(
    (activityId: string, childId: string, date: string) =>
      completions.some((c) => c.activityId === activityId && c.childId === childId && c.date === date),
    [completions],
  )

  const value = useMemo<FamilyValue>(
    () => ({
      ready,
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
    [
      ready,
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
    ],
  )

  return <FamilyContext.Provider value={value}>{node}</FamilyContext.Provider>
}

/**
 * BAK-340: Supabase-backed family data when signed in; localStorage (+ seeds) otherwise.
 */
export function FamilyProvider({ children: node }: { children: ReactNode }) {
  // Optional: unit tests mount FamilyProvider without AuthProvider.
  const auth = useContext(AuthContext)
  if (auth?.mode === 'supabase' && auth.family) {
    return <SupabaseFamilyProvider familyId={auth.family.id}>{node}</SupabaseFamilyProvider>
  }
  // No auth / local mode: seed demo data for CI and first-run localStorage.
  return <LocalFamilyProvider useSeed>{node}</LocalFamilyProvider>
}

export function useFamily(): FamilyValue {
  const ctx = useContext(FamilyContext)
  if (!ctx) throw new Error('useFamily must be used within a FamilyProvider')
  return ctx
}
