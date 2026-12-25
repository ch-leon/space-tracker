import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { useFamily } from '../../contexts/FamilyContext'
import { CBConfetti, MC, MC_BLOCKS } from '../../design-system'
import { CBSound } from '../../lib/audio'
import type { GameMode } from '../../lib/cafe/types'
import { isUnlocked, unlockAfterShift, type UnlockRecord } from '../../lib/cafe/unlocks'
import { primeSpeech, speak, stopSpeaking } from '../../lib/speech'
import { usePersistentState } from '../../lib/storage'
import { BenchHud } from './BenchHud'
import { CafeGame, hintFor, type GameHooks } from './game'
import { HomeHud, RoundButton } from './HomeHud'
import { Pin } from './Pin'
import { Progress, ShiftHud } from './ShiftHud'
import { TillPanel } from './TillPanel'
import { loadView, ViewContext, type CafeView, type MakeView } from './view'
import { CHEFS, DECOR, type ChefId } from './world/layout'

/** How long a child can be still before an arrow points at something to tap. */
const HINT_MS = 5000

function prefersCalm(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** The Cafe fills the screen: a 3D room with the buttons laid over it. */
export function CafePage({ makeView = loadView, random = Math.random }: { makeView?: MakeView; random?: () => number }) {
  const { children: crew } = useFamily()
  const navigate = useNavigate()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  // Fall back to the first child if the selected one has been removed from the crew.
  const playerId = (crew.find((c) => c.id === selectedId) ?? crew[0])?.id ?? null
  const [chefs, setChefs] = usePersistentState<Record<string, ChefId>>('st_cafe_chefs', {})
  const saved = playerId ? chefs[playerId] : undefined
  const chef = saved && CHEFS.includes(saved) ? saved : CHEFS[Math.max(0, crew.findIndex((c) => c.id === playerId)) % CHEFS.length]
  const [decor, setDecor] = usePersistentState<Record<string, number>>('st_cafe_decor', {})
  const owned = (playerId && decor[playerId]) || 0

  const host = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<CafeView | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!host.current) return
    // A canvas keeps its graphics context for life, so each visit gets a new one.
    const canvas = document.createElement('canvas')
    canvas.className = 'block h-full w-full touch-none'
    host.current.append(canvas)
    let gone = false
    let made: CafeView | null = null
    makeView(canvas, prefersCalm()).then(
      (next) => {
        if (gone) return next.dispose()
        made = next
        setView(next)
      },
      (error: unknown) => {
        console.error('[cafe]', error)
        if (!gone) setFailed(true)
      },
    )
    return () => {
      gone = true
      stopSpeaking()
      made?.dispose()
      canvas.remove()
      setView(null)
    }
  }, [makeView])

  useEffect(() => view?.setChef(chef), [chef, view])

  return (
    <div
      className="fixed inset-0 z-50 select-none overflow-hidden"
      style={{ background: `radial-gradient(circle at 50% 35%, ${MC.night}, ${MC.ink})`, paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div ref={host} className="absolute inset-0" onPointerDown={(e) => view?.tapFloor(e.clientX, e.clientY)} />
      {view ? (
        <ViewContext.Provider value={view}>
          <Cafe
            key={playerId}
            view={view}
            random={random}
            crew={crew}
            playerId={playerId}
            onPlayer={setSelectedId}
            chef={chef}
            onChef={(id) => playerId && setChefs((all) => ({ ...all, [playerId]: id }))}
            owned={owned}
            onOwned={(n) => playerId && setDecor((all) => ({ ...all, [playerId]: n }))}
          />
        </ViewContext.Provider>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-6">
          {failed ? (
            <>
              <p role="alert" className="px-8 text-center font-body text-xl font-bold" style={{ color: MC.paperHi }}>
                The cafe could not open on this screen.
              </p>
              <RoundButton label="Leave the cafe" onClick={() => navigate('/quests')}>
                🚪
              </RoundButton>
            </>
          ) : (
            <span role="status" aria-label="Opening the cafe" className="cafe-invite h-16 w-16 rounded-full border-4" style={{ background: MC.gold, borderColor: MC_BLOCKS.morning }} />
          )}
        </div>
      )}
    </div>
  )
}

interface CafeProps {
  view: CafeView
  random: () => number
  crew: ReturnType<typeof useFamily>['children']
  playerId: string | null
  onPlayer: (id: string) => void
  chef: ChefId
  onChef: (id: ChefId) => void
  owned: number
  onOwned: (count: number) => void
}

function Cafe({ view, random, crew, playerId, onPlayer, chef, onChef, owned, onOwned }: CafeProps) {
  const { soundEnabled } = useAppSettings()
  const [unlocks, setUnlocks] = usePersistentState<UnlockRecord>('st_cafe_unlocks', {})
  const [present, setPresent] = useState<'none' | 'wrapped' | 'open'>('none')

  const soundRef = useRef(soundEnabled)
  soundRef.current = soundEnabled
  const finish = useRef<(mode: GameMode) => void>(() => {})
  finish.current = (mode) => {
    if (playerId) setUnlocks((all) => unlockAfterShift(all, playerId, mode))
    if (owned < DECOR.length) {
      view.showGift()
      setPresent('wrapped')
    }
  }

  const game = useMemo(() => {
    const hooks: GameHooks = {
      say: (text) => void speak(text, { enabled: soundRef.current }),
      sound: (cue) => CBSound.play(cue),
      onFinish: (mode) => finish.current(mode),
    }
    return new CafeGame(view, hooks, random)
  }, [random, view])
  const state = useSyncExternalStore(game.subscribe, game.getState)

  // Leaving mid-shift, or switching child, clears the room.
  useEffect(() => () => game.home(), [game])

  const shown = useRef(owned)
  shown.current = owned
  useEffect(() => view.setDecor(shown.current), [view])

  const [idle, setIdle] = useState(false)
  const [taps, setTaps] = useState(0)
  useEffect(() => {
    setIdle(false)
    const timer = window.setTimeout(() => setIdle(true), HINT_MS)
    return () => clearTimeout(timer)
  }, [state, taps])
  const hint = idle ? hintFor(state) : null

  const start = useCallback(
    (mode: GameMode) => {
      primeSpeech({ enabled: soundRef.current })
      setPresent('none')
      game.start(mode)
    },
    [game],
  )

  function openPresent() {
    CBSound.play('fanfare')
    setPresent('open')
    void view.openGift(owned)
    onOwned(owned + 1)
  }

  const isOpen = (mode: GameMode) => (playerId ? isUnlocked(unlocks, playerId, mode) : mode === 'match')

  return (
    <div className="pointer-events-none absolute inset-0 [&_button]:pointer-events-auto" onPointerDownCapture={() => setTaps((n) => n + 1)}>
      <p aria-live="polite" className="sr-only">
        {state.news}
      </p>
      {!state.bench && !state.till && (
        <>
          <Tickle name="cat" onTap={() => view.tickle('cat')} />
          <Tickle name="chef" onTap={() => view.tickle('chef')} />
        </>
      )}

      {state.phase === 'home' && (
        <HomeHud crew={crew} playerId={playerId} onPlayer={onPlayer} chef={chef} onChef={onChef} isOpen={isOpen} onStart={start} />
      )}

      {state.phase === 'shift' && (
        <>
          {!state.bench && !state.till && <ShiftHud game={game} state={state} hint={hint} />}
          {state.bench && <BenchHud game={game} state={state} bench={state.bench} hint={hint} />}
          {state.till && <TillPanel game={game} till={state.till} />}
          <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
            {state.bench ? (
              <RoundButton label="Back to the cafe" onClick={() => game.leaveBench()}>
                ⬅️
              </RoundButton>
            ) : (
              <RoundButton label="Stop playing" onClick={() => game.home()}>
                🏠
              </RoundButton>
            )}
            <Progress served={state.served} />
          </div>
        </>
      )}

      {state.phase === 'party' && (
        <>
          <CBConfetti />
          {present === 'wrapped' ? (
            <Pin name="gift">
              <button type="button" aria-label="Open the present" onClick={openPresent} className="cafe-hot absolute -left-16 -top-20 h-32 w-32 rounded-xl" />
            </Pin>
          ) : (
            <div className="absolute inset-x-3 bottom-6 flex justify-center gap-6">
              <RoundButton label="Back to the start" onClick={() => game.home()}>
                🏠
              </RoundButton>
              <button type="button" aria-label="Play again" onClick={() => start(state.mode)} className="cafe-invite flex h-20 w-20 items-center justify-center rounded-full border-2 border-mc-ink bg-mc-gold text-4xl">
                <span aria-hidden>▶</span>
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function Tickle({ name, onTap }: { name: 'cat' | 'chef'; onTap: () => void }) {
  return (
    <Pin name={name}>
      <button type="button" aria-label={name === 'cat' ? 'Pat the cat' : 'Wave to the chef'} onClick={onTap} className="cafe-hot absolute -left-6 -top-6 h-12 w-12 rounded-full" />
    </Pin>
  )
}
