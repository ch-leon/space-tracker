import { useState } from 'react'
import { useStars } from '../../hooks/useStars'
import { useFamily } from '../../contexts/FamilyContext'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { useStarLedger } from '../../contexts/StarLedgerContext'
import { hashStr } from '../../lib/hash'
import { CBSound } from '../../lib/audio'
import { CB, CBBurst, CBCaption, CBDots, cbPanel } from '../../design-system'
import { CrewFilter } from '../quests/CrewFilter'
import { CATEGORY_LABEL, CATEGORY_ORDER, CB_REWARDS } from './rewards'
import type { Reward } from '../../types'

const CARD_COLORS = [CB.yellow, CB.pink, CB.green, CB.blue]
const CATEGORY_COLOR: Record<Reward['category'], string> = { TREAT: CB.yellow, UNLOCK: CB.green, BIG: CB.pink }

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
          <CBCaption color={CB.yellow} rot={-2}>
            ★ STAR SHOP
          </CBCaption>
          <h1 className="font-display text-5xl uppercase leading-[0.9] text-cb-ink">
            SPEND YOUR <span className="text-cb-red">STARS!</span>
          </h1>
          <div className="mt-4">
            <CrewFilter crew={crew} filterChild={filterChild} onSelect={setFilterChild} />
          </div>
        </div>
        <div
          className="relative flex items-center gap-3 overflow-hidden px-5 py-3"
          style={{ background: CB.blue, border: `4px solid ${CB.ink}`, boxShadow: `5px 5px 0 0 ${CB.ink}` }}
        >
          <CBDots color={CB.paperHi} size={11} opacity={0.18} />
          <div className="relative text-4xl">⭐</div>
          <div className="relative">
            <div className="font-display text-sm tracking-wide text-white">
              {acting ? `${acting.name.toUpperCase()}'S STARS` : 'PICK A HERO'}
            </div>
            <div className="font-display text-4xl leading-[0.9] text-white" style={{ textShadow: `3px 3px 0 ${CB.ink}` }}>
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
              <div className="h-1 flex-1 bg-cb-ink" />
            </div>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {rewards.map((reward, i) => {
                const boughtCount = purchases.filter((p) => p.refId === reward.id).length
                const owned = Boolean(reward.oneTime) && boughtCount > 0
                const afford = Boolean(acting) && reward.cost <= wallet
                const color = CARD_COLORS[(ci + i) % CARD_COLORS.length]
                const rot = ((hashStr(reward.id) % 100) / 100 - 0.5) * 1.6

                return (
                  <div
                    key={reward.id}
                    className="cb-interactive cb-pop cb-lift overflow-visible"
                    style={{ ...cbPanel(), transform: `rotate(${rot}deg)`, opacity: owned ? 0.85 : 1 }}
                  >
                    <div className="absolute inset-0 overflow-hidden">
                      <CBDots color={color} size={12} opacity={0.16} />
                    </div>
                    <div className="absolute -right-2.5 -top-3 z-10">
                      <CBBurst size={62} fill={afford ? CB.yellow : CB.paper} text={`★${reward.cost}`} textColor={CB.ink} rot={12} fontSize={15} />
                    </div>

                    <div className="relative flex min-h-[180px] flex-col gap-2.5 px-4 pb-4 pt-5">
                      <div
                        className="flex h-[62px] w-[62px] items-center justify-center rounded-full border-[3.5px] border-cb-ink bg-cb-paper-hi text-3xl"
                        style={{ boxShadow: `2px 2px 0 0 ${CB.ink}` }}
                      >
                        {reward.icon}
                      </div>
                      <h3 className="font-display text-2xl uppercase leading-[0.95] text-cb-ink">{reward.title}</h3>
                      <p className="font-body text-xs font-bold leading-tight text-cb-mute">{reward.description}</p>

                      <div className="mt-auto pt-1.5">
                        {owned ? (
                          <div className="font-display text-lg tracking-wide text-cb-green">✓ UNLOCKED!</div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => buy(reward)}
                            onAnimationEnd={() => setDenied((d) => (d === reward.id ? null : d))}
                            className={`w-full border-[3.5px] border-cb-ink py-3 font-display text-lg tracking-wide cb-raise ${
                              denied === reward.id ? 'animate-[cb-shake_0.4s]' : ''
                            }`}
                            style={{
                              background: afford ? (confirming === reward.id ? CB.yellow : CB.red) : CB.paper,
                              color: afford ? (confirming === reward.id ? CB.ink : CB.paperHi) : CB.mute,
                              boxShadow: afford ? `3px 3px 0 0 ${CB.ink}` : 'none',
                              textShadow: afford && confirming !== reward.id ? `1.5px 1.5px 0 ${CB.ink}` : 'none',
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
                          <div className="mt-1.5 text-center font-body text-xs font-bold text-cb-mute">redeemed {boughtCount}×</div>
                        )}
                      </div>
                    </div>

                    {justBought === reward.id && (
                      <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                        <CBBurst size={130} fill={CB.red} text="YES!!" rot={-8} fontSize={30} slap />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}

      <div className="mt-2 flex items-center gap-3 px-5 py-4" style={cbPanel({ background: CB.paperHi })}>
        <span className="text-2xl">💡</span>
        <span className="font-body text-sm font-bold text-cb-mute">
          Stars come from clearing quest panels, finishing focus missions, and winning the Days game. Keep earning!
        </span>
      </div>
    </div>
  )
}
