import { useState } from 'react'
import { useFamily } from '../../contexts/FamilyContext'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { MC, CBCaption, CBCrewDot, mcPanel } from '../../design-system'
import { dowOf, todayIso } from '../../lib/date'
import { earnedForChildOnDay } from '../../lib/stars'
import { ActivityModal } from '../activity-modal/ActivityModal'
import { HeroEditorModal } from './HeroEditorModal'
import { ReadingLevels } from './ReadingLevels'
import { resolveStickerSet, STICKER_SETS } from '../days/dayStickers'
import { DAYS, type Activity, type Child, type DayOfWeek, type MiniAppId, type TimeBlock } from '../../types'

type Tab = 'heroes' | 'activities' | 'miniapps'
const TABS: { id: Tab; label: string }[] = [
  { id: 'heroes', label: 'HEROES' },
  { id: 'activities', label: 'ACTIVITIES' },
  { id: 'miniapps', label: 'MINI-APPS' },
]

const MINI_APP_LABELS: Record<MiniAppId, string> = {
  quests: '🚀 Quests',
  focus: '⏱️ Focus',
  days: '🗓️ Days',
  creature: '🐾 Creature',
  cafe: '🍔 Cafe',
  read: '📖 Read',
  spell: '🪄 Spell',
}

const BLOCK_LABELS: Record<TimeBlock, string> = { MORNING: 'Morning', AFTERNOON: 'Afternoon', BEDTIME: 'Bedtime' }

/** "Every day", "Weekdays", "Weekends", or the days in week order. */
function daysLabel(days: DayOfWeek[]): string {
  const inOrder = DAYS.filter((d) => days.includes(d))
  const key = inOrder.join(', ')
  if (inOrder.length === 7) return 'Every day'
  if (key === 'Mon, Tue, Wed, Thu, Fri') return 'Weekdays'
  if (key === 'Sat, Sun') return 'Weekends'
  return key
}

export function FamilyHqPage() {
  const { children: crew, activities, completions, addChild, updateChild, removeChild, saveActivity, deleteActivity } =
    useFamily()
  const { parentMode, enabledMiniApps, toggleMiniApp, stickerSeason, setStickerSeason } = useAppSettings()
  const [tab, setTab] = useState<Tab>('heroes')
  const autoSet = resolveStickerSet('auto')

  const [heroModal, setHeroModal] = useState<{ open: boolean; editing?: Child }>({ open: false })
  const [activityModal, setActivityModal] = useState<{ open: boolean; editing?: Activity }>({ open: false })

  const today = dowOf()
  const date = todayIso()

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Family HQ">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-xl border-2 border-mc-ink min-h-11 px-3 font-display text-xs sm:text-sm ${tab === t.id ? 'bg-mc-gold' : 'bg-mc-paper-hi cb-raise'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!parentMode && (
        <p className="mb-4 font-body text-sm font-bold text-mc-mute">🔒 Ask a parent to unlock editing.</p>
      )}

      {tab === 'heroes' && (
        <div>
          {crew.length === 0 && <p className="font-body text-sm text-mc-mute">No heroes yet.</p>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {crew.map((c) => (
              <div key={c.id} style={mcPanel({ padding: 16, background: MC.paperHi })}>
                <div className="flex items-center gap-3">
                  <CBCrewDot child={c} size={48} />
                  <div>
                    <p className="font-display text-lg">{c.name}</p>
                    <p className="font-body text-xs text-mc-mute">
                      {activities.filter((a) => a.assignees.includes(c.id)).length} quests · ★
                      {earnedForChildOnDay(activities, completions, c.id, date, today)} today
                    </p>
                  </div>
                </div>
                {parentMode && (
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setHeroModal({ open: true, editing: c })}
                      className="rounded-xl border-2 border-mc-ink bg-mc-paper-hi min-h-11 px-3 font-display text-xs"
                    >
                      ✎ EDIT
                    </button>
                    <button
                      type="button"
                      disabled={crew.length <= 1}
                      title={crew.length <= 1 ? "Can't remove the last hero" : undefined}
                      onClick={() => {
                        if (window.confirm(`Remove ${c.name}?`)) removeChild(c.id)
                      }}
                      className="rounded-xl border-2 border-mc-ink bg-mc-paper-hi min-h-11 px-3 font-display text-xs text-mc-night disabled:opacity-40"
                    >
                      ✕ REMOVE
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
          {parentMode && (
            <button
              type="button"
              onClick={() => setHeroModal({ open: true, editing: undefined })}
              className="mt-4 rounded-xl border-2 border-dashed border-mc-ink px-4 py-2 font-display"
            >
              + NEW HERO
            </button>
          )}
        </div>
      )}

      {tab === 'activities' && (
        <div>
          <div className="overflow-x-auto" style={mcPanel({ background: MC.paperHi })}>
            <table className="w-full min-w-[640px] border-collapse font-body text-sm">
              <thead>
                <tr className="border-b-2 border-mc-ink text-left">
                  <th className="p-2">Name</th>
                  <th className="p-2">When</th>
                  <th className="p-2">Type</th>
                  <th className="p-2">Reward</th>
                  <th className="p-2">Who</th>
                  {parentMode && <th className="p-2">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {activities.map((a) => (
                  <tr key={a.id} className="border-b border-mc-ink/20">
                    <td className="p-2">
                      {a.icon} {a.title}
                    </td>
                    <td className="p-2">
                      {BLOCK_LABELS[a.timeBlock]}
                      <span className="block text-xs text-mc-mute">{daysLabel(a.days)}</span>
                    </td>
                    <td className="p-2">{a.type === 'TASK' ? 'Quest' : 'Event'}</td>
                    <td className="p-2">{a.type === 'TASK' ? `★${a.stars}` : a.time}</td>
                    <td className="p-2">
                      <div className="flex -space-x-2">
                        {crew
                          .filter((c) => a.assignees.includes(c.id))
                          .map((c) => (
                            <CBCrewDot key={c.id} child={c} size={24} />
                          ))}
                      </div>
                    </td>
                    {parentMode && (
                      <td className="p-2">
                        <div className="flex gap-1">
                          <button
                            type="button"
                            title="Edit"
                            onClick={() => setActivityModal({ open: true, editing: a })}
                            className="rounded-xl border-2 border-mc-ink bg-mc-paper-hi h-11 w-11"
                          >
                            ✎
                          </button>
                          <button
                            type="button"
                            title="Delete"
                            onClick={() => {
                              if (window.confirm(`Delete "${a.title}"? This can't be undone.`)) deleteActivity(a.id)
                            }}
                            className="rounded-xl border-2 border-mc-ink bg-mc-paper-hi h-11 w-11 text-mc-night"
                          >
                            ✕
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {parentMode && (
            <button
              type="button"
              onClick={() => setActivityModal({ open: true, editing: undefined })}
              className="mt-4 rounded-xl border-2 border-dashed border-mc-ink px-4 py-2 font-display"
            >
              + NEW ACTIVITY
            </button>
          )}
        </div>
      )}

      {tab === 'miniapps' && (
        <div className="flex flex-col gap-2">
          {(Object.keys(MINI_APP_LABELS) as MiniAppId[]).map((id) => {
            const enabled = enabledMiniApps.includes(id)
            const isLastEnabled = enabled && enabledMiniApps.length <= 1
            return (
              <button
                key={id}
                type="button"
                disabled={!parentMode || isLastEnabled}
                title={isLastEnabled ? "Can't disable the last mini-app" : undefined}
                aria-pressed={enabled}
                onClick={() => toggleMiniApp(id)}
                className={`flex items-center justify-between rounded-xl border-2 border-mc-ink px-4 py-3 font-display disabled:opacity-40 ${enabled ? 'bg-mc-gold' : 'bg-mc-paper-hi'}`}
              >
                <span>{MINI_APP_LABELS[id]}</span>
                <span>{enabled ? 'ON' : 'OFF'}</span>
              </button>
            )
          })}

          <div className="mt-4">
            <CBCaption rot={-1}>DAYS STICKERS</CBCaption>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Days stickers">
            <button
              type="button"
              disabled={!parentMode}
              aria-pressed={stickerSeason === 'auto'}
              onClick={() => setStickerSeason('auto')}
              className={`rounded-xl border-2 border-mc-ink px-4 py-3 font-display disabled:opacity-40 ${stickerSeason === 'auto' ? 'bg-mc-gold' : 'bg-mc-paper-hi'}`}
            >
              AUTO · {autoSet.emoji} {autoSet.label}
            </button>
            {STICKER_SETS.map((set) => (
              <button
                key={set.id}
                type="button"
                disabled={!parentMode}
                aria-pressed={stickerSeason === set.id}
                onClick={() => setStickerSeason(set.id)}
                className={`rounded-xl border-2 border-mc-ink px-4 py-3 font-display disabled:opacity-40 ${stickerSeason === set.id ? 'bg-mc-gold' : 'bg-mc-paper-hi'}`}
              >
                {set.emoji} {set.label}
              </button>
            ))}
          </div>

          <ReadingLevels />
        </div>
      )}

      <HeroEditorModal
        open={heroModal.open}
        initial={heroModal.editing}
        onClose={() => setHeroModal({ open: false })}
        onSave={(input) => {
          if (heroModal.editing) updateChild(heroModal.editing.id, input)
          else addChild(input)
        }}
      />

      <ActivityModal
        open={activityModal.open}
        initial={activityModal.editing}
        crew={crew}
        onClose={() => setActivityModal({ open: false })}
        onSave={saveActivity}
        onDelete={deleteActivity}
      />

    </div>
  )
}
