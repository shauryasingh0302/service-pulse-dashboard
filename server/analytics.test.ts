import assert from "node:assert/strict";
import test from "node:test";
import { cleanRows } from "./analytics.ts";

test("normalizes names and counts repeated daily records once", () => {
  const source = [
    { date: "2026-10-01", service: "Payments-API", region: "AP-SOUTH-1", requests: 10, errors: 1, p95_ms: 90, cost_usd: 2 },
    { date: "2026-10-01", service: "payments-api", region: "ap-south-1", requests: 999, errors: 99, p95_ms: 900, cost_usd: 99 },
  ];
  assert.deepEqual(cleanRows(source), [{ ...source[0], service: "payments-api", region: "ap-south-1" }]);
});

test("keeps missing latency visible and drops invalid or negative measures", () => {
  const clean = cleanRows([
    { date: "2026-10-01", service: "auth-api", region: "ap-south-1", requests: 10, errors: 0, p95_ms: null, cost_usd: 1 },
    { date: "2026-10-02", service: "search", region: "ap-south-1", requests: 10, errors: 0, p95_ms: 20, cost_usd: -2 },
    { date: "2026-10-03", service: "", region: "ap-south-1", requests: 10, errors: 0, p95_ms: 20, cost_usd: 1 },
  ]);
  assert.equal(clean.length, 1);
  assert.equal(clean[0].p95_ms, null);
});
