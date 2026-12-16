# Service Pulse

A full-stack operations dashboard for the supplied 30-day service-usage dataset. It is designed around the question an operations lead has first thing in the morning: which services need attention, and is reliability changing?

## Run it

```bash
npm install
npm run dev
```

Open the Vite URL shown in the terminal. The API runs on port 4100. `npm run build` creates the production frontend build; `npm test` runs the data-cleaning tests.

## What it shows

- Request volume, error rate, cloud spend, and the latest daily p95 latency.
- A daily reliability trend, a short list of services with the most errors on the latest date, and a searchable/filterable activity table.
- Service, region, and date filters, plus CSV export of the filtered rows.

## Data choices

The API validates every row before returning it. Missing p95 latency stays `null` and is shown as “Missing” rather than being guessed. Negative measures are rejected. Service and region names are lowercased so case differences do not split one service into two. If the same date/service/region appears more than once, the first source row is kept once; this avoids silently inflating totals. The footer exposes how many source rows were filtered out.

## How Codex was used

Codex helped scaffold the API, dashboard, and responsive styles. I used the supplied data to shape the cleaning rules, especially for missing latency, a repeated daily record, and a case-mismatched service name. The chart is hand-built with SVG so the trend stays small and readable without adding a chart dependency.

## With more time

I would add a clear data-quality detail view showing the exact dropped rows and their reasons, and compare each service with its own baseline rather than only ranking raw error counts.
