# Star Economy: Per-Child Wallets vs Family Jar — Decision Record

**Date:** 2026-09-18  
**Status:** Accepted  
**Decision Owner:** Leon (Product Manager)  
**Ticket:** PP-10

## Decision

**Option A — Per-Child Wallets** is accepted for Space Tracker v1.

**Option B — Honest Family Jar** is rejected for v1 framing.

## Context

Space Tracker's star economy currently presents all earned stars as a single communal pool
shared by the whole family — "one shared jar". However, this framing creates a tension:

- Kids naturally want to know and compare their individual contributions ("I earned more
  stars today than my sibling").
- A purely honest family-jar model requires kids to understand that spending by any child
  affects the whole family's balance, which adds complexity to the UI and the mental model,
  especially for younger children.
- The current codebase already makes no distinction: the `useStars` hook returns one set of
  totals (`totalStarsEarned`, `totalStarsSpent`, `availableStars`) for the family, and there
  are no per-child balance tables.

## Alternatives Considered

### Option A: Per-Child Wallets (Accepted)

Each child has their own ledger of earned stars. When a child completes a task, they earn
stars into their personal wallet. When a child spends stars (in the Star Shop or on creature
care), the stars come out of their wallet.

**Pros:**
- Kids see clear personal achievement ("I earned 47 stars this week").
- Spending is unambiguous: my stars, my choice.
- No cross-family-member friction: one child's purchase doesn't visibly reduce another's
  balance.
- Simpler mental model for younger children.
- Aligns with common reward-tracking apps (chore trackers, habit systems).

**Cons:**
- Requires a per-child `balance` stored in the database (violates the "derived, never
  stored" invariant for now; see below).
- Family goals require explicit pledging mechanics — stars must move from personal wallets
  into a shared pool.
- No emergent "we all benefit if I work hard" mechanic in v1.
- Shopping UI must clarify "your stars" vs "shared stars" if family goals exist.

### Option B: Honest Family Jar (Rejected for v1)

All earned stars go into one genuinely shared pool. When anyone spends, the whole family's
balance goes down. Family goals are the *only* competing use of stars; individual purchases
from the Star Shop are presented as "family resources," and a parent gates big purchases
behind consent/confirmation.

**Pros:**
- Honors the architecture's "single shared jar" design and the "derived" balance rule.
- Creates emergent cooperation: "your purchase affects us all."
- No per-child tables or pledging mechanics needed in v1.
- Simpler database schema.

**Cons:**
- Requires careful, trust-building UI to avoid resentment ("Why did my sibling spend half
  our stars?").
- Younger children may struggle with the concept of shared responsibility.
- Risk of family conflict: one child's spending directly reduces other siblings' purchasing
  power.
- Less common in existing kid reward apps (most use per-child systems or per-child-contribution
  transparency).
- Requires strong parental governance UI to prevent disputes.

## Consequences for v1 Scope

### Acceptance of Option A implies:

1. **Per-child balance tables will be added** in the database schema (separate from the
   architecture's current "derived, never stored" economy for family-level totals).
   - The per-child wallet is *stored* (not derived).
   - The family-level balance may still be derived (earned − spent across all children).

2. **Star Shop and Creature Care spending** will debit from the child's personal wallet.

3. **Family Goals** require a new **pledging** mechanic: a child moves stars from their
   personal wallet into a shared goal pool. The goal's progress is the sum of all pledges.

4. **Purchase History** will show family-level shop redemptions (not per-child attribution,
   per the Family Goals spec).

5. **Creature Companion care** will draw from the child's personal wallet when applicable
   (e.g., feeding a shared companion; see the Mechanical Companions spec).

6. **Climb/rocket progress** visualizes the family's aggregate earned stars (not individual
   progress) — the shared "target" remains.

7. **Focus and Days bonus stars** will award into the child's personal wallet.

### Non-consequences:

- Family goals are *not* rejected; they are a follow-on ticket.
- Pledging is not implemented in v1; it is a follow-on ticket.
- The "derived, never stored" principle is *refined* (not violated): per-child balances are
  stored; family-level balances remain derived.

## Non-Goals (v1)

- Implementing per-child wallet UI and ledger tables. This is a separate follow-on ticket.
- Implementing family goal pledging or the Goals nav surface. Separate follow-on ticket.
- Per-child purchase history or per-child completion tracking beyond what the Completion
  table already provides.

## Implementation is a Follow-On Ticket

**The decision to accept Option A (per-child wallets) does not implement wallets in v1.**

This decision record establishes the framing and the schema implications. Implementation of
the wallet ledger, the pledging mechanic, and the refactored UI will be delivered as one or
more separate tickets after this decision is recorded.

The current codebase's "single shared jar" continues to work as-is; this decision is
forward-looking and informs the schema additions and UI refactors that will land in
later milestones.

## Decision Date & Approval

- **Approved by:** Leon (Product Manager)
- **Date:** 2026-09-18 (UTC)
- **Record maintained:** Git (`docs/superpowers/specs/2026-09-18-star-economy-wallets-vs-family-jar.md`)
