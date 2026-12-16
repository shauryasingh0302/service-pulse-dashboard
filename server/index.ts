import express from "express";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cleanRows, type UsageRow } from "./analytics.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT ?? 4100);

async function loadRows(): Promise<UsageRow[]> {
  const source = await readFile(path.join(here, "../data/service-usage.json"), "utf8");
  return cleanRows(JSON.parse(source) as unknown[]);
}

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.get("/api/services", async (_req, res, next) => {
  try {
    const rows = await loadRows();
    res.json({ services: [...new Set(rows.map((row) => row.service))].sort() });
  } catch (error) { next(error); }
});
app.get("/api/usage", async (req, res, next) => {
  try {
    const rows = await loadRows();
    const service = typeof req.query.service === "string" ? req.query.service.trim().toLowerCase() : "all";
    const from = typeof req.query.from === "string" ? req.query.from : "";
    const to = typeof req.query.to === "string" ? req.query.to : "";
    const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";
    const result = rows.filter((row) => (service === "all" || row.service === service)
      && (!from || row.date >= from) && (!to || row.date <= to)
      && (!search || `${row.service} ${row.region}`.includes(search)));
    const sourceRows = JSON.parse(await readFile(path.join(here, "../data/service-usage.json"), "utf8")) as unknown[];
    res.json({ rows: result, meta: { sourceRows: sourceRows.length, cleanRows: rows.length } });
  } catch (error) { next(error); }
});
app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(error);
  res.status(500).json({ error: "Could not load service usage data." });
});

app.listen(port, () => console.log(`Service Pulse API listening on http://localhost:${port}`));
