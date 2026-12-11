"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, MoreVertical, Search, X } from "lucide-react";
import { Modal, Portal } from "@/components/admin/marketing/ui";
import { TONES } from "@/lib/bookings";

export function Pill({ tone = "slate", children, className = "" }) {
    return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${TONES[tone] || TONES.slate} ${className}`}>{children}</span>;
}

export function Chip({ active, onClick, children, count, tone = "dark" }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-semibold transition ${active ? `${tone === "teal" ? "bg-teal-700" : "bg-slate-900"} text-white shadow-sm` : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}
        >
            {children}
            {count !== undefined && <span className={`rounded-full px-1.5 text-[11px] ${active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"}`}>{count}</span>}
        </button>
    );
}

export function ChipRow({ children }) {
    return <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">{children}</div>;
}

/** Search box that reports the text 350 ms after typing stops. */
export function SearchBox({ value, onChange, placeholder }) {
    const [text, setText] = useState(value);
    const [seen, setSeen] = useState(value);
    if (seen !== value) { setSeen(value); setText(value); } // the search was changed from outside (e.g. a link)
    useEffect(() => {
        if (text === value) return undefined;
        const t = setTimeout(() => onChange(text), 350);
        return () => clearTimeout(t);
    }, [text, value, onChange]);
    return (
        <div className="relative w-full min-w-0 sm:w-auto sm:max-w-xs sm:flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-8 text-sm outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500" />
            {text && <button type="button" onClick={() => { setText(""); onChange(""); }} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100" aria-label="Clear search"><X className="h-3.5 w-3.5" /></button>}
        </div>
    );
}

const WHEN_CHIPS = [["all", "All dates"], ["today", "Today"], ["tomorrow", "Tomorrow"], ["week", "Next 7 days"], ["upcoming", "Upcoming"], ["past", "Past"]];

/** Date chips + a day picker + which date they mean (trip day / day it was booked). */
export function DateFilter({ when, date, by, onChange, tripWord = "Trip date" }) {
    const booked = by === "booked";
    const chips = booked ? WHEN_CHIPS.filter(([k]) => !["tomorrow", "week", "upcoming"].includes(k)) : WHEN_CHIPS;
    return (
        <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex shrink-0 rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
                <button type="button" onClick={() => onChange({ by: "trip", when: booked && when !== "all" ? "all" : when })} className={`rounded-lg px-2.5 py-1.5 ${!booked ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>{tripWord}</button>
                <button type="button" onClick={() => onChange({ by: "booked", when: ["tomorrow", "week", "upcoming"].includes(when) ? "all" : when })} className={`rounded-lg px-2.5 py-1.5 ${booked ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>Booked on</button>
            </div>
            <ChipRow>
                {chips.map(([k, label]) => <Chip key={k} active={when === k} onClick={() => onChange({ when: k, date: "" })}>{label}</Chip>)}
                <label className={`flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-semibold ring-1 ${when === "date" ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-600 ring-slate-200"}`}>
                    <input type="date" value={when === "date" ? date : ""} onChange={(e) => e.target.value && onChange({ when: "date", date: e.target.value })} className="w-[7.5rem] bg-transparent text-[13px] outline-none [color-scheme:light]" />
                </label>
            </ChipRow>
        </div>
    );
}

export function Pager({ page, pages, total, limit, onPage, noun = "bookings" }) {
    if (!total) return null;
    const from = (page - 1) * limit + 1;
    const to = Math.min(total, page * limit);
    return (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-500">
            <span>{from}–{to} of <b className="text-slate-800">{total}</b> {noun}</span>
            <div className="flex items-center gap-2">
                <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 disabled:opacity-40"><ChevronLeft className="h-4 w-4" />Previous</button>
                <span className="text-xs">Page {page} of {pages}</span>
                <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 disabled:opacity-40">Next<ChevronRight className="h-4 w-4" /></button>
            </div>
        </div>
    );
}

export function Loading({ rows = 6 }) {
    return <div className="space-y-2 p-4">{Array.from({ length: rows }, (_, i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-slate-100" />)}</div>;
}

export function Empty({ title, hint, onReset }) {
    return (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <Search className="h-9 w-9 text-slate-300" />
            <p className="mt-3 font-semibold text-slate-700">{title}</p>
            {hint && <p className="mt-1 text-sm text-slate-400">{hint}</p>}
            {onReset && <button type="button" onClick={onReset} className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Clear filters</button>}
        </div>
    );
}

export function ErrorBox({ message, onRetry }) {
    return (
        <div className="m-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <span>{message}</span>
            {onRetry && <button type="button" onClick={onRetry} className="rounded-lg bg-white px-3 py-1.5 font-semibold text-rose-700 ring-1 ring-rose-200">Try again</button>}
        </div>
    );
}

/** ⋮ menu rendered on <body>, so a scrolling table never cuts it off. items: [{ label, icon, onClick, tone, hidden }] */
export function ActionMenu({ items, label = "More actions" }) {
    const [open, setOpen] = useState(false);
    const [pos, setPos] = useState(null);
    const btn = useRef(null);
    const menu = useRef(null);
    const shown = items.filter((i) => i && !i.hidden);
    useLayoutEffect(() => {
        if (!open || !btn.current) return;
        const r = btn.current.getBoundingClientRect();
        const h = menu.current?.offsetHeight || 0;
        const below = window.innerHeight - r.bottom > h + 12;
        setPos({ top: below ? r.bottom + 6 : Math.max(8, r.top - h - 6), right: Math.max(8, window.innerWidth - r.right) });
    }, [open]);
    useEffect(() => {
        if (!open) return undefined;
        const close = (e) => { if (!menu.current?.contains(e.target) && !btn.current?.contains(e.target)) setOpen(false); };
        const esc = (e) => { if (e.key === "Escape") setOpen(false); };
        const scroll = () => setOpen(false);
        document.addEventListener("mousedown", close);
        window.addEventListener("keydown", esc);
        window.addEventListener("scroll", scroll, true);
        return () => { document.removeEventListener("mousedown", close); window.removeEventListener("keydown", esc); window.removeEventListener("scroll", scroll, true); };
    }, [open]);
    if (!shown.length) return null;
    return (
        <>
            <button ref={btn} type="button" onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }} className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label={label}><MoreVertical className="h-4 w-4" /></button>
            {open && (
                <Portal>
                    <div ref={menu} style={{ position: "fixed", top: pos?.top ?? -9999, right: pos?.right ?? 0 }} className="z-[75] min-w-[200px] overflow-hidden rounded-2xl bg-white py-1.5 shadow-2xl ring-1 ring-slate-200">
                        {shown.map((i) => {
                            const I = i.icon;
                            return (
                                <button key={i.label} type="button" onClick={(e) => { e.stopPropagation(); setOpen(false); i.onClick(); }} className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm font-medium hover:bg-slate-50 ${i.tone === "red" ? "text-rose-600" : i.tone === "violet" ? "text-violet-700" : "text-slate-700"}`}>
                                    {I && <I className="h-4 w-4 shrink-0 opacity-80" />}{i.label}
                                </button>
                            );
                        })}
                    </div>
                </Portal>
            )}
        </>
    );
}

/** "Are you sure?" with an optional reason box. */
export function ConfirmDialog({ open, title, children, confirmLabel, tone = "dark", reason, reasonRequired = false, reasonPlaceholder = "Reason (saved on the booking)", busy, onConfirm, onClose }) {
    const [text, setText] = useState("");
    const [wasOpen, setWasOpen] = useState(open);
    if (wasOpen !== open) { setWasOpen(open); if (open) setText(""); } // a fresh reason box each time it opens
    const blocked = busy || (reasonRequired && text.trim().length < 3);
    return (
        <Modal open={open} onClose={busy ? () => {} : onClose} title={title}>
            <div className="space-y-4 text-sm text-slate-600">
                {children}
                {reason && <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} placeholder={reasonPlaceholder} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-teal-500 focus:bg-white" />}
                <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={onClose} disabled={busy} className="rounded-2xl border border-slate-200 bg-white py-3 font-bold text-slate-700 disabled:opacity-50">Back</button>
                    <button type="button" disabled={blocked} onClick={() => onConfirm(text.trim())} className={`flex items-center justify-center gap-2 rounded-2xl py-3 font-bold text-white disabled:opacity-50 ${tone === "red" ? "bg-rose-600" : tone === "green" ? "bg-emerald-600" : "bg-slate-900"}`}>
                        {busy && <Loader2 className="h-4 w-4 animate-spin" />}{confirmLabel}
                    </button>
                </div>
            </div>
        </Modal>
    );
}

export function Field({ label, children }) {
    return (
        <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
            <div className="mt-0.5 break-words text-sm text-slate-800">{children || <span className="text-slate-300">—</span>}</div>
        </div>
    );
}

export function Box({ title, icon: I, children, className = "" }) {
    return (
        <div className={`rounded-2xl border border-slate-200 bg-white p-4 ${className}`}>
            <p className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">{I && <I className="h-4 w-4 text-teal-600" />}{title}</p>
            <div className="space-y-2.5">{children}</div>
        </div>
    );
}

/** Total · paid · left to pay, stacked. */
export function MoneyCell({ total, paid, balance, paidWord = "Paid" }) {
    return (
        <div className="text-right">
            <p className="font-bold text-slate-900">₹{Math.round(Number(total) || 0).toLocaleString("en-IN")}</p>
            {Number(paid) > 0 && <p className="text-[11px] font-semibold text-emerald-600">{paidWord} ₹{Math.round(Number(paid)).toLocaleString("en-IN")}</p>}
            {Number(balance) > 0 ? <p className="text-[11px] font-semibold text-amber-600">Due ₹{Math.round(Number(balance)).toLocaleString("en-IN")}</p> : Number(total) > 0 && <p className="text-[11px] font-semibold text-emerald-600">Fully paid</p>}
        </div>
    );
}
