"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

/*
 * Small SVG / HTML charts for the Analytics page. Colours: the validated reference palette
 * (blue · orange · aqua for up to three series, one blue ramp for magnitude). Text never wears a
 * series colour; every chart has a hover read-out and its numbers are also printed somewhere.
 */

export const C = {
    blue: "#257de0",
    orange: "#f47230",
    aqua: "#00b894",
    grid: "#e7e7e7",
    axis: "#c2c2c2",
    ink: "#191919",
    ink2: "#666666",
    track: "#eef2f6",
};
export const SERIES = [C.blue, C.orange, C.aqua];
// Sequential blue, light → dark (near-zero recedes to the surface).
const RAMP = ["#f1f6fd", "#cce3fd", "#9dc8f7", "#6aabf1", "#338ced", "#2370cd", "#1757ac", "#0e3d7e"];

export const num = (n) => Math.round(Number(n) || 0).toLocaleString("en-IN");
export const inr = (n) => `₹${num(n)}`;
export const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : "—");
const shortDay = (key) => {
    const [y, m, d] = String(key).split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};
export const dayLong = (key) => {
    const [y, m, d] = String(key).split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
};

const niceMax = (v) => {
    if (v <= 4) return 4;
    const p = 10 ** Math.floor(Math.log10(v));
    const n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
};
const compact = (v) => (v >= 10000 ? `${Math.round(v / 1000)}K` : num(v));

/** Width of a box, kept up to date. */
const useWidth = (initial = 320) => {
    const ref = useRef(null);
    const [w, setW] = useState(initial);
    useEffect(() => {
        const el = ref.current;
        if (!el) return undefined;
        const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    return [ref, w];
};

/** The hover read-out: value first (strong), the name after, keyed by a short line of the series colour. */
export function Tip({ x, y, title, rows, width }) {
    const left = Math.min(Math.max(8, x + 14), Math.max(8, width - 196));
    return (
        <div className="pointer-events-none absolute z-10 w-[184px] rounded-xl bg-white px-3 py-2 text-xs shadow-lg ring-1 ring-black/10" style={{ left, top: Math.max(0, y) }}>
            <p className="mb-1 font-semibold text-slate-500">{title}</p>
            {rows.map((r) => (
                <p key={r.label} className="flex items-center gap-2 py-0.5">
                    {r.color && <span className="h-0.5 w-3 shrink-0 rounded-full" style={{ background: r.color }} />}
                    <b className="tabular-nums text-slate-900">{r.value}</b>
                    <span className="truncate text-slate-500">{r.label}</span>
                </p>
            ))}
        </div>
    );
}

/** Legend: swatch + name + (optional) total, so identity never rests on colour alone. */
export function Legend({ items, shape = "rect" }) {
    return (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
            {items.map((i) => (
                <span key={i.label} className="flex items-center gap-1.5">
                    <span className={shape === "line" ? "h-0.5 w-3.5 rounded-full" : "h-2.5 w-2.5 rounded-[3px]"} style={{ background: i.color }} />
                    {i.label}{i.total !== undefined && <b className="font-semibold text-slate-900">{i.total}</b>}
                </span>
            ))}
        </div>
    );
}

/**
 * Line over days (an area wash when it is one series). `series` = [{ key, label, color }];
 * `extra` = more numbers listed in the read-out only.
 */
export function TrendChart({ rows, series, extra = [], height = 220, fmt = num }) {
    const [ref, w] = useWidth();
    const [hover, setHover] = useState(null);
    const pad = { l: 40, r: 14, t: 12, b: 26 };
    const iw = w - pad.l - pad.r;
    const ih = height - pad.t - pad.b;
    const max = niceMax(Math.max(0, ...rows.flatMap((r) => series.map((s) => Number(r[s.key]) || 0))));
    const n = rows.length;
    const x = (i) => pad.l + (n <= 1 ? iw / 2 : (i * iw) / (n - 1));
    const y = (v) => pad.t + ih - ((Number(v) || 0) / max) * ih;
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max * f));
    const labelEvery = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 70))));
    const onMove = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const i = n <= 1 ? 0 : Math.round(((px - pad.l) / iw) * (n - 1));
        setHover(Math.min(n - 1, Math.max(0, i)));
    };
    const one = series.length === 1;
    return (
        <div ref={ref} className="relative w-full min-w-0 select-none overflow-hidden">
            <svg className="block" width={w} height={height} onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img" aria-label={series.map((s) => s.label).join(", ")}>
                {ticks.map((t) => (
                    <g key={t}>
                        <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? C.axis : C.grid} strokeWidth="1" />
                        <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill={C.ink2} className="tabular-nums">{compact(t)}</text>
                    </g>
                ))}
                {rows.map((r, i) => (i % labelEvery === 0 || i === n - 1) && (n < 40 || i % labelEvery === 0) ? (
                    <text key={r.day} x={x(i)} y={height - 6} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fontSize="11" fill={C.ink2}>{shortDay(r.day)}</text>
                ) : null)}
                {series.map((s) => {
                    const pts = rows.map((r, i) => `${x(i)},${y(r[s.key])}`);
                    return (
                        <g key={s.key}>
                            {one && <path d={`M${x(0)},${y(0)} L${pts.join(" L")} L${x(n - 1)},${y(0)} Z`} fill={s.color} opacity="0.1" />}
                            <path d={`M${pts.join(" L")}`} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                        </g>
                    );
                })}
                {hover !== null && (
                    <g>
                        <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} stroke={C.axis} strokeWidth="1" />
                        {series.map((s) => <circle key={s.key} cx={x(hover)} cy={y(rows[hover][s.key])} r="4.5" fill={s.color} stroke="#fff" strokeWidth="2" />)}
                    </g>
                )}
            </svg>
            {hover !== null && (
                <Tip
                    x={x(hover)} y={8} width={w}
                    title={dayLong(rows[hover].day)}
                    rows={[...series.map((s) => ({ label: s.label, value: fmt(rows[hover][s.key]), color: s.color })), ...extra.map((s) => ({ label: s.label, value: fmt(rows[hover][s.key]) }))]}
                />
            )}
        </div>
    );
}

/** Columns per day, stacked when there are several series (2px gap between parts, rounded top). */
export function Columns({ rows, series, height = 200, fmt = num, labelKey = "day", labelFmt = shortDay, titleFmt = dayLong }) {
    const [ref, w] = useWidth();
    const [hover, setHover] = useState(null);
    const pad = { l: 40, r: 10, t: 10, b: 26 };
    const iw = w - pad.l - pad.r;
    const ih = height - pad.t - pad.b;
    const totals = rows.map((r) => series.reduce((a, s) => a + (Number(r[s.key]) || 0), 0));
    const max = niceMax(Math.max(0, ...totals));
    const n = rows.length;
    const band = iw / Math.max(1, n);
    const bw = Math.max(2, Math.min(24, band * 0.62));
    const y = (v) => pad.t + ih - (v / max) * ih;
    const ticks = [0, 0.5, 1].map((f) => Math.round(max * f));
    const labelEvery = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 64))));
    const topPath = (x0, y0, wd, ht) => {
        const r = Math.min(4, wd / 2, ht);
        return `M${x0},${y0 + ht} L${x0},${y0 + r} Q${x0},${y0} ${x0 + r},${y0} L${x0 + wd - r},${y0} Q${x0 + wd},${y0} ${x0 + wd},${y0 + r} L${x0 + wd},${y0 + ht} Z`;
    };
    return (
        <div ref={ref} className="relative w-full min-w-0 select-none overflow-hidden">
            <svg className="block" width={w} height={height} onPointerLeave={() => setHover(null)}>
                {ticks.map((t) => (
                    <g key={t}>
                        <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? C.axis : C.grid} strokeWidth="1" />
                        <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill={C.ink2} className="tabular-nums">{compact(t)}</text>
                    </g>
                ))}
                {rows.map((r, i) => {
                    const cx = pad.l + band * i + band / 2;
                    let acc = 0;
                    const parts = series.map((s) => ({ s, v: Number(r[s.key]) || 0 })).filter((p) => p.v > 0);
                    return (
                        <g key={r[labelKey] ?? i} onPointerEnter={() => setHover(i)} opacity={hover === null || hover === i ? 1 : 0.55}>
                            <rect x={pad.l + band * i} y={pad.t} width={band} height={ih} fill="transparent" />
                            {parts.map((p, j) => {
                                const h = (p.v / max) * ih;
                                const top = y(acc + p.v);
                                acc += p.v;
                                const last = j === parts.length - 1;
                                const hh = Math.max(0, h - (j > 0 ? 2 : 0)); // 2px surface gap above the part below
                                return last
                                    ? <path key={p.s.key} d={topPath(cx - bw / 2, top, bw, hh)} fill={p.s.color} />
                                    : <rect key={p.s.key} x={cx - bw / 2} y={top} width={bw} height={hh} fill={p.s.color} />;
                            })}
                            {(i % labelEvery === 0 || i === n - 1) && <text x={cx} y={height - 6} textAnchor="middle" fontSize="11" fill={C.ink2}>{labelFmt(r[labelKey])}</text>}
                        </g>
                    );
                })}
            </svg>
            {hover !== null && (
                <Tip
                    x={pad.l + band * hover + band / 2} y={4} width={w}
                    title={titleFmt(rows[hover][labelKey])}
                    rows={[...series.map((s) => ({ label: s.label, value: fmt(rows[hover][s.key]), color: series.length > 1 ? s.color : null })), ...(series.length > 1 ? [{ label: "Total", value: fmt(totals[hover]) }] : [])]}
                />
            )}
        </div>
    );
}

/** Ranked bars, one hue: name, bar and figure on each row (a meter list). */
export function BarList({ rows, max: forcedMax, color = C.blue, empty = "Nothing yet", valueFmt = num }) {
    const [hover, setHover] = useState(null);
    const max = forcedMax || Math.max(1, ...rows.map((r) => r.value));
    if (!rows.length) return <p className="py-6 text-center text-sm text-slate-400">{empty}</p>;
    return (
        <ul className="space-y-2.5">
            {rows.map((r, i) => (
                <li key={r.key ?? r.label} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} className="group">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate text-slate-700">{r.icon}{r.label}</span>
                        <span className="shrink-0 tabular-nums font-semibold text-slate-900">{valueFmt(r.value)}</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full" style={{ background: C.track }}>
                        <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.max(r.value > 0 ? 2 : 0, (r.value / max) * 100)}%`, background: r.color || color, opacity: hover === null || hover === i ? 1 : 0.6 }} />
                    </div>
                    {r.sub && <p className={`mt-0.5 text-[11px] text-slate-500 ${hover === i ? "" : "line-clamp-1"}`}>{r.sub}</p>}
                </li>
            ))}
        </ul>
    );
}

/** Steps of the booking journey: bar = share of the first step; % = kept from the step before. */
export function Funnel({ steps }) {
    const first = steps[0]?.n || 0;
    return (
        <ol className="space-y-3">
            {steps.map((s, i) => {
                const prev = i ? steps[i - 1].n : 0;
                return (
                    <li key={s.key}>
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                            <span className="text-slate-700"><b className="mr-1.5 text-slate-400">{i + 1}</b>{s.label}</span>
                            <span className="shrink-0 tabular-nums"><b className="text-slate-900">{num(s.n)}</b>{i > 0 && <span className="ml-1.5 text-xs text-slate-500">{pct(s.n, prev)} of step {i}</span>}</span>
                        </div>
                        <div className="mt-1 h-3 overflow-hidden rounded-full" style={{ background: C.track }}>
                            <div className="h-full rounded-full" style={{ width: `${first ? Math.max(s.n ? 1.5 : 0, (s.n / first) * 100) : 0}%`, background: RAMP[Math.min(7, 7 - i)] }} />
                        </div>
                    </li>
                );
            })}
        </ol>
    );
}

/** Tiny trend line for table rows. */
export function Sparkline({ values, width = 92, height = 26, color = C.blue }) {
    const max = Math.max(1, ...values);
    const n = values.length;
    if (n < 2) return null;
    const pts = values.map((v, i) => `${(i * (width - 4)) / (n - 1) + 2},${height - 3 - (v / max) * (height - 6)}`);
    const total = values.reduce((a, v) => a + v, 0);
    return (
        <svg width={width} height={height} aria-hidden="true">
            <line x1="2" x2={width - 2} y1={height - 3} y2={height - 3} stroke={C.grid} strokeWidth="1" />
            {total > 0 && <path d={`M${pts.join(" L")}`} fill="none" stroke={color} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />}
        </svg>
    );
}

/** One whole split into parts: a tall segmented bar with a legend of names and shares. */
export function SegBar({ parts, fmt = num }) {
    const total = parts.reduce((a, p) => a + p.value, 0);
    const shown = parts.filter((p) => p.value > 0);
    return (
        <div className="space-y-2.5">
            <div className="flex h-7 w-full gap-[2px] overflow-hidden rounded-lg" style={{ background: total ? "transparent" : C.track }}>
                {shown.map((p) => {
                    const share = p.value / total;
                    return (
                        <div key={p.label} title={`${p.label}: ${fmt(p.value)} (${pct(p.value, total)})`} className="flex h-full items-center justify-center text-[11px] font-bold text-white first:rounded-l-lg last:rounded-r-lg" style={{ width: `${share * 100}%`, background: p.color }}>
                            {share >= 0.12 ? pct(p.value, total) : ""}
                        </div>
                    );
                })}
            </div>
            <Legend items={parts.map((p) => ({ label: p.label, color: p.color, total: `${fmt(p.value)} · ${pct(p.value, total)}` }))} />
        </div>
    );
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** Weekday × hour, one blue ramp (darker = more). */
export function Heatmap({ grid, unit = "visits" }) {
    const [hover, setHover] = useState(null);
    const max = Math.max(1, ...grid.flat());
    const shade = (v) => (v <= 0 ? RAMP[0] : RAMP[Math.min(7, 1 + Math.floor((v / max) * 6.99))]);
    return (
        <div className="relative">
            <div className="overflow-x-auto">
                <div className="grid min-w-[560px] grid-cols-[36px_repeat(24,minmax(0,1fr))] gap-[2px] text-[10px] text-slate-500">
                    <span />
                    {Array.from({ length: 24 }, (_, h) => <span key={h} className="text-center">{h % 3 === 0 ? `${h}` : ""}</span>)}
                    {grid.map((row, d) => [
                        <span key={`d${d}`} className="flex items-center">{DAYS[d]}</span>,
                        ...row.map((v, h) => (
                            <span
                                key={`${d}-${h}`}
                                onPointerEnter={() => setHover({ d, h, v })}
                                onPointerLeave={() => setHover(null)}
                                className={`h-5 rounded-[3px] ${hover && hover.d === d && hover.h === h ? "ring-2 ring-slate-900/60" : ""}`}
                                style={{ background: shade(v) }}
                            />
                        )),
                    ])}
                </div>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3 text-[11px] text-slate-500">
                <span>{hover ? <><b className="text-slate-900">{num(hover.v)}</b> {unit} · {DAYS[hover.d]} {String(hover.h).padStart(2, "0")}:00–{String(hover.h + 1).padStart(2, "0")}:00</> : "Point at a square to see the number"}</span>
                <span className="flex items-center gap-1">Fewer{RAMP.slice(1).map((c) => <span key={c} className="h-2.5 w-3 rounded-[2px]" style={{ background: c }} />)}More</span>
            </div>
        </div>
    );
}

/** ▲ 12% / ▼ 8% against the period before (icon + words, never colour alone). */
export function Delta({ cur, prev, invert = false }) {
    if (!prev && !cur) return <span className="text-[11px] text-slate-400">no data yet</span>;
    if (!prev) return <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700"><ArrowUpRight className="h-3 w-3" />new</span>;
    const d = Math.round(((cur - prev) / prev) * 100);
    if (d === 0) return <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-500"><Minus className="h-3 w-3" />same</span>;
    const good = invert ? d < 0 : d > 0;
    const I = d > 0 ? ArrowUpRight : ArrowDownRight;
    return <span className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${good ? "text-emerald-700" : "text-rose-600"}`}><I className="h-3 w-3" />{Math.abs(d)}%</span>;
}
