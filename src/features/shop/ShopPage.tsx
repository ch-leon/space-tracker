import { useState } from 'react'
import { useStars } from '../../hooks/useStars'
import { useFamily } from '../../contexts/FamilyContext'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { useStarLedger } from '../../contexts/StarLedgerContext'
import { CBSound } from '../../lib/audio'
import { MC, MC_BLOCKS, CBBurst, CBCaption, CBDots, mcPanel } from '../../design-system'
import { CrewFilter } from '../quests/CrewFilter'
import { CATEGORY_LABEL, CATEGORY_ORDER, CB_REWARDS } from './rewards'
import type { Reward } from '../../types'

const CARD_COLORS = [MC.gold, MC.warm, MC_BLOCKS.afternoon, MC.core]
const CATEGORY_COLOR: Record<Reward['category'], string> = { TREAT: MC.gold, UNLOCK: MC_BLOCKS.afternoon, BIG: MC.warm }

export function ShopPage() {
  const stars = useStars()
  const { children: crew } = useFamily()
  const { filterChild, setFilterChild } = useAppSettings()
  const { purchases, addPurchase } = useStarLedger()
  const [justBought, setJustBought] = useState<string | null>(null)
  const [denied, setDenied] = useState<string | null>(null)
  // Two-tap redeem: first tap names the payer, second tap spends that child's wallet.
  const [confirming, setConfirming] = useState<string | null>(null)
  const acting = filterChild ? crew.find((child) => child.id === filterChild) : undefined
  const wallet = acting ? stars.walletBalance(acting.id) : 0

  function buy(reward: Reward) {
    const alreadyOwned = reward.oneTime && purchases.some((p) => p.refId === reward.id)
    if (alreadyOwned || !acting) return
    const balance = stars.walletBalance(acting.id)
    if (balance >= reward.cost && confirming !== reward.id) {
      CBSound.play('pop')
      setConfirming(reward.id)
      setTimeout(() => setConfirming((c) => (c === reward.id ? null : c)), 3000)
      return
    }
    setConfirming(null)
    if (balance < reward.cost) {
      CBSound.play('nope')
      setDenied(reward.id)
      return
    }
    CBSound.play('coin')
    addPurchase(reward.id, reward.cost, acting.id)
    setJustBought(reward.id)
    setTimeout(() => setJustBought((b) => (b === reward.id ? null : b)), 900)
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-6">
        <div>
          <CBCaption color={MC.gold} rot={-2}>
            ★ STAR SHOP
          </CBCaption>
          <h1 className="mt-3 font-display text-2xl uppercase leading-snug text-mc-ink sm:text-4xl">
            SPEND YOUR <span className="text-mc-night">STARS!</span>
          </h1>
          <div className="mt-4">
            <CrewFilter crew={crew} filterChild={filterChild} onSelect={setFilterChild} />
          </div>
        </div>
        <div
          className="relative flex items-center gap-3 overflow-hidden px-5 py-3"
          style={{ background: MC.core, border: `2px solid ${MC.ink}`, boxShadow: `0 4px 12px rgba(26, 35, 50, 0.12)` }}
        >
          <CBDots color={MC.paperHi} size={11} opacity={0.18} />
          <div className="relative text-4xl">⭐</div>
          <div className="relative">
            <div className="font-display text-sm tracking-wide text-white">
              {acting ? `${acting.name.toUpperCase()}'S STARS` : 'PICK A HERO'}
            </div>
            <div className="font-display text-4xl leading-[0.9] text-white" style={{ textShadow: 'none' }}>
              {wallet}
            </div>
            <div className="font-body text-xs font-bold text-white/85">
              {acting ? `${stars.spentBy(acting.id)} spent so far` : 'Choose who is spending'}
            </div>
          </div>
        </div>
      </div>

      {CATEGORY_ORDER.map((category, ci) => {
        const rewards = CB_REWARDS.filter((r) => r.category === category)
        return (
          <section key={category} className="mb-9">
            <div className="mb-4 flex items-center gap-4">
              <CBCaption color={CATEGORY_COLOR[category]} rot={-2}>
                {CATEGORY_LABEL[category]}
              </CBCaption>
              <div className="h-1 flex-1 bg-mc-ink" />
            </div>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {rewards.map((reward, i) => {
                const boughtCount = purchases.filter((p) => p.refId === reward.id).length
                const owned = Boolean(reward.oneTime) && boughtCount > 0
                const afford = Boolean(acting) && reward.cost <= wallet
                const color = CARD_COLORS[(ci + i) % CARD_COLORS.length]
                return (
                  <div
                    key={reward.id}
                    className="cb-interactive cb-pop cb-lift overflow-visible"
                    style={{ ...mcPanel(), opacity: owned ? 0.85 : 1 }}
                  >
                    <div className="absolute inset-0 overflow-hidden">
                      <CBDots color={color} size={12} opacity={0.16} />
                    </div>
                    <div className="absolute -right-2.5 -top-3 z-10">
                      <CBBurst size={62} fill={afford ? MC.gold : MC.paper} text={`★${reward.cost}`} textColor={MC.ink} rot={12} fontSize={15} />
                    </div>

                    <div className="relative flex min-h-[180px] flex-col gap-2.5 px-4 pb-4 pt-5">
                      <div
                        className="flex h-[62px] w-[62px] items-center justify-center rounded-full border-2 border-mc-ink bg-mc-paper-hi text-3xl"
                        style={{ boxShadow: `0 4px 12px rgba(26, 35, 50, 0.12)` }}
                      >
                        {reward.icon}
                      </div>
                      <h3 className="font-display text-lg uppercase leading-snug text-mc-ink">{reward.title}</h3>
                      <p className="font-body text-xs font-bold leading-tight text-mc-mute">{reward.description}</p>

                      <div className="mt-auto pt-1.5">
                        {owned ? (
                          <div className="font-display text-lg tracking-wide text-mc-ink">✓ UNLOCKED!</div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => buy(reward)}
                            onAnimationEnd={() => setDenied((d) => (d === reward.id ? null : d))}
                            className={`w-full rounded-xl border-2 border-mc-ink py-3 font-display text-lg tracking-wide cb-raise ${
                              denied === reward.id ? 'animate-[cb-shake_0.4s]' : ''
                            }`}
                            style={{
                              background: afford ? (confirming === reward.id ? MC.gold : MC.night) : MC.paper,
                              color: afford ? (confirming === reward.id ? MC.ink : MC.paperHi) : MC.mute,
                              boxShadow: afford ? `0 4px 12px rgba(26, 35, 50, 0.12)` : 'none',
                            }}
                          >
                            {!acting
                              ? 'PICK A HERO'
                              : afford
                                ? confirming === reward.id
                                  ? `YOU'LL SPEND ${acting.name.toUpperCase()}'S ★${reward.cost}`
                                  : 'REDEEM!'
                                : `NEED ★${reward.cost - wallet}`}
                          </button>
                        )}
                        {!reward.oneTime && boughtCount > 0 && (
                          <div className="mt-1.5 text-center font-body text-xs font-bold text-mc-mute">redeemed {boughtCount}×</div>
                        )}
                      </div>
                    </div>

                    {justBought === reward.id && (
                      <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                        <CBBurst size={130} fill={MC.night} text="YES!!" rot={-8} fontSize={30} slap />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}

      <div className="mt-2 flex items-center gap-3 px-5 py-4" style={mcPanel({ background: MC.paperHi })}>
        <span className="text-2xl">💡</span>
        <span className="font-body text-sm font-bold text-mc-mute">
          Stars come from clearing quest panels, finishing focus missions, and winning the Days game. Keep earning!
        </span>
      </div>
    </div>
  )
}
