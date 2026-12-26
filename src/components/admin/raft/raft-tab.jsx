"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { Waves, X, RefreshCw, Video, Users, Sailboat, PartyPopper } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { fetchRaftBoard, RaftLegend, SlotRafts } from "./raft-boat";
import s from "./raft.module.css";

/*
 * The raft tab on every panel page: today's rafting guests (walk-ins too), raft by raft, in their
 * saved rafts (services/raftSeats.js). Moves, pins and holds are on the Raft board (/admin/raft-board).
 * Checks every minute and pops a notice when new guests join a slot or a raft gets full.
 * The booking form can ask for a fresh look with: window.dispatchEvent(new Event("ym-raft-refresh"))
 */

const POLL_MS = 60 * 1000;

const istDate = (addDays = 0) => {
    const d = new Date(Date.now() + 5.5 * 3600 * 1000 + addDays * 86400 * 1000);
    return d.toISOString().slice(0, 10);
};

const niceDate = (key) => {
    if (key === istDate(0)) return "Today";
    if (key === istDate(1)) return "Tomorrow";
    const d = new Date(`${key}T00:00:00Z`);
    return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
};

/** What changed since the last look: new guests per slot, rafts that just became full. */
const changesOf = (before, after) => {
    if (!before || !after || before.date !== after.date) return [];
    const seen = new Set();
    const fullBefore = new Set();
    for (const g of before.groups) {
        for (const rf of g.rafts) {
            for (const x of rf.guests) seen.add(x.ref);
            if (rf.full) fullBefore.add(`${g.key}#${rf.guests.map((x) => x.ref).sort().join(",")}`);
        }
    }
    const out = [];
    for (const g of after.groups) {
        const where = `${g.company} · ${g.km} km · ${g.time || "no slot"}`;
        const fresh = g.rafts.flatMap((rf) => rf.guests.filter((x) => !x.isNew && !seen.has(x.ref)));
        if (fresh.length) {
            const people = fresh.reduce((n, x) => n + x.persons, 0);
            const video = fresh.reduce((n, x) => n + x.video, 0);
            out.push({ kind: "join", title: `${people} new rafting ${people === 1 ? "guest" : "guests"}`, text: `${where}${video ? ` · ${video} with video` : ""}` });
        }
        for (const rf of g.rafts) {
            if (!rf.full) continue;
            const sig = `${g.key}#${rf.guests.map((x) => x.ref).sort().join(",")}`;
            if (!fullBefore.has(sig)) out.push({ kind: "full", title: `Raft ${rf.number} is full (${rf.seats}/${g.size})`, text: where });
        }
    }
    return out;
};

export default function RaftTab() {
    const { user } = useAuth();
    const pathname = usePathname();
    const [open, setOpen] = useState(false);
    const [date, setDate] = useState(istDate(0));
    const [board, setBoard] = useState(null); // the date shown in the drawer
    const [today, setToday] = useState(null); // badge + notices
    const [loading, setLoading] = useState(false);
    const [unseen, setUnseen] = useState(0);
    const lastToday = useRef(null);
    const openRef = useRef(false);
    useEffect(() => { openRef.current = open; }, [open]);

    const enabled = Boolean(user) && pathname !== "/login";

    const checkToday = useCallback(async () => {
        const data = await fetchRaftBoard({ date: istDate(0) });
        if (!data) return;
        const changes = changesOf(lastToday.current, data);
        lastToday.current = data;
        setToday(data);
        if (!changes.length) return;
        if (!openRef.current) setUnseen((n) => n + changes.length);
        for (const c of changes.slice(0, 4)) {
            const show = c.kind === "full" ? toast.success : toast;
            show(c.kind === "full" ? `🎉 ${c.title}` : `🛶 ${c.title}`, {
                description: c.text,
                duration: 9000,
                action: { label: "View", onClick: () => { setDate(istDate(0)); setOpen(true); } },
            });
        }
    }, []);

    // Today's rafts: on load, every minute (when the page is on screen) and on "ym-raft-refresh".
    useEffect(() => {
        if (!enabled) return undefined;
        let alive = true;
        const run = () => { if (alive && document.visibilityState === "visible") checkToday(); };
        const first = setTimeout(run, 1500);
        const timer = setInterval(run, POLL_MS);
        document.addEventListener("visibilitychange", run);
        window.addEventListener("ym-raft-refresh", run);
        return () => {
            alive = false;
            clearTimeout(first);
            clearInterval(timer);
            document.removeEventListener("visibilitychange", run);
            window.removeEventListener("ym-raft-refresh", run);
        };
    }, [enabled, checkToday]);

    // The drawer's date.
    const [nonce, setNonce] = useState(0);
    useEffect(() => {
        if (!open || !enabled) return undefined;
        let alive = true;
        const load = async () => {
            setLoading(true);
            const data = await fetchRaftBoard({ date });
            if (!alive) return;
            setBoard(data);
            setLoading(false);
        };
        load();
        return () => { alive = false; };
    }, [open, date, nonce, enabled, today]);

    useEffect(() => {
        if (!open) return undefined;
        const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open]);

    if (!enabled) return null;

    const sum = today?.summary;
    const badge = sum?.guests || 0;
    const shown = board?.date === date ? board : null;

    const openDrawer = () => { setUnseen(0); setOpen(true); };

    return (
        <>
            <button
                onClick={openDrawer}
                aria-label="Rafts today"
                className="group fixed right-0 top-1/2 z-[60] -translate-y-1/2 rounded-l-2xl bg-gradient-to-b from-sky-500 via-blue-600 to-pink-500 py-3 pl-2 pr-1.5 text-white shadow-[0_10px_30px_rgba(37,99,235,0.45)] transition hover:pr-3"
            >
                <span className="relative flex flex-col items-center gap-2">
                    <Waves className="h-4 w-4" />
                    <span className={`${s.tab} text-[11px] font-bold uppercase tracking-[0.18em]`}>Rafts</span>
                    <span className="min-w-[22px] rounded-full bg-white px-1.5 py-0.5 text-center text-[11px] font-black text-blue-700">{badge}</span>
                    {unseen > 0 && (
                        <span className="absolute -left-3 -top-3 flex h-4 w-4">
                            <span className={`${s.ping} absolute inline-flex h-full w-full rounded-full bg-amber-400`} />
                            <span className="relative inline-flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[9px] font-black text-slate-900">{unseen > 9 ? "9+" : unseen}</span>
                        </span>
                    )}
                </span>
            </button>

            {open && createPortal(
                <div className="fixed inset-0 z-[85]" role="dialog" aria-modal="true" aria-label="Rafts">
                    <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
                    <div className="absolute inset-y-0 right-0 flex w-[min(40rem,100vw)] flex-col bg-slate-50 shadow-2xl">
                        <div className="bg-gradient-to-r from-sky-600 via-blue-700 to-pink-600 px-5 pb-4 pt-5 text-white">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-sky-100">YatriMap rafting</p>
                                    <h3 className="mt-1 text-2xl font-bold">Rafts · {niceDate(date)}</h3>
                                    <p className="mt-1 text-xs text-sky-100">Every guest in their saved raft: TouristGo, agents, packages and company walk-ins.</p>
                                    <Link href="/admin/raft-board" onClick={() => setOpen(false)} className="mt-2 inline-flex rounded-full bg-white px-3 py-1 text-[11px] font-black text-blue-700 hover:bg-sky-50">Open Raft board · move groups →</Link>
                                </div>
                                <div className="flex gap-2">
                                    <button onClick={() => setNonce((n) => n + 1)} aria-label="Refresh" className="rounded-full bg-white/15 p-2 hover:bg-white/25"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /></button>
                                    <button onClick={() => setOpen(false)} aria-label="Close" className="rounded-full bg-white/15 p-2 hover:bg-white/25"><X className="h-4 w-4" /></button>
                                </div>
                            </div>
                            <div className="mt-4 flex flex-wrap items-center gap-2">
                                {[0, 1].map((d) => {
                                    const key = istDate(d);
                                    return (
                                        <button key={d} onClick={() => setDate(key)} className={`rounded-full px-3 py-1.5 text-xs font-bold ${date === key ? "bg-white text-blue-700" : "bg-white/15 text-white hover:bg-white/25"}`}>
                                            {d === 0 ? "Today" : "Tomorrow"}
                                        </button>
                                    );
                                })}
                                <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="rounded-full border-0 bg-white/15 px-3 py-1.5 text-xs font-semibold text-white [color-scheme:dark]" />
                            </div>
                            {shown && (
                                <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                                    {[
                                        { icon: Users, n: shown.summary.guests, label: "guests" },
                                        { icon: Video, n: shown.summary.video, label: "video" },
                                        { icon: Sailboat, n: shown.summary.rafts, label: "rafts" },
                                        { icon: PartyPopper, n: shown.summary.full, label: "full" },
                                    ].map((t) => (
                                        <div key={t.label} className="rounded-2xl bg-white/12 px-2 py-2 ring-1 ring-white/20">
                                            <t.icon className="mx-auto h-4 w-4 text-sky-100" />
                                            <p className="mt-1 text-lg font-black leading-none">{t.n}</p>
                                            <p className="text-[10px] uppercase tracking-wider text-sky-100">{t.label}</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="flex-1 space-y-3 overflow-y-auto p-4">
                            <RaftLegend withHeld withArrived />
                            {!shown && <p className="py-10 text-center text-sm text-slate-500">{loading ? "Loading rafts…" : "Could not load the rafts. Try refresh."}</p>}
                            {shown && shown.groups.length === 0 && (
                                <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center">
                                    <Waves className="mx-auto h-8 w-8 text-sky-400" />
                                    <p className="mt-2 text-sm font-semibold text-slate-700">No rafting guests on {niceDate(date).toLowerCase() === "today" ? "today" : niceDate(date)}</p>
                                </div>
                            )}
                            {shown?.groups.map((g) => <SlotRafts key={g.key} group={g} />)}
                        </div>
                    </div>
                </div>,
                document.body,
            )}
        </>
    );
}
