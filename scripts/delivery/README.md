# Offline delivery artifact gates

These validators prove structural consistency and immutable Git relationships. They do not authenticate Cursor runs, PR observations, approvals, or live actions. Autonomy stays OFF; operational verifier and terminal receipt success is blocked by `capability_unavailable` until trusted capabilities exist.

## Commit topology

Starting at the packet base, v1 requires three single-parent commits:

1. Implementation: the attempt's `work-packet.json` plus exactly the packet's `intent.inScope` regular-file paths.
2. Evidence: `implementation.json`, its SHA-256 sidecar, and any explicitly permitted legacy summary paths. For attempt N > 1 only, this commit must also newly add `delivery/runs/<ticket.version>-attempt-N/retry-context.json`.
3. Verifier: only the same attempt's `verification.json`.

Retry context is forbidden for attempt 1. For later attempts it must be canonical JSON, at most 1 MiB, absent from the implementation commit, and unchanged in the verifier commit. Its exact schema is `validateRetryContext` in `lib/provenance.mjs`: immutable ledger and authorization paths, commits and SHA-256 digests, prior expected structural observations, and recursively required earlier retry context. The supplied context must equal the committed bytes' parsed value; it is not authority to retry. Missing prior Git objects or retained workspace proofs fail closed.

## Operational inputs

Both `validate-verification.mjs` and terminal `validate-receipt.mjs` require `--retry-context RETRY_JSON` for attempts greater than one. The input must be the exact committed sibling above, not an external copy. GitHub's PR gate derives that path from the current attempt, checks its presence, and uses full fetched history; unavailable prior objects block validation.

Terminal receipts additionally require the complete `--verification`, `--verification-head`, and `--receipt-sha256` group. The receipt is read once through a bounded descriptor and must be canonical JSON matching the supplied digest. A caller digest is a byte binding, not authentication or append-only proof.

`delivery:check` may pass by proving expected capability-unavailable exits and positive offline fixtures; this does not enable auto-merge. The standalone work-packet CLI preserves legacy regular-file symlinks but uses the same bounded descriptor reader. Operational committed artifacts reject symlink inputs.
