"use client";

import { Fragment, useCallback, useState } from "react";
import { toast } from "sonner";
import { Ban, BedDouble, Building2, ChevronDown, ClipboardList, CreditCard, LogOut, Package, Phone, User } from "lucide-react";
import { Tile } from "@/components/admin/marketing/ui";
import { api, inr, keyLabel, query, relativeDay, stamp, telHref, useApiGet, waLink } from "@/lib/bookings";
import { ActionMenu, Box, Chip, ChipRow, ConfirmDialog, DateFilter, Empty, ErrorBox, Field, Loading, MoneyCell, Pager, Pill, SearchBox } from "./ui";

export const STAY_TONE = {
    upcoming: "blue",
    arriving: "amber",
    "in-house": "green",
    overdue: "red",
    "checked-out": "slate",
    missed: "amber",
    cancelled: "red",
    "no-show": "red",
};
const STATE_CHIPS = [
    ["upcoming", "Upcoming"],
    ["arriving", "Arriving / not checked in"],
    ["in-house", "In the hotel"],
    ["overdue", "Checkout date passed"],
    ["checked-out", "Checked out"],
    ["missed", "Dates passed · not checked in"],
    ["cancelled", "Cancelled"],
    ["no-show", "No-show"],
];
const RECORD_WORD = { pending: "waiting", completed: "check-in form filled", converted: "checked in at the hotel", "checked-in": "checked in", "checked-out": "checked out", cancelled: "cancelled", "no-show": "no-show", booked: "booked" };
const FRESH = { when: "all", date: "", by: "trip", state: "", origin: "yatrimap", q: "" };

export function HotelTab({ initialQuery = "" }) {
    const [f, setF] = useState({ ...FRESH, q: initialQuery, origin: initialQuery ? "" : FRESH.origin });
    const [page, setPage] = useState(1);
    const [open, setOpen] = useState(null);
    const [ask, setAsk] = useState(null); // { stay, action }
    const [busy, setBusy] = useState(false);

    const set = useCallback((patch) => { setF((x) => ({ ...x, ...patch })); setPage(1); }, []);
    const { data, error, loading, setData, reload } = useApiGet(`/admin/insights/all-bookings/hotel?${query({ ...f, page, limit: 100 })}`);

    const run = async (reason) => {
        const { stay, action } = ask;
        setBusy(true);
        const r = await api("POST", "/admin/insights/all-bookings/hotel/action", { roomBookingId: stay.roomBookingId, upcomingBookingId: stay.upcomingBookingId, action, reason });
        setBusy(false);
        if (!r.ok) { toast.error(r.message); return; }
        toast.success(r.message);
        setAsk(null);
        setData((d) => (d ? { ...d, items: d.items.map((s) => (s.key === stay.key ? r.data.stay : s)) } : d));
    };

    const counts = data?.counts || {};
    const all = Object.values(counts).reduce((a, n) => a + n, 0);
    const filtered = f.state || f.q || f.when !== "all" || f.origin !== FRESH.origin;

    return (
        <div className="space-y-4">
            <section className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
                <Tile label="Stays" value={data ? data.total : "—"} hint="one row per stay" />
                <Tile label="In the hotel now" value={data ? counts["in-house"] || 0 : "—"} hint={data && counts.arriving ? `${counts.arriving} arriving / not checked in` : "checked in"} tone="text-emerald-700" />
                <Tile label="Booking value" value={data ? inr(data.totals.value) : "—"} hint={data ? `${data.totals.nights} room-nights` : ""} />
                <Tile label="Paid online" value={data ? inr(data.totals.paidOnline) : "—"} hint="advance to YatriMap" tone="text-teal-700" />
            </section>

            <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-3 sm:p-4">
                <div className="flex flex-wrap items-center gap-2">
                    <SearchBox value={f.q} onChange={(q) => set({ q })} placeholder="Guest, phone, booking ID, hotel, room no…" />
                    <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
                        {[["yatrimap", "YatriMap bookings"], ["hotel", "Hotel's own"], ["", "All"]].map(([k, label]) => (
                            <button key={k || "all"} type="button" onClick={() => set({ origin: k })} className={`rounded-lg px-2.5 py-1.5 ${f.origin === k ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>{label}</button>
                        ))}
                    </div>
                </div>
                <DateFilter when={f.when} date={f.date} by={f.by} onChange={set} tripWord="Stay dates" />
                <ChipRow>
                    <Chip active={!f.state} onClick={() => set({ state: "" })} count={data ? all : undefined}>All</Chip>
                    {STATE_CHIPS.filter(([k]) => !data || counts[k] || f.state === k).map(([k, label]) => <Chip key={k} active={f.state === k} onClick={() => set({ state: k })} count={data ? counts[k] || 0 : undefined}>{label}</Chip>)}
                </ChipRow>
            </section>

            <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
                <div className="hidden grid-cols-[1.1fr_1fr_1.25fr_1fr_1fr_0.8fr_150px] gap-3 border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 xl:grid">
                    <span>Booking</span><span>Guest</span><span>Hotel · rooms</span><span>Stay</span><span>Status</span><span className="text-right">Amount</span><span />
                </div>
                {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <Loading /> : !data.items.length ? (
                    <Empty title="No hotel stays here" hint={filtered ? "Try other filters." : ""} onReset={filtered ? () => set(FRESH) : null} />
                ) : (
                    <div className={`divide-y divide-slate-100 ${loading ? "opacity-60" : ""}`}>
                        {data.items.map((s) => {
                            const expanded = open === s.key;
                            const can = (a) => s.actions.includes(a);
                            return (
                                <Fragment key={s.key}>
                                    <div onClick={() => setOpen(expanded ? null : s.key)} className={`grid cursor-pointer grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 px-4 py-3 transition hover:bg-slate-50/80 xl:grid-cols-[1.1fr_1fr_1.25fr_1fr_1fr_0.8fr_150px] xl:items-center ${expanded ? "bg-teal-50/40" : ""}`}>
                                        <div className="col-start-1 row-start-1 flex min-w-0 items-start gap-2 xl:col-start-auto xl:row-start-auto">
                                            <ChevronDown className={`mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition ${expanded ? "rotate-180" : ""}`} />
                                            <div className="min-w-0">
                                                <p className="font-mono text-[13px] font-bold text-slate-900">{s.code}</p>
                                                <p className="flex flex-wrap items-center gap-1 text-[11px] text-slate-400">
                                                    {s.packageCode ? <span className="flex items-center gap-0.5 font-semibold text-violet-600"><Package className="h-3 w-3" />{s.packageCode}</span> : s.sourceLabel}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="col-start-2 row-start-1 justify-self-end xl:hidden"><Pill tone={STAY_TONE[s.state]}>{s.stateLabel}</Pill></div>
                                        <div className="col-start-1 row-start-2 min-w-0 pl-6 xl:col-start-auto xl:row-start-auto xl:pl-0">
                                            <p className="truncate font-semibold text-slate-800">{s.guest.name}</p>
                                            <p className="text-xs text-slate-500">{s.guest.phone} · {s.guest.adults + s.guest.children} {s.guest.adults + s.guest.children === 1 ? "guest" : "guests"}</p>
                                        </div>
                                        <div className="col-span-2 min-w-0 pl-6 xl:col-span-1 xl:pl-0">
                                            <p className="truncate font-semibold text-slate-800">{s.hotel.name}</p>
                                            <p className="truncate text-xs text-slate-500">
                                                {s.rooms.map((r) => `${r.count} × ${r.type}`).join(", ")}
                                                {s.roomNumbers.length > 0 && <span className="ml-1 font-semibold text-teal-700">· Room {s.roomNumbers.join(", ")}</span>}
                                            </p>
                                        </div>
                                        <div className="col-span-2 pl-6 text-sm xl:col-span-1 xl:pl-0">
                                            <p className="font-semibold text-slate-800">{relativeDay(s.checkInKey)} → {relativeDay(s.checkOutKey)}</p>
                                            <p className="text-xs text-slate-500">{s.nights} {s.nights === 1 ? "night" : "nights"}</p>
                                        </div>
                                        <div className="hidden xl:block"><Pill tone={STAY_TONE[s.state]}>{s.stateLabel}</Pill></div>
                                        <div className="col-start-2 row-start-2 xl:col-start-auto xl:row-start-auto"><MoneyCell total={s.money.total} paid={s.money.paid} balance={["cancelled", "no-show"].includes(s.state) ? 0 : s.money.balance} /></div>
                                        <div className="col-span-2 flex items-center justify-end gap-1.5 xl:col-span-1" onClick={(e) => e.stopPropagation()}>
                                            {can("check-out") && <button type="button" onClick={() => setAsk({ stay: s, action: "check-out" })} className="flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800" title="Guest left: free the room"><LogOut className="h-3.5 w-3.5" />Check out</button>}
                                            <ActionMenu items={[
                                                { label: "Cancel stay", icon: Ban, tone: "red", onClick: () => setAsk({ stay: s, action: "cancel" }), hidden: !can("cancel") },
                                                { label: "WhatsApp guest", icon: Phone, onClick: () => window.open(waLink(s.guest.phone), "_blank", "noopener"), hidden: !s.guest.phone },
                                                { label: "Call hotel", icon: Building2, onClick: () => { window.location.href = telHref(s.hotel.phone); }, hidden: !s.hotel.phone },
                                            ]} />
                                        </div>
                                    </div>
                                    {expanded && <StayDetails s={s} />}
                                </Fragment>
                            );
                        })}
                    </div>
                )}
                {data && <Pager page={data.page} pages={data.pages} total={data.total} limit={data.limit} noun="stays" onPage={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: "smooth" }); }} />}
            </section>

            <ConfirmDialog
                open={!!ask}
                title={ask?.action === "check-out" ? `Check out ${ask?.stay.guest.name}?` : `Cancel ${ask?.stay.code}?`}
                confirmLabel={ask?.action === "check-out" ? "Check out" : "Cancel stay"}
                tone={ask?.action === "check-out" ? "dark" : "red"}
                reason={ask?.action === "cancel"}
                reasonPlaceholder="Why is it cancelled? (optional, saved on the booking)"
                busy={busy}
                onClose={() => setAsk(null)}
                onConfirm={run}
            >
                {ask && (
                    <>
                        <p><b>{ask.stay.hotel.name}</b> · {keyLabel(ask.stay.checkInKey)} → {keyLabel(ask.stay.checkOutKey)}{ask.stay.roomNumbers.length ? ` · Room ${ask.stay.roomNumbers.join(", ")}` : ""}</p>
                        {ask.action === "check-out"
                            ? <p>The stay is closed on YatriMap and in the hotel&apos;s dashboard, and {ask.stay.roomNumbers.length ? "the room is" : "its rooms are"} free for new bookings from now.{ask.stay.money.balance > 0 ? ` ${inr(ask.stay.money.balance)} is still due at the hotel.` : ""}</p>
                            : <p>The stay is cancelled on YatriMap and in the hotel&apos;s dashboard, and the room is free again. Refunds are not done here.</p>}
                    </>
                )}
            </ConfirmDialog>
        </div>
    );
}

function StayDetails({ s }) {
    return (
        <div className="grid gap-3 border-t border-teal-100 bg-teal-50/30 px-4 py-4 sm:grid-cols-2 xl:grid-cols-4">
            <Box title="Guest" icon={User}>
                <Field label="Name">{s.guest.name}</Field>
                <Field label="Phone">{s.guest.phone && <span className="flex flex-wrap items-center gap-2">{s.guest.phone}<a href={telHref(s.guest.phone)} className="text-teal-700" title="Call"><Phone className="h-3.5 w-3.5" /></a><a href={waLink(s.guest.phone)} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-600">WhatsApp</a></span>}</Field>
                <Field label="Email">{s.guest.email}</Field>
                <Field label="Guests">{s.guest.adults} adults{s.guest.children ? `, ${s.guest.children} children` : ""}</Field>
            </Box>
            <Box title="Stay" icon={BedDouble}>
                <Field label="Hotel">{s.hotel.name}{s.hotel.city ? `, ${s.hotel.city}` : ""}{s.hotel.phone ? ` · ${s.hotel.phone}` : ""}</Field>
                <Field label="Dates">{keyLabel(s.checkInKey, true)} → {keyLabel(s.checkOutKey, true)} · {s.nights} {s.nights === 1 ? "night" : "nights"}</Field>
                <Field label="Rooms">{s.rooms.map((r) => `${r.count} × ${r.type}`).join(", ")}{s.roomNumbers.length ? ` · Room ${s.roomNumbers.join(", ")}` : " · room numbers given at check-in"}</Field>
            </Box>
            <Box title="Payment" icon={CreditCard}>
                <div className="space-y-1 text-sm">
                    <div className="flex justify-between"><span className="text-slate-500">Total</span><b>{inr(s.money.total)}</b></div>
                    <div className="flex justify-between"><span className="text-slate-500">Paid online</span><span className="font-semibold text-emerald-600">{inr(s.money.paidOnline)}</span></div>
                    {s.money.paid > s.money.paidOnline && <div className="flex justify-between"><span className="text-slate-500">Paid at hotel</span><span className="font-semibold text-emerald-600">{inr(s.money.paid - s.money.paidOnline)}</span></div>}
                    <div className="flex justify-between"><span className="text-slate-500">Due at hotel</span><span className="font-semibold text-amber-600">{inr(s.money.balance)}</span></div>
                </div>
                <Field label="Booked">{stamp(s.createdAt)} · {s.sourceLabel}{s.agentId ? ` · agent ${s.agentId}` : ""}</Field>
            </Box>
            <Box title="Records" icon={ClipboardList}>
                <Field label="YatriMap booking">{s.roomBookingId ? `${s.otherCode || s.code} · ${RECORD_WORD[s.statuses.roomBooking] || s.statuses.roomBooking}` : "none (booked by the hotel)"}</Field>
                <Field label="Hotel's copy">{s.upcomingBookingId ? `${s.code} · ${RECORD_WORD[s.statuses.hotelCopy] || s.statuses.hotelCopy}` : "none"}</Field>
                <Field label="Check-in at hotel">{s.statuses.checkIn ? RECORD_WORD[s.statuses.checkIn] || s.statuses.checkIn : "not checked in"}</Field>
                {s.notes && <Field label="Notes"><span className="whitespace-pre-wrap text-xs">{s.notes}</span></Field>}
            </Box>
        </div>
    );
}
