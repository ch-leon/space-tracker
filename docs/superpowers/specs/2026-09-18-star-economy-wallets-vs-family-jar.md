# Star economy: per-child wallets vs family jar

**Date:** 2026-09-18
**Status:** Accepted
**Decision owner:** Leon (Product Manager)
**Ticket:** PP-10

## Decision

**Option A — Per-child wallets** is **Accepted** for Space Tracker v1 star-economy framing.

**Option B — Honest family jar** is **rejected for v1** (see reject reason below).

## Implementation notes (2026-12-25)

The Shop moved to wallets first. Goals and creature care now follow. Choices this record left open:

- **Old shared balance.** Settled once per family: a hero who had pledged more than they earned
  has the shortfall cleared, then whatever the bank held beyond the wallets is shared equally,
  rounded up. No wallet shrinks.
- **Streak bonuses.** The whole crew earns a streak, so its bonus is shared equally, rounded up.
- **Quest edits.** Editing or deleting a quest leaves stars already earned from it unchanged.
- **Unlocks.** Each hero buys their own. A purchase with no recorded payer counts for everyone.

## Context

Space Tracker’s PRD and kid-facing copy assume “my stars” — a child earns credit for their
work and spends on treats they chose. The 2026-07-15 design review flagged a product
integrity gap: Shop and Creature care debit a single communal balance with no spend
attribution, so siblings cannot tell who paid and the ledger feels unfair.

Today the app implements one family-wide pool: `useStars` exposes one earned/spent/available
totals tuple for the household, and star spends are not consistently attributed to the acting
child in UI or copy. Family goals (when built) need explicit contribution visibility; Climb
and other award surfaces must not accidentally reinforce a shared jar when kids expect
personal wallets.

Leon recorded **Option A** on 2026-09-18. This document captures the decision only;
implementation is out of scope for PP-10.

## Alternatives considered

### Option A — Per-child wallets (Accepted)

Each **child profile** has a **derived** wallet balance scoped to that child:

`walletBalance(child) = starsEarnedBy(child) − starsSpentBy(child)`

- Earn paths (task completions, Focus/Days bonuses, future Climb awards) credit the acting
  child’s wallet.
- Spend paths (Star Shop, Creature care) debit the **acting** child’s wallet.
- UI copy and confirmations say “my stars” / show **who paid**.
- Family goals (later) take **explicit pledges** from personal wallets with per-hero
  attribution on the goal panel (aligned with the family-goals design direction).

**Why accepted:** Matches PRD kid stories, design-review follow-up #1, and the mental model
of reward apps kids already know — personal effort, personal spend, without silent cross-
sibling drains.

### Option B — Honest family jar (Rejected for v1)

One shared family balance remains the only spendable pool; every spend reduces the same
number; UI never implies private ownership; attribution is history-only, not a wallet.

**Reject reason for v1:** Requires trust-building copy, parental governance, and conflict-
avoidance UX so one sibling’s purchase does not feel like theft from another’s effort.
That is a valid product, but it fights the PRD’s “spend **my** stars” language and the
current accidental communal bank without delivering the honesty benefits yet. Option B is
deferred, not banned forever — it would need explicit reframing of Shop, goals, and kid
copy end-to-end.

## Consequences (product framing — not implemented in PP-10)

### Star Shop

- Purchases debit the **active child’s** wallet, not an anonymous family total.
- Afford / can’t-afford states reflect **that child’s** balance.
- Confirm copy names the payer (“You’ll spend **your** ★12”).

### Creature spend

- Care actions that cost stars (feed, clean, train, etc.) draw from the **acting child’s**
  wallet when the child initiates care.
- Shared-companion edge cases (one creature, many heroes) still attribute spend to the hero
  who tapped, unless a later spec defines parent-gated family spends.

### Family goals (future)

- Pledges move stars from a **named child wallet** into a goal pool; goal UI shows who
  contributed what (per existing family-goals design intent).
- Competing uses of stars (treats vs goals vs creature) become legible per child.

### Climb (future star awards)

- Climb-related star grants credit the **child who earned the climb progress** (or the
  active profile in context), not an undifferentiated family bank.
- Family-level climb *visualization* (one rocket for the household) may remain; the economy
  still records per-child wallets underneath.

## Non-goals (this decision ticket)

- No schema, RLS, API, or UI implementation of wallets or attribution.
- No family-goals or purchase-history surfaces.
- No hybrid “both jar and wallets” model.
- No Supabase, hosting, deployment, or secrets work.

## Implementation is a follow-on ticket

**Per-child wallets and spend attribution are not implemented by accepting this record.**

A separate Feature Work Item will implement ledger attribution, derived per-child balances,
Shop/Creature spend rules, goal pledging hooks, and Climb award routing — after this
decision is merged. Until then, the communal bank behaviour in production remains unchanged;
this spec is the authoritative framing for that follow-on work.

## Approval

- **Decision:** Option A — Per-child wallets — **Accepted**
- **Owner:** Leon
- **Date:** 2026-09-18
