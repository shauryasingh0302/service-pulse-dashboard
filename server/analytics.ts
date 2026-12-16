export type UsageRow = {
  date: string; service: string; region: string; requests: number;
  errors: number; p95_ms: number | null; cost_usd: number;
};

function validRow(value: unknown): value is UsageRow {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return typeof row.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(row.date)
    && typeof row.service === "string" && row.service.trim().length > 0
    && typeof row.region === "string" && row.region.trim().length > 0
    && Number.isFinite(row.requests) && Number(row.requests) >= 0
    && Number.isFinite(row.errors) && Number(row.errors) >= 0
    && (row.p95_ms === null || (Number.isFinite(row.p95_ms) && Number(row.p95_ms) >= 0))
    && Number.isFinite(row.cost_usd) && Number(row.cost_usd) >= 0;
}

export function cleanRows(rows: unknown[]): UsageRow[] {
  const seen = new Set<string>();
  const clean: UsageRow[] = [];
  for (const value of rows) {
    if (!validRow(value)) continue;
    const row = value as UsageRow;
    const service = row.service.trim().toLowerCase();
    const region = row.region.trim().toLowerCase();
    const key = `${row.date}|${service}|${region}`;
    // Keep the first row when a source repeats the same daily service/region record.
    if (seen.has(key)) continue;
    seen.add(key);
    clean.push({ ...row, service, region });
  }
  return clean.sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service));
}
