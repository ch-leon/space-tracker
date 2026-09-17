import { validateWorkPacket } from "./contracts.mjs";
import { issue, sorted } from "./evidence.mjs";

const EXACT_PATH = /^[A-Za-z0-9._/-]+$/;
const GLOB = /[*?\[\]{}]/;
const DELIVERY_ARTIFACT = /^(?:delivery\/runs\/|\.agent-loop\/runs\/)/;
const PILOT_PROJECT_NAME = "Space Tracker";
const PILOT_NOTION_URL = "https://app.notion.com/p/3a70870d4c4481ad818df915d7c0f4ac";
const EXCLUDED_ACTION = /\b(?:auth(?:entication|orization)?|row[- ]level security|rls|payments?|supabase|migrations?|deploy(?:ment|ed|ing)?|production|host(?:ing|ed)?|cloud (?:resource|infrastructure|service|platform|storage|database|function|api|provider)|external (?:api|service|system|endpoint|integration|provider)|third[- ]party|secrets?|credentials?|api[ -]?keys?)\b/i;
const DESTRUCTIVE_REMOTE_ACTION = /\b(?:delete|drop|destroy|remove|reset|truncate|purge)\b.{0,48}\b(?:remote|database|bucket|resource|environment)\b|\b(?:remote|database|bucket|resource|environment)\b.{0,48}\b(?:delete|drop|destroy|remove|reset|truncate|purge)\b/i;
// Mirrors .agent-loop/risk.yml outward_actions.always_confirm in natural and slug forms.
const OUTWARD_ACTION = /\b(?:deploy|publish(?:[_ -]+a)?[_ -]+release|create(?:[_ -]+a)?[_ -]+cloud[_ -]+resource|send(?:[_ -]+an?)?[_ -]+(?:email|slack)|delete[_ -]+remote[_ -]+data|rotate[_ -]+secrets?|force[_ -]*push)\b/i;

function exactPath(value) {
  if (typeof value !== "string" || !EXACT_PATH.test(value) || GLOB.test(value)
    || value.startsWith("/") || value.endsWith("/") || value.includes("//") || value.includes("\\")) return false;
  const parts = value.split("/");
  const basename = parts.at(-1);
  return basename.includes(".") && !basename.endsWith(".")
    && !parts.some((part) => !part || part === "." || part === ".." || /[\u0000-\u001f\u007f]/u.test(part));
}

function excludedPath(value) {
  const path = value.toLowerCase();
  const segments = path.split("/");
  return path.startsWith(".github/workflows/")
    || segments.some((segment) => /^\.env(?:\.|$)/.test(segment))
    || segments.some((segment) => /^(?:secrets?|credentials?)(?:\.|$)/.test(segment))
    || segments.some((segment) => ["supabase", "migration", "migrations", "hosting", "deployment", "deploy", "production"].includes(segment))
    || segments.some((segment) => /(?:^|[-_.])(?:auth|authentication|rls|payment|payments)(?:[-_.]|$)/.test(segment))
    || segments.some((segment) => /^(?:vercel|netlify|cloudflare)(?:\.|$)/.test(segment));
}

function declaredActionFields(packet) {
  const intent = packet?.intent;
  if (!intent || typeof intent !== "object") return [];
  const criteria = Array.isArray(intent.acceptanceCriteria) ? intent.acceptanceCriteria : [];
  return [
    ["delivery.rollbackPolicy", packet?.delivery?.rollbackPolicy],
    ["intent.outcome", intent.outcome],
    ["intent.context", intent.context],
    ...criteria.flatMap((criterion, index) => [
      [`intent.acceptanceCriteria[${index}].result`, criterion?.result],
      [`intent.acceptanceCriteria[${index}].verification`, criterion?.verification],
      [`intent.acceptanceCriteria[${index}].expectedEvidence`, criterion?.expectedEvidence],
    ]),
  ].filter(([, value]) => typeof value === "string");
}

function validateManualPilotScope(packet) {
  const errors = [];
  if (packet?.contractVersion !== 1) issue(errors, "contractVersion", "manual_contract_version_not_allowed");
  if (packet?.project?.name !== PILOT_PROJECT_NAME) issue(errors, "project.name", "manual_project_not_allowed");
  if (packet?.project?.notionUrl !== PILOT_NOTION_URL) issue(errors, "project.notionUrl", "manual_project_not_allowed");
  if (packet?.delivery?.environment !== "Local") issue(errors, "delivery.environment", "manual_environment_not_local");
  if (!["Low", "Medium"].includes(packet?.delivery?.risk)) issue(errors, "delivery.risk", "manual_risk_not_allowed");

  const paths = packet?.intent?.inScope;
  if (Array.isArray(paths)) {
    if (paths.length > 12) issue(errors, "intent.inScope", "manual_path_limit");
    if (packet?.delivery?.risk === "Low" && paths.some((path) => typeof path === "string" && /(?:^|\/)package\.json$|^src\//i.test(path))) {
      issue(errors, "delivery.risk", "manual_path_risk_mismatch");
    }
    const seen = new Set();
    paths.forEach((path, index) => {
      const location = `intent.inScope[${index}]`;
      if (!exactPath(path)) issue(errors, location, "manual_path_invalid");
      else if (seen.has(path)) issue(errors, location, "manual_path_duplicate");
      else if (DELIVERY_ARTIFACT.test(path)) issue(errors, location, "manual_delivery_artifact");
      else if (excludedPath(path)) issue(errors, location, "manual_path_excluded");
      seen.add(path);
    });
  }

  const excludedAction = declaredActionFields(packet).find(([, text]) => EXCLUDED_ACTION.test(text)
    || DESTRUCTIVE_REMOTE_ACTION.test(text) || OUTWARD_ACTION.test(text));
  if (excludedAction) issue(errors, excludedAction[0], "manual_action_excluded");
  return sorted(errors);
}

export function validateManualPilotPacket(packet) {
  const contractErrors = validateWorkPacket(packet);
  return contractErrors.length ? contractErrors : validateManualPilotScope(packet);
}
