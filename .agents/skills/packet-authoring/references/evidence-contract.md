# Evidence contract

Every AC names one method and its expected evidence. Evidence must be tied to the exact packet version, run, branch/head or deployed commit, and timestamp. A screenshot or claim without provenance is not acceptance evidence.

| Method | Minimum evidence |
|---|---|
| `Automated` | Exact command, exit code, concise output summary, changed-file/artifact list where relevant, and artifact or run URL. Include required repository checks when the packet calls for them. |
| `Visual` | Viewport/device, reference or before state, after screenshot/video, and an explicit comparison against the measurable condition (layout, contrast, content, or interaction). A subjective “looks good” is invalid. |
| `Live` | Deployed URL, exact journey/request, expected and actual result, deployed commit/version, timestamp, and captured browser/HTTP evidence. |

## Risk and environment additions

- Low-risk work still needs objective AC evidence and fresh verification.
- Medium-risk or user-visible work adds relevant regression, accessibility, and integration checks named by the packet.
- High-risk work (security, auth, permissions, data, RLS, migration, money, or irreversible effects) requires deep review and risk-specific checks. For data changes, include migration success and proof that another family cannot read or write the rows.
- `Local` requires no deployment or live smoke claim; record deployment and smoke as `not-required` when the receipt contract requires them.
- `Preview` requires the preview URL/version and applicable browser or request evidence. Production is out of scope unless explicitly declared by the ticket.
- `Production` requires deployment evidence and a live smoke check against the deployed commit/version.

## Rollback evidence

For a rollback, preserve the failed version, restored version, exact undo/rollback path, rollback evidence URL or artifact, and a passing restore smoke check against the restored version. Never overwrite a failed run or pretend a failed deployment passed. If rollback is not required, record the declared policy and `not-required` state rather than inventing evidence.

## Evidence map template

```text
AC-1 | method: Automated | command/journey: ...
expected: ...
actual: ... | status: PASS/FAIL/BLOCKED
evidence: URL or artifact path | commit/version: ... | captured: ...
```

The implementer supplies implementation evidence; a fresh verifier independently reruns the checks and maps every AC. The authoring skill only defines the contract and remains `Draft`; it does not approve evidence or create a Delivery Run.
