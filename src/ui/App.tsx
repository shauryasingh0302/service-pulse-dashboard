import { useEffect, useMemo, useState } from "react";
import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronDown, CircleDollarSign, Clock3, Download, Search, ShieldAlert, Zap } from "lucide-react";

type Row = { date: string; service: string; region: string; requests: number; errors: number; p95_ms: number | null; cost_usd: number };
type ApiResult = { rows: Row[]; meta: { sourceRows: number; cleanRows: number } };
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const number = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const dateLabel = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

function group(rows: Row[]) {
  const map = new Map<string, { date: string; requests: number; errors: number; cost: number; latencies: number[] }>();
  for (const row of rows) {
    const item = map.get(row.date) ?? { date: row.date, requests: 0, errors: 0, cost: 0, latencies: [] };
    item.requests += row.requests; item.errors += row.errors; item.cost += row.cost_usd;
    if (row.p95_ms !== null) item.latencies.push(row.p95_ms);
    map.set(row.date, item);
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date)).map((d) => ({ ...d, p95: d.latencies.length ? Math.max(...d.latencies) : 0 }));
}

function Sparkline({ values, color = "#38d6b0" }: { values: number[]; color?: string }) {
  if (values.length < 2) return <div className="spark-empty" />;
  const max = Math.max(...values), min = Math.min(...values), span = max - min || 1;
  const points = values.map((v, i) => `${(i / (values.length - 1)) * 100},${30 - ((v - min) / span) * 24}`).join(" ");
  return <svg className="spark" viewBox="0 0 100 34" preserveAspectRatio="none" aria-hidden="true"><polyline points={points} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>;
}

function TrendChart({ data }: { data: ReturnType<typeof group> }) {
  const points = data.map((d, i) => `${30 + (i / Math.max(1, data.length - 1)) * 570},${160 - (d.errors / Math.max(...data.map((x) => x.errors), 1)) * 112}`).join(" ");
  const area = `30,160 ${points} 600,160`;
  return <div className="chart-wrap"><div className="chart-legend"><span><i className="legend-dot mint" />Error volume</span><span><i className="legend-dot violet" />Request volume</span></div><svg className="trend-chart" viewBox="0 0 620 196" role="img" aria-label="Daily errors across the selected period"><defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#38d6b0" stopOpacity=".19"/><stop offset="100%" stopColor="#38d6b0" stopOpacity="0"/></linearGradient></defs>{[32,74,116,158].map(y=><line key={y} x1="28" x2="600" y1={y} y2={y} className="gridline"/>)}<polygon points={area} fill="url(#fill)"/><polyline points={points} fill="none" stroke="#38d6b0" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"/>{data.filter((_,i)=>i%5===0||i===data.length-1).map(d=><text key={d.date} x={30+(data.indexOf(d)/Math.max(1,data.length-1))*570} y="184" className="axis-label" textAnchor="middle">{dateLabel(d.date)}</text>)}</svg></div>;
}

export default function App() {
  const today = "2026-10-30";
  const [rows, setRows] = useState<Row[]>([]);
  const [services, setServices] = useState<string[]>([]);
  const [service, setService] = useState("all");
  const [from, setFrom] = useState("2026-10-01");
  const [to, setTo] = useState(today);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sourceCount, setSourceCount] = useState(0);

  useEffect(() => { fetch("/api/services").then((r) => r.json()).then((d) => setServices(d.services ?? [])).catch(() => setError("Service list could not be loaded.")); }, []);
  useEffect(() => {
    const params = new URLSearchParams({ service, from, to, search }); setLoading(true);
    fetch(`/api/usage?${params}`).then((r) => { if (!r.ok) throw new Error(); return r.json() as Promise<ApiResult>; })
      .then((data) => { setRows(data.rows); setSourceCount(data.meta.sourceRows); setError(""); })
      .catch(() => setError("Usage data could not be loaded. Check the API and try again."))
      .finally(() => setLoading(false));
  }, [service, from, to, search]);

  const days = useMemo(() => group(rows), [rows]);
  const totals = useMemo(() => rows.reduce((a, r) => ({ requests: a.requests + r.requests, errors: a.errors + r.errors, cost: a.cost + r.cost_usd }), { requests: 0, errors: 0, cost: 0 }), [rows]);
  const latest = rows.reduce<Row | null>((best, r) => !best || r.date > best.date ? r : best, null);
  const previous = rows.filter((r) => r.date < (latest?.date ?? "")).reduce<Row | null>((best, r) => !best || r.date > best.date ? r : best, null);
  const errorRate = totals.requests ? (totals.errors / totals.requests) * 100 : 0;
  const latestDay = days.at(-1);
  const latency = latestDay?.p95 ?? null;
  const slowestToday = rows.filter((r) => r.date === latestDay?.date && r.p95_ms !== null).sort((a,b) => (b.p95_ms ?? 0) - (a.p95_ms ?? 0))[0];
  const recent = rows.filter((r) => r.date === latest?.date).sort((a, b) => b.errors - a.errors).slice(0, 5);
  const trendDelta = latest && previous ? latest.errors - previous.errors : 0;

  function exportCsv() {
    const header = "date,service,region,requests,errors,p95_ms,cost_usd";
    const body = rows.map((r) => [r.date, r.service, r.region, r.requests, r.errors, r.p95_ms ?? "", r.cost_usd].join(","));
    const blob = new Blob([[header, ...body].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "service-usage.csv"; a.click(); URL.revokeObjectURL(url);
  }

  return <main className="shell">
    <aside className="rail"><div className="brand-mark"><span className="brand-glyph">S</span><span>signal<span className="brand-light">/ops</span></span></div><div className="rail-rule"/><div className="rail-icons"><div className="rail-icon active"><Activity size={18}/></div><div className="rail-icon"><Zap size={18}/></div><div className="rail-icon"><ShieldAlert size={18}/></div></div><div className="rail-bottom"><span className="avatar">SS</span></div></aside>
    <section className="page">
      <header className="topbar"><div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><b>Operations</b></div><div className="top-actions"><span className="live-pill"><i/>All systems monitored</span><span className="avatar small">SS</span></div></header>
      <div className="content">
        <div className="heading-row"><div><div className="eyebrow"><span>OVERVIEW</span><span className="eyebrow-line"/></div><h1>Good morning, Shaurya<span className="period">.</span></h1><p className="subtitle">Here’s how your services are doing today.</p></div><button className="export-btn" onClick={exportCsv}><Download size={15}/> Export report</button></div>
        <div className="controls"><label className="select-wrap"><Activity size={15}/><select aria-label="Filter by service" value={service} onChange={(e) => setService(e.target.value)}><option value="all">All services</option>{services.map((s) => <option key={s} value={s}>{s}</option>)}</select><ChevronDown size={14}/></label><label className="search-wrap"><Search size={15}/><input aria-label="Search services or regions" placeholder="Search services or regions" value={search} onChange={(e) => setSearch(e.target.value)}/><kbd>⌘ K</kbd></label><div className="date-control"><CalendarDays size={15}/><input aria-label="Start date" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)}/><span>to</span><input aria-label="End date" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)}/></div></div>
        {error && <div className="error-banner" role="alert">{error}</div>}
        <div className="section-label"><span>KEY METRICS</span><span className="period-label">{from ? dateLabel(from) : "All"} — {to ? dateLabel(to) : "All"}</span></div>
        <div className="metrics-grid">
          <article className="metric-card"><div className="metric-top"><span>Total requests</span><span className="metric-icon mint-bg"><Activity size={15}/></span></div><div className="metric-value">{loading ? "—" : number.format(totals.requests)}</div><div className="metric-foot"><span className="trend neutral"><ArrowRight size={13}/> 30 day window</span><span>Across all services</span></div><Sparkline values={days.map((d) => d.requests)} color="#7d83ff"/></article>
          <article className="metric-card"><div className="metric-top"><span>Error rate</span><span className="metric-icon coral-bg"><ShieldAlert size={15}/></span></div><div className="metric-value">{loading ? "—" : `${errorRate.toFixed(2)}%`}</div><div className="metric-foot"><span className={`trend ${trendDelta > 0 ? "down" : "up"}`}>{trendDelta > 0 ? <ArrowUpRight size={13}/> : <ArrowDownRight size={13}/>} {latest && previous ? `${Math.abs(trendDelta)} errors day over day` : "Stable trend"}</span><span>Errors / requests</span></div><Sparkline values={days.map((d) => d.errors / Math.max(d.requests, 1) * 100)} color="#ff8f80"/></article>
          <article className="metric-card"><div className="metric-top"><span>Cloud spend</span><span className="metric-icon blue-bg"><CircleDollarSign size={15}/></span></div><div className="metric-value">{loading ? "—" : money.format(totals.cost)}</div><div className="metric-foot"><span className="trend neutral"><ArrowRight size={13}/> {days.length || 0} days tracked</span><span>USD · all services</span></div><Sparkline values={days.map((d) => d.cost)} color="#5ea7ff"/></article>
          <article className="metric-card"><div className="metric-top"><span>Latest p95 latency</span><span className="metric-icon amber-bg"><Clock3 size={15}/></span></div><div className="metric-value">{loading ? "—" : latency === null ? "N/A" : <>{number.format(latency)}<span className="unit"> ms</span></>}</div><div className="metric-foot"><span className="trend neutral">{latestDay ? dateLabel(latestDay.date) : "No data"}</span><span>Slowest service: {slowestToday?.service ?? "—"}</span></div><Sparkline values={days.map((d) => d.p95)} color="#f0b767"/></article>
        </div>
        <div className="main-grid"><section className="panel chart-panel"><div className="panel-head"><div><h2>Reliability trend</h2><p>Error volume across the selected period</p></div><button className="period-btn">Last 30 days <ChevronDown size={13}/></button></div><TrendChart data={days}/></section>
          <section className="panel insight-panel"><div className="panel-head"><div><h2>Needs attention</h2><p>Services with the most errors today</p></div><span className="alert-count">{recent.length.toString().padStart(2,"0")}</span></div><div className="service-list">{recent.length ? recent.map((row,i)=><div className="service-row" key={`${row.service}-${row.region}`}><span className={`service-rank ${i===0?"rank-hot":""}`}>{String(i+1).padStart(2,"0")}</span><div className="service-info"><b>{row.service}</b><span>{row.region}</span></div><div className="service-stat"><b>{number.format(row.errors)}</b><span>errors</span></div><div className="health-bar"><i style={{width:`${Math.max(8,Math.min(100,(row.errors/Math.max(...recent.map(x=>x.errors),1))*100))}%`}}/></div></div>):<div className="empty-state">No matching services for this period.</div>}</div><button className="text-link" onClick={()=>setService("all")}>View all services <ArrowRight size={14}/></button></section></div>
        <div className="table-head"><div><h2>Service activity</h2><p>Daily performance by service</p></div><span className="rows-count">{rows.length} records</span></div>
        <section className="panel table-panel"><div className="table-scroll"><table><thead><tr><th>SERVICE</th><th>REGION</th><th>DATE</th><th>REQUESTS</th><th>ERRORS</th><th>ERROR RATE</th><th>P95 LATENCY</th><th>COST</th></tr></thead><tbody>{loading ? <tr><td colSpan={8} className="table-message">Loading service data…</td></tr> : rows.length ? [...rows].sort((a,b)=>b.date.localeCompare(a.date)||b.errors-a.errors).slice(0,12).map((row)=><tr key={`${row.date}-${row.service}-${row.region}`}><td><span className="service-dot"/>{row.service}</td><td className="muted-cell">{row.region}</td><td className="muted-cell">{dateLabel(row.date)}</td><td>{number.format(row.requests)}</td><td><span className={row.errors > 1000 ? "error-high" : ""}>{number.format(row.errors)}</span></td><td>{(row.errors/Math.max(1,row.requests)*100).toFixed(2)}%</td><td>{row.p95_ms === null ? <span className="missing">Missing</span> : `${row.p95_ms} ms`}</td><td>{money.format(row.cost_usd)}</td></tr>) : <tr><td colSpan={8} className="table-message">No records match these filters.</td></tr>}</tbody></table></div><div className="table-footer"><span>Showing <b>{Math.min(rows.length,12)}</b> of <b>{rows.length}</b> rows</span><span><Check size={13}/> Data cleaned · {sourceCount - rows.length} invalid/duplicate rows removed</span></div></section>
        <footer className="footnote"><span><i className="legend-dot mint"/> Updated from the latest available data</span><span>Service Pulse <b>·</b> Internal Operations</span></footer>
      </div>
    </section>
  </main>;
}
