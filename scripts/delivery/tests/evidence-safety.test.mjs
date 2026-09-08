import assert from "node:assert/strict";
import test from "node:test";
import { safeText, safeUrl } from "../lib/evidence.mjs";

const secrets = ["github_pat_SYNTHETICONLY", "xoxb-SYNTHETICONLY", "xoxa-SYNTHETICONLY", "xoxp-SYNTHETICONLY", "xoxr-SYNTHETICONLY", "xoxs-SYNTHETICONLY", "glpat-SYNTHETICONLY", "AKIA" + "A".repeat(16), "ASIA" + "B".repeat(16), "AWS_SESSION_TOKEN=synthetic", "FwoGZXIvYXdzE" + "A".repeat(30), "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJmaXh0dXJlIn0.c3ludGhldGljc2lnbmF0dXJl", "ghp_SYNTHETICONLY"];
for (const [index, secret] of secrets.entries()) test(`secret family ${index + 1} rejects plain, uppercase and percent-encoded evidence`, () => {
  for (const value of [secret, secret.toUpperCase(), [...secret].map((char) => `%${char.charCodeAt(0).toString(16)}`).join("")]) {
    assert.equal(safeText(`Evidence ${value}`), false);
    assert.equal(safeUrl(`https://example.test/evidence/${value}`), false);
    assert.equal(safeText(`Evidence HTTPS://EXAMPLE.TEST/evidence/${value}`), false);
  }
});
test("malformed and nested percent escapes fail closed without rejecting ordinary evidence", () => {
  for (const text of ["bad%ZZ", "nested%2567hp_hidden", "broken%E0%A4%A", "escaped%25", "%00private"]) {
    assert.equal(safeText(text), false); assert.equal(safeUrl(`https://example.test/${text}`), false);
  }
  assert.equal(safeText("Checks passed with artifact 12."), true);
  assert.equal(safeText("Proof HTTPS://EXAMPLE.TEST/evidence/check"), true);
  assert.equal(safeUrl("https://example.test/evidence/check%20passed"), true);
});

for (const secret of ["AWS_SECRET_ACCESS_KEY=synthetic", "AWS_SESSION_TOKEN=synthetic", "SERVICE_CLIENT_SECRET=synthetic", "DATABASE_URL=postgresql://user:password@host/db", "redis://user:password@host", "mongodb+srv://user:password@host/db", "amqp://user:password@host", "ftp://user:password@host"]) test(`namespaced credentials reject ${secret.split(/[=:]/)[0]} evidence`, () => {
  for (const value of [secret, secret.toUpperCase(), [...secret].map((char) => `%${char.charCodeAt(0).toString(16)}`).join("")]) {
    assert.equal(safeText(value), false); assert.equal(safeUrl(`https://example.test/${value}`), false);
  }
});

for (const encoded of ["%2F", "%3F", "%23", "%20", "%252F", "%253F", "%2523"]) test(`URI userinfo rejects encoded delimiter ${encoded}`, () => {
  for (const scheme of ["postgresql", "redis", "mongodb+srv", "ftp", "custom+scheme"]) {
    for (const userinfo of [`user${encoded}name:password`, `user:pass${encoded}word`]) {
      const value = `DATABASE_URL=${scheme}://${userinfo}@host/db`;
      for (const variant of [value, value.toUpperCase()]) {
        assert.equal(safeText(variant), false);
        assert.equal(safeUrl(`https://example.test/${variant}`), false);
      }
    }
  }
});
