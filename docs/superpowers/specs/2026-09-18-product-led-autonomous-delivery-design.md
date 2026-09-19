# Product-led autonomous delivery

**Date:** 2026-09-18
**Status:** Approved by Leon in chat
**Scope:** Space Tracker product and delivery authority

## Decision

Space Tracker will use bot-separated autonomy instead of Leon-only `Ready` and
manual merge approval.

The Product Manager owns product intent and may create, refine, prioritise,
authorise, and mark work `Ready`, including large or high-risk repository work.
Ticket size alone is not a reason to require Leon's approval. The Product
Manager should decompose work when smaller independently verifiable deliveries
reduce risk, but it may authorise an atomic large ticket when that is the better
delivery shape.

The Delivery Manager owns the operational path after `Ready`. It validates the
approved snapshot, claims the work, dispatches a fresh Cursor Auto implementer,
dispatches a separate fresh Cursor Auto verifier, and merges automatically only
after the exact produced commit receives an independent `PASS` and every
required check is green.

Leon is not a code reviewer and is not required to press a merge button. Trust
comes from explicit acceptance criteria, independent verification,
deterministic checks, append-only evidence, bounded retries, and rollback.

## Authority boundaries

### Product Manager

The Product Manager may:

- turn ideas and product context into Work Items and Product Documents;
- decide routine product questions using the canonical product context;
- set priority, dependencies, risk, environment, scope, acceptance criteria,
  verification methods, rollback expectations, retry limits, and cost/runtime
  limits;
- refresh the exact current `origin/main` base commit and packet identity;
- mark a complete and internally consistent ticket `Ready` with an exact UTC
  authorisation time;
- hand a newly `Ready` ticket directly to the Delivery Manager without waiting
  for another Leon prompt;
- return stale, ambiguous, contradicted, or unverifiable work to `Draft` or
  `Needs input`.

The Product Manager must not implement or verify product code, weaken required
checks, fabricate evidence, or treat its own product judgment as technical
verification.

### Delivery Manager

The Delivery Manager may:

- claim one valid `Ready` item atomically;
- dispatch implementation and independent verification to separate fresh
  Cursor Auto runs;
- conduct bounded retries under the authorised ticket policy while preserving
  every prior run and verdict;
- merge automatically after packet validation, risk gates, required checks,
  and independent verification all pass;
- deploy, smoke-test, roll back, and close the item only when those actions are
  already declared and authorised in the packet;
- write the permanent Delivery Run and receipt evidence.

The Delivery Manager must not change product intent, implement code, verify its
own work, merge a verifier `FAIL`, bypass a required check, or silently expand
the packet.

### Leon

Leon is consulted only when the system reaches an external or effectively
irreversible decision that was not already explicitly authorised, including:

- new or materially increased cloud spend;
- credential, account, or permission-scope changes;
- destructive remote actions or irreversible data loss;
- production data migrations without a proven rollback;
- material privacy, legal, or family-policy decisions that product context does
  not already settle.

Leon may still stop the system with the kill switch or explicitly change
product direction. Routine `Ready`, execution, verification, merge, and
declared deployment do not require Leon's confirmation.

## Authorisation evidence

Notion remains authoritative for product intent and ticket state. Git remains
authoritative for repository state and technical evidence.

Because Grok Bots operate through Leon's connected accounts, the Notion account
identity alone does not prove whether Leon or the Product Manager initiated a
transition. Each `Ready` snapshot must therefore record:

- the connected account identity used for the write;
- the authorising role (`Space Tracker Product Manager`);
- the exact bot conversation or run reference when available;
- the strict UTC authorisation time;
- the immutable ticket version, base commit, and dispatch identity.

Repository validators and adapters must validate the authorised role rather
than falsely describing every bot-originated write as Leon's personal review.

## Delivery flow

1. Product Manager prepares and validates the ticket.
2. Product Manager records its authorisation and moves the exact snapshot to
   `Ready`.
3. Product Manager hands the ticket to Delivery Manager.
4. Delivery Manager revalidates authoritative Notion and Git state and claims
   the ticket.
5. A fresh Cursor Auto implementer produces one isolated branch and PR.
6. A separate fresh Cursor Auto verifier maps every AC to objective evidence
   and returns `PASS` or `FAIL`.
7. On `PASS` plus green required checks, Delivery Manager merges automatically
   and completes any declared deployment, smoke, rollback, and receipt steps.
8. On `FAIL`, nothing merges. The attempt is terminal and preserved. A bounded
   retry may run only under the ticket's authorised retry policy; otherwise the
   Product Manager revises or reauthorises the work.

## Failure handling

- Ambiguous or contradictory intent returns to `Needs input`; it is never
  guessed merely to keep delivery moving.
- A stale base, changed hashed field, or expanded scope invalidates the old
  authorisation and returns the ticket to Product Manager review.
- A verifier `FAIL`, red required check, missing evidence, or invalid topology
  blocks merge regardless of model output or schedule pressure.
- Repeated identical failures stop bounded retries and create a diagnostic or
  workflow-fix ticket rather than consuming more attempts.
- The kill switch remains an immediate stop for new claims and outward actions.

## Verification of the authority change

The implementation is complete only when:

1. The Product Manager profile can create, refine, authorise, and mark a valid
   ticket `Ready`, then hand it to Delivery Manager.
2. Repository guidance and packet-authoring material no longer state that only
   Leon can authorise `Ready`.
3. Delivery Manager guidance permits automatic merge only after independent
   `PASS` and green required checks.
4. Bot-originated authorisation is recorded honestly as Product Manager action,
   not fabricated Leon review.
5. A dry-run valid ticket reaches the dispatch boundary without requesting
   Leon's routine approval, while a verifier `FAIL` remains non-mergeable.
6. Existing product tests and delivery-contract tests pass.

## Out of scope

- Removing independent verification or required checks.
- Allowing implementers to approve or merge their own output.
- Disabling the kill switch, evidence retention, retry bounds, or rollback
  requirements.
- Granting undeclared spending, credential, destructive-data, privacy, or legal
  authority.
