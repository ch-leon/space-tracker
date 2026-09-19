# Personal-project Notion control-plane registry

Verified: 2026-09-06 (Australia/Brisbane)

This registry is the exact start map for the Space Tracker delivery pilot. It is intentionally limited to Leon's Personal workspace path. The authenticated Notion account is shared, so these object IDs and the Bot remit are the operational isolation boundary; they are not a security boundary.

## Allowed Notion scope

| Object | Notion page/database | Data source | Purpose |
| --- | --- | --- | --- |
| Personal parent | `3940870d-4c44-8180-89f9-fa7d93593bc1` | — | Ancestor only |
| Projects & Ideas | [Open](https://app.notion.com/p/3940870d4c4481b1a0b6cfbe35688e11) | — | Approved parent for all pilot databases |
| Active Projects | [Open](https://app.notion.com/p/bd74f0bf781f4750b7b94d384da847b7) | `collection://67a030ee-cd38-4357-b159-2d5b28bcc755` | Portfolio root |
| Space Tracker | [Open](https://app.notion.com/p/3a70870d4c4481ad818df915d7c0f4ac) | parent: Active Projects | Pilot project record |
| Product Documents | [Open](https://app.notion.com/p/408237d629d84be3afc08184131dd98e) | `collection://6b060005-29bd-4564-ba0c-b52a6841b71d` | Product intent, specs, decisions and research |
| Work Items | [Open](https://app.notion.com/p/73368f431e2640ebb0cd1bbd455ba981) | `collection://730db4ec-b8b7-4e30-80d1-e50af64746f5` | Tickets, state and Product Manager authorisation |
| Delivery Runs | [Open](https://app.notion.com/p/03c3231352b54d948c7a98f5df180b22) | `collection://aa55c3ff-70f6-4888-822b-fce6e4f0ae79` | Append-only execution and verification receipts |

## Seeded control records

| Record | URL | Role |
| --- | --- | --- |
| Approved delivery design | [Open](https://app.notion.com/p/3d30870d4c448160880fd615d784a77f) | Product Document; canonical Git source at `fa0db6a07da7d64a4257000e14398933b9c8569f` |
| Documentation-only rehearsal | [Open](https://app.notion.com/p/3d30870d4c4481738feac2185050034a) | `PP-1`; Draft; non-dispatchable retrospective rehearsal |
| Delivery ticket template | [Open](https://app.notion.com/p/3d30870d4c44800086dafc7adb4aba64) | Default Work Items template across all views |

## Database views

### Active Projects

- Portfolio health — `view://3d30870d-4c44-818e-ae58-000c9687ecc2`

### Work Items

- Delivery board — `view://3d30870d-4c44-8144-bab0-000c00640639`
- Ready queue — `view://3d30870d-4c44-81c5-918b-000c89f43dcb`
- Needs Leon — `view://3d30870d-4c44-8128-ac7b-000c8cff6fc6`
- Active delivery — `view://3d30870d-4c44-8116-8339-000cb62160c5`

### Delivery Runs

- Recent runs — `view://3d30870d-4c44-818e-9a91-000c09e25834`
- Failures — `view://3d30870d-4c44-81cd-8e37-000c4ddaa4ab`

## Git and agent routing

- Repository: <https://github.com/ch-leon/space-tracker>
- Repository default branch: `main`
- Audited pilot setup branch: `leon/pp-delivery-system`
- Pilot base: recorded per exact `Ready` packet and required to match current `origin/main` before claim
- Recorded coordinator/Bot value (historical/pre-rename): `Space Tracker Delivery`
- Grok Bot ID: `4bf00d2c-79e1-4bbf-9df2-9866e6b254e7`
- Proven Grok-to-Cursor draft PR: <https://github.com/ch-leon/space-tracker/pull/26>

The canonical future Bot name is `Space Tracker Delivery Manager`. The recorded `Space Tracker Delivery` value is historical/pre-rename until Plan 5 configuration; this registry does not claim that Plan 5 Bot configuration or a rename has happened.

## Hard boundaries

- Start only from the object IDs and repository above.
- Do not search, open, copy, relate, write, route or reuse unrelated-project content.
- Notion owns product intent and ticket state. Git owns code, technical plans and immutable evidence.
- The Space Tracker Product Manager may mark a complete exact packet `Ready` and populate the connected account principal, authorising role, exact UTC authorisation time, exact base, immutable version/dispatch identity, and bot reference when available. It must not implement or verify product code.
- A `Ready` item is still non-dispatchable when the project kill switch is on, its ticket version/base commit is missing or stale, its AC readiness is not `Valid`, or it already has an active dispatch ID.
- One dispatch creates one Delivery Run. Failed or rolled-back runs remain append-only evidence.
- The Delivery Manager may merge only after fresh independent `PASS`, green required checks, applicable High-risk deep-review evidence, and final exact-state revalidation. Leon remains the escalation for undeclared new spend, credential/account/permission changes, destructive remote actions, production data migrations without proven rollback, and unresolved material privacy, legal, or family-policy decisions.
