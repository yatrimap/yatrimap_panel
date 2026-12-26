"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Check, ChevronDown, Lock, LockOpen, Pause, Phone, RefreshCw, Sailboat, Sparkles, Users, Video, Waves, X } from "lucide-react";
import { api } from "@/lib/bookings";
import { RaftBoat, RaftLegend, Paddles, inr } from "./raft-boat";

/*
 * Raft board (/admin/raft-board): every rafting company's rafts for a day, like bus seats.
 *   - YatriMap seats groups by itself, the best way (most full rafts). The API saves the seats.
 *   - Move a group → it is pinned there (🔒), and so are the groups it joins.
 *   - Auto seating never moves pinned groups, anyone in a raft where a guest has arrived, or
 *     anyone after the departure time.
 *   - Hold seats in a raft for groups you expect; the next bookings that fit take them.
 *   - Each company has its rafts for the whole day (10 unless changed): a raft is free again after
 *     its trip + turnaround.
 * API: services/raftSeats.js (GET /admin/raft-board, POST move / lock / hold / fleet).
 */

const POLL_MS = 60 * 1000;

const istDate = (addDays = 0) => new Date(Date.now() + 5.5 * 3600 * 1000 + addDays * 86400 * 1000).toISOString().slice(0, 10);

const niceDate = (key) => {
    if (key === istDate(0)) return "Today";
    if (key === istDate(1)) return "Tomorrow";
    return new Date(`${key}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
};

const STATUS = {
    upcoming: { label: "Upcoming", cls: "bg-slate-100 text-slate-600" },
    late: { label: "Time passed", cls: "bg-orange-100 text-orange-700" },
    boarding: { label: "Boarding", cls: "bg-amber-100 text-amber-800" },
    running: { label: "Running", cls: "bg-sky-600 text-white" },
    done: { label: "Done", cls: "bg-emerald-100 text-emerald-700" },
    waiting: { label: "Waiting", cls: "bg-slate-100 text-slate-600" },
    ready: { label: "All in", cls: "bg-emerald-100 text-emerald-700" },
    held: { label: "Held", cls: "bg-amber-100 text-amber-800" },
};

function Badge({ status }) {
    const st = STATUS[status] || STATUS.upcoming;
    return (
        <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider ${st.cls}`}>
            {status === "running" && <Waves className="h-3 w-3" />}
            {st.label}
        </span>
    );
}

/** A row of little seats: one dot per seat of a raft. */
function SeatDots({ raft, size }) {
    const dots = [];
    for (const g of raft.guests) for (let i = 0; i < g.persons; i++) dots.push(i < g.arrived ? "in" : i < g.video ? "video" : "plain");
    for (let i = 0; i < (raft.held || 0); i++) dots.push("held");
    while (dots.length < size) dots.push("empty");
    const cls = { in: "bg-emerald-500", video: "bg-pink-500", plain: "bg-blue-500", held: "border border-dashed border-amber-500 bg-amber-100", empty: "border border-dashed border-slate-300" };
    return (
        <span className="flex items-center gap-[3px]">
            {dots.slice(0, size).map((d, i) => <span key={i} className={`h-2.5 w-2.5 rounded-full ${cls[d]}`} />)}
        </span>
    );
}

/** The company's rafts at this departure's time: here, out on another trip, free, over the fleet. */
function FleetStrip({ dep, fleet }) {
    const here = new Map(dep.rafts.map((rf) => [rf.no, rf]));
    const away = new Map(dep.fleetInUse.filter((x) => !x.here).map((x) => [x.no, x]));
    const top = Math.max(fleet.rafts, ...dep.rafts.map((rf) => rf.no), ...dep.fleetInUse.map((x) => x.no));
    return (
        <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Fleet</span>
            {Array.from({ length: top }, (_, i) => i + 1).map((no) => {
                const rf = here.get(no);
                const out = away.get(no);
                const extra = no > fleet.rafts;
                const cls = rf ? (extra ? "bg-red-600 text-white" : rf.full ? "bg-emerald-600 text-white" : "bg-slate-900 text-white")
                    : out ? "bg-slate-200 text-slate-400 line-through"
                        : "border border-dashed border-slate-300 text-slate-400";
                const title = rf ? `Raft ${no}: ${rf.seats}/${dep.size || 8} on this trip${extra ? " — more rafts than the company has" : ""}`
                    : out ? `Raft ${no} is out on the ${out.km} km ${out.time} trip` : `Raft ${no} is free`;
                return (
                    <span key={no} title={title} className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${cls}`}>
                        R{no}{rf ? ` ${rf.seats}/${dep.size || 8}` : ""}
                    </span>
                );
            })}
        </div>
    );
}

/** Move a group: rafts of this departure with room, a free raft, pin / unpin. */
function MoveMenu({ dep, guest, raftNo, size, fleet, busy, onMove, onLock, onClose }) {
    const ref = useRef(null);
    useEffect(() => {
        const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
        const onKey = (e) => { if (e.key === "Escape") onClose(); };
        document.addEventListener("mousedown", onDown);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onDown);
            document.removeEventListener("keydown", onKey);
        };
    }, [onClose]);
    const n = guest.persons;
    const used = new Set(dep.fleetInUse.map((x) => x.no));
    let freeNo = 1;
    while (used.has(freeNo)) freeNo += 1;
    const others = dep.rafts.filter((rf) => rf.no !== raftNo);
    return (
        <div ref={ref} className="absolute right-0 top-full z-30 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-[0_20px_50px_rgba(15,23,42,0.18)]">
            <p className="text-sm font-bold text-slate-900">Move {guest.name?.split(" ")[0] || "group"} · {n} {n === 1 ? "person" : "people"}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-500">The group stays together and keeps its ticket. It is pinned where you put it.</p>
            <div className="mt-2 space-y-1.5">
                {others.map((rf) => {
                    const after = rf.seats + n;
                    const fits = after <= size;
                    return (
                        <button key={rf.no} disabled={!fits || busy} onClick={() => onMove(rf.no)}
                            className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-left text-xs hover:border-slate-900 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-slate-200">
                            <span><b className="text-slate-900">Raft {rf.no}</b> <span className="text-slate-500">{rf.seats}/{size} → {fits ? `${after}/${size}` : "no room"}</span></span>
                            {fits && (after === size
                                ? <span className="whitespace-nowrap rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-black text-white">FULL</span>
                                : <span className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">{size - after} left</span>)}
                        </button>
                    );
                })}
                <button disabled={busy} onClick={() => onMove("new")}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-left text-xs hover:border-slate-900 disabled:opacity-45">
                    <span><b className="text-slate-900">Raft {freeNo}</b> <span className="text-slate-500">empty → {n}/{size} · wait for {size - n} more</span></span>
                    {freeNo > fleet.rafts && <span className="whitespace-nowrap rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">over fleet</span>}
                </button>
            </div>
            <button disabled={busy} onClick={() => onLock(!guest.locked)}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-200 disabled:opacity-45">
                {guest.locked ? <><LockOpen className="h-3.5 w-3.5" /> Unpin — let YatriMap seat it</> : <><Lock className="h-3.5 w-3.5" /> Pin here</>}
            </button>
        </div>
    );
}

/** One group in a raft: seat dots, name, people, where it came from, pin, arrivals, move. */
function GroupRow({ dep, raft, guest, size, fleet, busy, openMenu, setOpenMenu, act }) {
    const key = `${raft.no}:${guest.id}`;
    const open = openMenu === key;
    const dots = [];
    for (let i = 0; i < guest.persons; i++) dots.push(i < guest.video ? "bg-pink-500" : "bg-blue-500");
    return (
        <div className={`relative flex items-center gap-2 rounded-xl border bg-white px-2.5 py-2 ${open ? "border-slate-900" : "border-slate-200"}`}>
            <span className="flex shrink-0 gap-[3px]">{dots.map((c, i) => <span key={i} className={`h-2.5 w-2.5 rounded-full ${c}`} />)}</span>
            <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-[13px] font-bold text-slate-900">
                    <span className="truncate">{guest.name || "Guest"}</span>
                    {guest.locked && <Lock className="h-3 w-3 shrink-0 text-amber-600" aria-label={`Pinned${guest.lockedBy ? ` by ${guest.lockedBy}` : ""}`} />}
                    {guest.arrived > 0 && <span className="shrink-0 whitespace-nowrap rounded-full bg-emerald-100 px-1.5 text-[10px] font-black text-emerald-700">{guest.arrived}/{guest.persons} in</span>}
                </p>
                <p className="truncate text-[11px] text-slate-500">
                    {guest.persons}{guest.split ? ` of ${guest.groupPersons}` : ""} · {guest.source} · {guest.ref}{guest.status === "pending" ? " · not paid yet" : ""}
                </p>
            </div>
            {guest.phone && <a href={`tel:${guest.phone}`} className="shrink-0 text-slate-400 hover:text-slate-700" title={guest.phone}><Phone className="h-3.5 w-3.5" /></a>}
            <button onClick={() => setOpenMenu(open ? null : key)} aria-expanded={open}
                className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold ${open ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"}`}>
                Move <ChevronDown className="h-3 w-3" />
            </button>
            {open && (
                <MoveMenu dep={dep} guest={guest} raftNo={raft.no} size={size} fleet={fleet} busy={busy}
                    onClose={() => setOpenMenu(null)}
                    onMove={(to) => act("move", { bookingId: guest.id, to }, `${guest.name?.split(" ")[0] || "Group"} moved and pinned`)}
                    onLock={(locked) => act("lock", { bookingId: guest.id, locked }, locked ? "Pinned" : "Unpinned — YatriMap seats it again")} />
            )}
        </div>
    );
}

/** Keep seats in a raft for a group you expect. */
function HoldForm({ max, onSave, onCancel, busy }) {
    const [seats, setSeats] = useState(Math.min(2, max));
    const [note, setNote] = useState("");
    return (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-2.5">
            <p className="text-[11px] font-bold text-amber-900">Hold seats for an expected group</p>
            <div className="mt-1.5 flex items-center gap-2">
                <button onClick={() => setSeats((v) => Math.max(1, v - 1))} className="h-7 w-7 rounded-full bg-white text-sm font-black text-amber-900 ring-1 ring-amber-300" aria-label="Fewer seats">−</button>
                <span className="w-6 text-center text-sm font-black text-amber-900">{seats}</span>
                <button onClick={() => setSeats((v) => Math.min(max, v + 1))} className="h-7 w-7 rounded-full bg-white text-sm font-black text-amber-900 ring-1 ring-amber-300" aria-label="More seats">+</button>
                <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} placeholder="For whom? (agent, phone…)"
                    className="min-w-0 flex-1 rounded-lg border border-amber-200 bg-white px-2 py-1 text-xs" />
            </div>
            <div className="mt-2 flex justify-end gap-2">
                <button onClick={onCancel} className="rounded-full px-3 py-1 text-[11px] font-bold text-slate-600 hover:bg-white">Cancel</button>
                <button disabled={busy} onClick={() => onSave(seats, note)} className="rounded-full bg-amber-500 px-3 py-1 text-[11px] font-black text-white hover:bg-amber-600 disabled:opacity-50">Hold {seats}</button>
            </div>
        </div>
    );
}

function RaftCard({ dep, raft, size, fleet, busy, openMenu, setOpenMenu, holding, setHolding, act }) {
    const holds = dep.holds.filter((h) => h.raftNo === raft.no);
    return (
        <div className="min-w-0">
            <div className="mb-1 flex items-center justify-between gap-2 text-[12px] font-bold text-slate-700">
                <span className="flex items-center gap-1.5">Raft {raft.no}
                    {raft.extra && <span className="rounded-full bg-red-100 px-1.5 text-[10px] font-black text-red-700" title="More rafts than the company has">OVER FLEET</span>}
                    {raft.clash && <span className="rounded-full bg-red-100 px-1.5 text-[10px] font-black text-red-700" title="This raft is also out on another trip then">CLASH</span>}
                </span>
                <span className="flex items-center gap-1.5">
                    <span className={raft.full ? "text-emerald-600" : raft.left <= 2 ? "text-amber-600" : "text-slate-500"}>{raft.seats}/{size}{raft.full ? "" : ` · ${raft.left} left`}</span>
                    <Badge status={raft.status} />
                </span>
            </div>
            <RaftBoat raft={raft} size={size} running={raft.status === "running"} />
            {raft.status === "running"
                ? <p className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-sky-700"><Waves className="h-3 w-3" /> Everyone is in: on the river.</p>
                : raft.frozen && <p className="mt-1 text-[10px] text-slate-500">{dep.started ? "Time has passed: nobody here is moved." : "A guest has arrived: nobody here is moved."}</p>}
            <div className="mt-2 space-y-1.5">
                {raft.guests.map((g) => (
                    <GroupRow key={g.id} dep={dep} raft={raft} guest={g} size={size} fleet={fleet} busy={busy} openMenu={openMenu} setOpenMenu={setOpenMenu} act={act} />
                ))}
                {holds.map((h) => (
                    <div key={h.id} className="flex items-center gap-2 rounded-xl border border-dashed border-amber-400 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
                        <Pause className="h-3.5 w-3.5 shrink-0" />
                        <span className="min-w-0 flex-1 truncate"><b>{h.seats} held</b>{h.note ? ` · ${h.note}` : ""}{h.taken?.length ? ` · taken by ${h.taken.map((t) => t.ref).join(", ")}` : ""}</span>
                        <button disabled={busy} onClick={() => act("unhold", { id: h.id }, "Held seats let go")} aria-label="Let the held seats go" className="rounded-full p-0.5 hover:bg-amber-200"><X className="h-3.5 w-3.5" /></button>
                    </div>
                ))}
                {raft.left > 0 && (holding === raft.no
                    ? <HoldForm max={raft.left} busy={busy} onCancel={() => setHolding(null)} onSave={(seats, note) => act("hold", { raftNo: raft.no, seats, note }, `${seats} seats held in Raft ${raft.no}`)} />
                    : <button onClick={() => setHolding(raft.no)} className="flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold text-amber-700 hover:bg-amber-50"><Pause className="h-3 w-3" /> Hold seats</button>)}
            </div>
        </div>
    );
}

function DepartureDetail({ dep, size, busy, act, onFleet }) {
    const [openMenu, setOpenMenu] = useState(null);
    const [holding, setHolding] = useState(null);
    const [fleetEdit, setFleetEdit] = useState(null);
    const used = new Set(dep.fleetInUse.map((x) => x.no));
    let freeNo = 1;
    while (used.has(freeNo)) freeNo += 1;
    const freeCount = Math.max(0, dep.fleet.rafts - used.size);
    const wrapAct = async (kind, body, ok) => {
        const done = await act(kind, { ...body, dep }, ok);
        if (done) {
            setOpenMenu(null);
            setHolding(null);
        }
    };
    return (
        <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="text-lg font-black text-slate-900 sm:text-xl">{dep.company} · {dep.km} km · {dep.time || "No slot"}</h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                        {dep.startLabel ? `Leaves ${dep.startLabel} · rafts back by ${dep.backBy}` : "No departure time in the slot name"}
                        {" · "}
                        {fleetEdit === null
                            ? <button onClick={() => setFleetEdit(String(dep.fleet.rafts))} className="font-semibold text-slate-700 underline decoration-dotted underline-offset-2 hover:text-slate-900">{dep.fleet.rafts} rafts for the day</button>
                            : (
                                <span className="inline-flex items-center gap-1">
                                    <input value={fleetEdit} onChange={(e) => setFleetEdit(e.target.value.replace(/\D/g, "").slice(0, 3))} inputMode="numeric" aria-label="Rafts the company has"
                                        className="w-12 rounded-md border border-slate-300 px-1.5 py-0.5 text-xs font-bold" />
                                    <button disabled={busy} onClick={async () => { if (await onFleet(dep.activityId, Number(fleetEdit))) setFleetEdit(null); }} className="rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white">Save</button>
                                    <button onClick={() => setFleetEdit(null)} className="px-1 text-[11px] text-slate-500">Cancel</button>
                                </span>
                            )}
                        {dep.dealOn ? ` · full raft ${inr(dep.raftCost)}` : ""}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                    <Badge status={dep.status} />
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">{dep.guests} guests</span>
                    <span className="rounded-full bg-pink-50 px-2 py-0.5 text-pink-700">{dep.video} video</span>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700">{dep.full} full</span>
                    {dep.arrived > 0 && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-800">{dep.arrived}/{dep.guests} arrived</span>}
                </div>
            </div>

            <div className="mt-3"><FleetStrip dep={dep} fleet={dep.fleet} /></div>

            {dep.hint && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-emerald-50 px-4 py-3">
                    <p className="flex items-start gap-2 text-sm text-slate-800">
                        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                        <span><b>{dep.hint.extraFull} more full {dep.hint.extraFull === 1 ? "raft" : "rafts"}</b> if you unpin {dep.hint.unlock.map((u) => `${u.name.split(" ")[0] || u.ref} (${u.persons})`).join(", ")}. YatriMap then seats {dep.hint.unlock.length === 1 ? "it" : "them"} the best way.</span>
                    </p>
                    <button disabled={busy} onClick={() => wrapAct("unpinAll", { ids: dep.hint.unlock.map((u) => u.id) }, "Unpinned and seated again")}
                        className="whitespace-nowrap rounded-full bg-emerald-600 px-4 py-2 text-xs font-black text-white hover:bg-emerald-700 disabled:opacity-50">
                        Unpin &amp; fill
                    </button>
                </div>
            )}

            <div className="mt-4 grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(250px,1fr))]">
                {dep.rafts.map((rf) => (
                    <RaftCard key={rf.no} dep={dep} raft={rf} size={size} fleet={dep.fleet} busy={busy} openMenu={openMenu} setOpenMenu={setOpenMenu}
                        holding={holding} setHolding={setHolding} act={wrapAct} />
                ))}
                <div className="flex min-h-[150px] flex-col justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 p-4 text-center">
                    <p className="text-xs font-bold text-slate-500">{freeCount > 0 ? `${freeCount} more ${freeCount === 1 ? "raft is" : "rafts are"} free at this time` : "No free raft at this time"}</p>
                    <p className="text-[11px] text-slate-400">Use Move on a group to start a new raft, or keep seats here for a group you expect.</p>
                    {holding === "new"
                        ? <div className="text-left"><HoldForm max={size} busy={busy} onCancel={() => setHolding(null)} onSave={(seats, note) => wrapAct("hold", { raftNo: "new", seats, note }, `${seats} seats held in Raft ${freeNo}`)} /></div>
                        : <button onClick={() => setHolding("new")} className="mx-auto flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold text-amber-700 ring-1 ring-amber-300 hover:bg-amber-50"><Pause className="h-3 w-3" /> Hold seats in Raft {freeNo}</button>}
                </div>
            </div>
            <div className="mt-4 border-t border-slate-100 pt-3"><RaftLegend withHeld withArrived /></div>
        </div>
    );
}

export function RaftBoardClient() {
    const [date, setDate] = useState(istDate(0));
    const [company, setCompany] = useState("");
    const [companies, setCompanies] = useState([]);
    const [board, setBoard] = useState(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [selected, setSelected] = useState("");
    const [busy, setBusy] = useState(false);
    const [nonce, setNonce] = useState(0);

    useEffect(() => {
        let alive = true;
        api("GET", "/admin/raft-board/companies").then((res) => { if (alive && res.ok) setCompanies(res.data || []); });
        return () => { alive = false; };
    }, []);

    useEffect(() => {
        let alive = true;
        const load = async () => {
            setLoading(true);
            const res = await api("GET", `/admin/raft-board?date=${date}${company ? `&activityId=${company}` : ""}`);
            if (!alive) return;
            setLoading(false);
            if (res.ok) {
                setBoard(res.data);
                setError("");
            } else setError(res.message);
        };
        load();
        const timer = setInterval(() => { if (document.visibilityState === "visible") load(); }, POLL_MS);
        return () => {
            alive = false;
            clearInterval(timer);
        };
    }, [date, company, nonce]);

    const shown = board?.date === date ? board : null;
    const departures = (shown?.companies || []).flatMap((c) => c.departures.map((d) => ({ ...d, company: c.company, fleet: c.fleet, size: shown.raftSize })));
    const current = departures.find((d) => d.key === selected) || departures.find((d) => d.status !== "done") || departures[0] || null;

    const act = useCallback(async (kind, body, okText) => {
        setBusy(true);
        let res;
        const dep = body?.dep;
        if (kind === "move") res = await api("POST", "/admin/raft-board/move", { bookingId: body.bookingId, to: body.to });
        else if (kind === "lock") res = await api("POST", "/admin/raft-board/lock", { bookingId: body.bookingId, locked: body.locked });
        else if (kind === "hold") res = await api("POST", "/admin/raft-board/hold", { activityId: dep?.activityId, date, key: dep?.key, raftNo: body.raftNo, seats: body.seats, note: body.note });
        else if (kind === "unhold") res = await api("DELETE", `/admin/raft-board/hold/${body.id}`);
        else if (kind === "unpinAll") {
            for (const id of body.ids || []) {
                res = await api("POST", "/admin/raft-board/lock", { bookingId: id, locked: false });
                if (!res.ok) break;
            }
        }
        setBusy(false);
        if (!res?.ok) {
            toast.error(res?.message || "Could not save");
            return false;
        }
        toast.success(okText);
        setNonce((n) => n + 1);
        return true;
    }, [date]);

    const onFleet = useCallback(async (activityId, rafts) => {
        if (!rafts || rafts < 1) {
            toast.error("How many rafts does the company have?");
            return false;
        }
        setBusy(true);
        const res = await api("POST", "/admin/raft-board/fleet", { activityId, rafts });
        setBusy(false);
        if (!res.ok) {
            toast.error(res.message);
            return false;
        }
        toast.success(`Saved: ${rafts} rafts for the day`);
        setNonce((n) => n + 1);
        return true;
    }, []);

    const sum = shown?.summary;
    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
                {[0, 1].map((d) => {
                    const key = istDate(d);
                    return (
                        <button key={d} onClick={() => { setDate(key); setSelected(""); }}
                            className={`rounded-full px-4 py-2 text-sm font-bold ${date === key ? "bg-slate-900 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-slate-400"}`}>
                            {d === 0 ? "Today" : "Tomorrow"}
                        </button>
                    );
                })}
                <label className="relative">
                    <input type="date" value={date} onChange={(e) => { if (e.target.value) { setDate(e.target.value); setSelected(""); } }} aria-label="Pick a date"
                        className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-200" />
                </label>
                <select value={company} onChange={(e) => { setCompany(e.target.value); setSelected(""); }} aria-label="Company"
                    className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-200">
                    <option value="">All companies</option>
                    {companies.map((c) => <option key={c.activityId} value={c.activityId}>{c.company}{c.status !== "active" ? ` (${c.status})` : ""}</option>)}
                </select>
                <button onClick={() => setNonce((n) => n + 1)} aria-label="Refresh" className="rounded-full bg-white p-2.5 text-slate-600 ring-1 ring-slate-200 hover:ring-slate-400">
                    <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                </button>
                {date !== istDate(0) && date !== istDate(1) && <span className="text-xs font-semibold text-slate-500">{niceDate(date)}</span>}
            </div>

            {sum && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                    {[
                        { icon: Sailboat, n: sum.departures, label: "departures" },
                        { icon: Sailboat, n: sum.rafts, label: "rafts" },
                        { icon: Check, n: sum.full, label: "full rafts" },
                        { icon: Users, n: sum.guests, label: "guests" },
                        { icon: Video, n: sum.video, label: "with video" },
                        { icon: Waves, n: sum.running, label: "running now" },
                    ].map((t) => (
                        <div key={t.label} className="rounded-2xl border border-slate-200 bg-white px-3 py-2.5">
                            <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400"><t.icon className="h-3.5 w-3.5" /> {t.label}</p>
                            <p className="mt-0.5 text-2xl font-black text-slate-900">{t.n}</p>
                        </div>
                    ))}
                </div>
            )}
            {sum?.overFleet > 0 && (
                <p className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
                    <AlertTriangle className="h-4 w-4" /> {sum.overFleet} {sum.overFleet === 1 ? "company needs" : "companies need"} more rafts than they have at some time today (red rafts below).
                </p>
            )}

            {error && !shown && <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-6 text-center text-sm text-red-700">{error}</p>}
            {!shown && !error && <p className="py-16 text-center text-sm text-slate-500">Loading rafts…</p>}
            {shown && departures.length === 0 && (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-white py-16 text-center">
                    <Waves className="mx-auto h-8 w-8 text-sky-400" />
                    <p className="mt-2 text-sm font-semibold text-slate-700">No rafting guests on {niceDate(date)}</p>
                </div>
            )}

            {shown && departures.length > 0 && (
                <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
                    <div className="space-y-2 lg:max-h-[calc(100vh-14rem)] lg:overflow-y-auto lg:pr-1">
                        <p className="px-1 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Departures</p>
                        {departures.map((d) => {
                            const on = current?.key === d.key;
                            return (
                                <button key={d.key} onClick={() => setSelected(d.key)}
                                    className={`w-full rounded-2xl border bg-white p-3 text-left transition ${on ? "border-amber-400 shadow-[0_8px_24px_rgba(245,158,11,0.18)]" : "border-slate-200 hover:border-slate-400"}`}>
                                    <div className="flex items-start justify-between gap-2">
                                        <p className="min-w-0 text-[13px] font-bold leading-tight text-slate-900">{d.company}</p>
                                        <span className="flex shrink-0 items-center gap-1">
                                            {d.hint && <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-label="Can fill more rafts" />}
                                            <Badge status={d.status} />
                                        </span>
                                    </div>
                                    <p className="mt-0.5 text-[11px] text-slate-500">{d.km} km · {d.time || "No slot"}{d.startLabel ? ` · ${d.startLabel}` : ""} · {d.guests} guests · {d.groups} {d.groups === 1 ? "group" : "groups"}</p>
                                    <div className="mt-2 space-y-1">
                                        {d.rafts.map((rf) => (
                                            <div key={rf.no} className="flex items-center gap-2 text-[11px] font-bold text-slate-600">
                                                <span className={`w-7 ${rf.extra ? "text-red-600" : ""}`}>R{rf.no}</span>
                                                <SeatDots raft={rf} size={d.size} />
                                                <span className={rf.full ? "text-emerald-600" : ""}>{rf.seats}/{d.size}</span>
                                                {rf.status === "running" && <Waves className="h-3 w-3 text-sky-600" />}
                                                {rf.arrived > 0 && rf.status !== "running" && <Paddles className="h-3.5 w-3.5" />}
                                            </div>
                                        ))}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                    {current && <DepartureDetail key={current.key} dep={current} size={shown.raftSize} busy={busy} act={act} onFleet={onFleet} />}
                </div>
            )}
        </div>
    );
}
