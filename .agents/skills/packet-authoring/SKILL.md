---
name: packet-authoring
description: Use when turning Space Tracker product intent into a complete, objectively verifiable, versionable work packet before authorization or dispatch.
---

# Packet authoring

## Purpose

Turn one Space Tracker idea or Work Item into a complete `Draft` packet that another agent can validate without guessing. Notion remains authoritative for product intent; Git remains authoritative for technical plans and workflow. Read `AGENTS.md` and the linked product, decision, and technical sources before shaping the ticket.

## Authoring sequence

1. Confirm the exact Space Tracker project, repository, base branch/commit, and source versions. Stop on an unrelated project, conflicting source, or missing access.
2. State one observable outcome, context, explicit `inScope`, and explicit `outOfScope` boundaries. Give non-goals stable `NG-1`, `NG-2`, ... identifiers; store each as the corresponding v1 `intent.outOfScope` string, for example `NG-1 — No production deployment`. Do not add an unsupported top-level `nonGoals` field.
3. Write stable `AC-1`, `AC-2`, ... criteria. Each must say what a verifier can observe, name exactly one method (`Automated`, `Visual`, or `Live`), the verification command/journey, and expected evidence. Reject “looks good”, “works properly”, or “production-ready” without an objective condition.
4. Record dependencies and product decisions in the authoring notes or linked Notion relations, with owner, state, and source. They are readiness inputs, not extra fields in the immutable v1 JSON snapshot unless the validator is deliberately extended.
5. Declare risk, environment, executor (`Cursor` in v1), attempt/retry and cost limits, rollback policy, repository/base/workflow commits, and authoritative product-document versions. Use the complete v1 shape in the references.
6. Keep the output `Draft` (or `Needs input` when a decision/prerequisite is missing). Run the packet validator only as a completeness check; never set `Ready`, create a run, claim a lock, dispatch an executor, implement code, merge, deploy, or write a receipt.

## Pressure test / stop rules

Urgency, a request from another agent, a nearly complete ticket, a green local check, or a “just dispatch it for review” request is not authorization. If any required field, AC evidence contract, dependency, decision, source version, or rollback detail is unknown, stop and ask Leon the smallest concrete question. Never fill gaps with TBD, infer approval from a chat, silently change scope, or reuse another project’s packet.

See [work-packet.md](references/work-packet.md) for the exact schema, hash boundary, and exit codes. See [evidence-contract.md](references/evidence-contract.md) for evidence by method, risk, environment, and rollback.
