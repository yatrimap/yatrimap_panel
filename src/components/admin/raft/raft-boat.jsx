"use client";

import { User, Video, Check } from "lucide-react";
import { buildBackendUrl, adminAuthHeaders } from "@/lib/api-url";
import s from "./raft.module.css";

/*
 * Rafts seat by seat (panel): a 3D raft per 8 seats.
 *   blue  = only rafting · pink = with video · dashed = empty · amber ring = the booking being made
 */

/** GET /admin/raft-offer/board — YatriMap's rafting guests on a date, raft by raft. */
export async function fetchRaftBoard(params) {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "" && v !== false).map(([k, v]) => [k, v === true ? "1" : String(v)]));
    try {
        const res = await fetch(buildBackendUrl(`/admin/raft-offer/board?${q.toString()}`), { credentials: "include", headers: adminAuthHeaders() });
        const json = await res.json().catch(() => ({}));
        return res.ok && json.success !== false ? json.data : null;
    } catch {
        return null;
    }
}

export const inr = (n) => `₹${Math.max(0, Math.round(Number(n) || 0)).toLocaleString("en-IN")}`;

/** Seats in sitting order: each group together, its video people first. */
const seatsOf = (raft, size) => {
    const seats = [];
    for (const g of raft.guests) {
        for (let i = 0; i < g.persons; i++) seats.push({ kind: i < g.video ? "video" : "plain", guest: g });
    }
    while (seats.length < size) seats.push({ kind: "empty" });
    return seats.slice(0, size);
};

const seatTitle = (seat) => {
    if (seat.kind === "empty") return "Empty seat";
    const g = seat.guest;
    const who = g.isNew ? "This booking" : `${g.name || "Guest"} · ${g.ref}`;
    return `${who} · ${g.persons} ${g.persons === 1 ? "person" : "people"}${g.source && !g.isNew ? ` · ${g.source}` : ""} · ${seat.kind === "video" ? "with video" : "only rafting"}`;
};

export function RaftBoat({ raft, size = 8 }) {
    const seats = seatsOf(raft, size);
    const full = raft.seats >= size;
    return (
        <div className={`${s.water} ${full ? s.waterFull : ""}`}>
            {full && (
                <>
                    <span className={s.ribbon}><Check size={11} strokeWidth={3} /> FULL</span>
                    <span className={s.shine} />
                    <span className={s.spark} style={{ left: "12%", top: "18%" }} />
                    <span className={s.spark} style={{ left: "78%", top: "70%", animationDelay: "0.8s" }} />
                    <span className={s.spark} style={{ left: "46%", top: "10%", animationDelay: "1.6s" }} />
                </>
            )}
            <div className={s.scene}>
                <div className={`${s.raft} ${full ? s.full : ""}`}>
                    <div className={s.tube} />
                    <div className={s.floor}>
                        <div className={s.thwarts}>
                            {Array.from({ length: Math.max(1, Math.ceil(size / 2) - 1) }, (_, i) => <span key={i} />)}
                        </div>
                    </div>
                    <div className={s.seats} style={{ gridTemplateColumns: `repeat(${Math.ceil(size / 2)}, 1fr)` }}>
                        {seats.map((seat, i) => (
                            <div key={i} title={seatTitle(seat)} className={`${s.seat} ${s[seat.kind]} ${seat.guest?.isNew ? s.isNew : ""}`}>
                                {seat.kind !== "empty" && <User className={s.icon} strokeWidth={2.6} />}
                                {seat.kind === "video" && <span className={s.cam}><Video strokeWidth={2.6} /></span>}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}

export function RaftLegend({ withNew = false }) {
    const dot = (cls, label) => (
        <span className="flex items-center gap-1.5">
            <span className={`inline-block h-3 w-3 rounded-full ${cls}`} /> {label}
        </span>
    );
    return (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-slate-600">
            {dot("bg-gradient-to-br from-blue-300 to-blue-700", "Only rafting")}
            {dot("bg-gradient-to-br from-pink-300 to-pink-700", "With video")}
            {dot("border-2 border-dashed border-slate-300 bg-white", "Empty")}
            {withNew && dot("bg-white ring-2 ring-amber-400", "This booking")}
        </div>
    );
}

/** One departure (company · km · slot): its counts and its rafts side by side. */
export function SlotRafts({ group, highlight = false, footer = null }) {
    const realRafts = group.rafts.filter((rf) => rf.guests.some((g) => !g.isNew));
    const full = realRafts.filter((rf) => rf.full).length;
    return (
        <div className={`@container rounded-2xl border bg-white p-3 ${highlight ? "border-amber-300 shadow-[0_8px_30px_rgba(245,158,11,0.18)]" : "border-slate-200"}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">{group.company}</p>
                    <p className="text-xs text-slate-500">{group.km} km · {group.time || "No slot"}{group.dealOn ? ` · full raft ${inr(group.raftCost)}` : ""}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">{group.guests} {group.guests === 1 ? "guest" : "guests"}</span>
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-blue-700">{group.plainGuests} rafting</span>
                    <span className="rounded-full bg-pink-50 px-2 py-0.5 text-pink-700">{group.videoGuests} video</span>
                    {full > 0 && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-700">{full} full</span>}
                </div>
            </div>
            <div className="mt-3 grid gap-3 @lg:grid-cols-2">
                {group.rafts.map((rf) => (
                    <div key={rf.number}>
                        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                            <span>Raft {rf.number}</span>
                            <span className={rf.full ? "text-emerald-600" : rf.left <= 2 ? "text-amber-600" : ""}>
                                {rf.seats}/{group.size}{rf.full ? " · full" : ` · ${rf.left} left`}
                            </span>
                        </div>
                        <RaftBoat raft={rf} size={group.size} />
                    </div>
                ))}
            </div>
            {footer}
        </div>
    );
}
