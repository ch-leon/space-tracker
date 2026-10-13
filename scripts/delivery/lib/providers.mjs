// Repository-owned provider registry for delivery contract v2.
//
// Provider choice is routing metadata: it never appears in the immutable work
// packet, never authorizes work, and is recorded on the Delivery Run instead.
// Nothing in this module calls a provider CLI, API, or any external service;
// these are deterministic offline allowlists and dispatch gates only.

export const PILOT_PROVIDER = "Cursor";

// Providers that may implement or independently verify an approved packet.
export const EXECUTABLE_PROVIDERS = Object.freeze(["Claude", "Codex", "Cursor"]);

// Providers that may appear as the requested or actual provider on a Delivery
// Run. `Manual` records human-run evidence; it is never dispatched to.
export const RECEIPT_PROVIDERS = Object.freeze(["Claude", "Codex", "Cursor", "Manual"]);

// Execution target is a Delivery Run fact, not part of the approved packet.
// Managed Cloud does not require Remote Control; self-hosted covers the
// separately approved worker lane.
export const EXECUTION_TARGETS = Object.freeze(["managed-cloud", "self-hosted"]);

// Values a Work Item may carry as its preferred provider. `Auto` is recorded
// as a preference only; it is not an execution authorization.
export const PREFERENCE_PROVIDERS = Object.freeze(["Auto", "Claude", "Codex", "Cursor"]);

const issue = (path, code, message) => ({ path, code, message });

export const isExecutableProvider = (value) =>
  typeof value === "string" && EXECUTABLE_PROVIDERS.includes(value);

export const isReceiptProvider = (value) =>
  typeof value === "string" && RECEIPT_PROVIDERS.includes(value);

export function validateProviderPreference(preference, path = "providerPreference") {
  if (typeof preference !== "string" || !PREFERENCE_PROVIDERS.includes(preference)) {
    return [issue(path, "provider_not_allowed", "Provider preference must be Cursor, Claude, Codex, or Auto.")];
  }
  return [];
}

// Manual dispatch is the only routing this release supports. `Auto` validates
// as a preference but stops here until a later approved rollout enables it.
export function validateManualDispatch(preference, path = "providerPreference") {
  const errors = validateProviderPreference(preference, path);
  if (errors.length) return errors;
  if (!isExecutableProvider(preference)) {
    return [issue(path, "automatic_routing_not_enabled", "Automatic provider routing is not enabled; dispatch must name Cursor, Claude, or Codex.")];
  }
  return [];
}
