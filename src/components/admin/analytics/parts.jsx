"use client";

import { Info } from "lucide-react";
import { Delta, Sparkline, num } from "./charts";

/** A white panel with a heading line. */
export function Card({ title, sub, right, children, className = "" }) {
    return (
        <section className={`min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 ${className}`}>
            {(title || right) && (
                <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                        {title && <h3 className="text-[15px] font-bold text-slate-900">{title}</h3>}
                        {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
                    </div>
                    {right}
                </div>
            )}
            {children}
        </section>
    );
}

/** A headline number: label, big value, change against the period before, a small trend. */
export function Stat({ label, value, sub, cur, prev, invert, spark, icon: Icon }) {
    return (
        <div className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
                <p className="flex min-w-0 items-start gap-1.5 text-xs font-semibold leading-snug text-slate-500">
                    {Icon && <Icon className="mt-px h-3.5 w-3.5 shrink-0 text-slate-400" />}
                    {label}
                </p>
                {prev !== undefined && <span className="shrink-0"><Delta cur={cur} prev={prev} invert={invert} /></span>}
            </div>
            <div className="mt-1.5 flex items-end justify-between gap-2">
                <p className="text-2xl font-extrabold tabular-nums tracking-tight text-slate-900">{value}</p>
                {spark && <Sparkline values={spark} width={76} height={28} />}
            </div>
            {sub && <p className="mt-1 text-[11px] leading-snug text-slate-500">{sub}</p>}
        </div>
    );
}

export function Note({ children, tone = "slate" }) {
    const tones = {
        slate: "border-slate-200 bg-slate-50 text-slate-600",
        amber: "border-amber-200 bg-amber-50 text-amber-900",
        teal: "border-teal-200 bg-teal-50 text-teal-900",
    };
    return (
        <div className={`flex gap-2 rounded-2xl border px-3.5 py-3 text-xs leading-relaxed ${tones[tone]}`}>
            <Info className="mt-0.5 h-4 w-4 shrink-0 opacity-70" />
            <div className="min-w-0">{children}</div>
        </div>
    );
}

/** Row of choice chips. */
export function Chips({ value, onChange, options, size = "md" }) {
    return (
        <div className="flex flex-wrap gap-1.5">
            {options.map((o) => {
                const on = value === o.value;
                return (
                    <button
                        key={o.value}
                        type="button"
                        onClick={() => onChange(o.value)}
                        className={`rounded-full border font-semibold transition ${size === "sm" ? "px-2.5 py-1 text-[11px]" : "px-3 py-1.5 text-xs"} ${on ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}
                    >
                        {o.label}
                        {o.count !== undefined && <span className={`ml-1 tabular-nums ${on ? "text-white/70" : "text-slate-400"}`}>{num(o.count)}</span>}
                    </button>
                );
            })}
        </div>
    );
}

/** "5 min ago" against the report's own clock (`now`), so the page stays pure while rendering. */
export const ago = (when, now) => {
    if (!when) return "";
    const s = Math.max(0, Math.round((now - new Date(when).getTime()) / 1000));
    if (s < 60) return "just now";
    const m = Math.round(s / 60);
    if (m < 60) return `${m} min ago`;
    const h = Math.round(m / 60);
    if (h < 24) return `${h} h ago`;
    const d = Math.round(h / 24);
    return d === 1 ? "yesterday" : `${d} days ago`;
};

export const dateTime = (when) =>
    when ? new Date(when).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "—";

/** Phone from a WhatsApp log ("whatsapp:+9198…" → "+91 98…"). */
export const phone = (to) => {
    const p = String(to || "").replace(/^whatsapp:/i, "");
    const m = p.match(/^\+91(\d{5})(\d{5})$/);
    return m ? `+91 ${m[1]} ${m[2]}` : p;
};

/** Save rows as a CSV file (opens in Excel). */
export const downloadCsv = (name, header, rows) => {
    const cell = (v) => {
        const s = String(v ?? "");
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const text = [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
};

export const Th = ({ children, right }) => <th className={`whitespace-nowrap px-3 py-2.5 text-[11px] font-bold uppercase tracking-wide text-slate-500 ${right ? "text-right" : "text-left"}`}>{children}</th>;
export const Td = ({ children, right, className = "" }) => <td className={`px-3 py-2.5 align-middle ${right ? "text-right tabular-nums" : ""} ${className}`}>{children}</td>;
