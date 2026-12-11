"use client";

import { Fragment, useCallback, useState } from "react";
import { toast } from "sonner";
import { Ban, Bike, CheckCircle2, ChevronDown, ClipboardList, CreditCard, ExternalLink, KeyRound, Phone, Store, Ticket, User, UserX } from "lucide-react";
import { Tile } from "@/components/admin/marketing/ui";
import { api, inr, keyLabel, query, relativeDay, stamp, telHref, useApiGet, waLink } from "@/lib/bookings";
import { RentalTicketDialog } from "./rental-ticket";
import { ActionMenu, Box, Chip, ChipRow, ConfirmDialog, DateFilter, Empty, ErrorBox, Field, Loading, MoneyCell, Pager, Pill, SearchBox } from "./ui";

const TONE = { PENDING: "amber", CONFIRMED: "green", PICKED_UP: "blue", COMPLETED: "slate", CANCELLED: "red", NO_SHOW: "red" };
const CHIPS = [["PENDING", "Not paid yet"], ["CONFIRMED", "Confirmed"], ["PICKED_UP", "On ride"], ["COMPLETED", "Completed"], ["CANCELLED", "Cancelled"], ["NO_SHOW", "No-show"]];
const FRESH = { when: "all", date: "", by: "trip", status: "", hub: "", q: "" };

const STEPS = {
    confirm: {
        title: "Confirm this rental?", label: "Confirm", tone: "green",
        text: (b) => `A free ${b.vehicle?.name || "vehicle"} is kept for these dates and the ticket goes to ${b.customer?.name || "the customer"} on WhatsApp.`,
    },
    "picked-up": {
        title: "Mark as picked up?", label: "Picked up", tone: "dark",
        text: () => "Use this when the hub tells you the vehicle went out. Odometer, fuel, licence and deposit are not asked here; the hub records them in its own dashboard.",
    },
    returned: {
        title: "Mark as returned?", label: "Returned", tone: "dark",
        text: (b) => `The vehicle becomes free for new bookings.${b.money?.balance > 0 ? ` Money is not settled here: ${inr(b.money.balance)} is still due at the hub.` : ""}`,
    },
    cancel: {
        title: "Cancel this rental?", label: "Cancel rental", tone: "red", reason: true,
        text: () => "The vehicle is free for these dates again and the customer gets a cancellation message. Refunds are not done here.",
    },
    "no-show": {
        title: "Customer did not come?", label: "Mark no-show", tone: "red",
        text: () => "The booking closes as a no-show and the vehicle is free again.",
    },
};

export function RentalTab({ initialQuery = "" }) {
    const [f, setF] = useState({ ...FRESH, q: initialQuery });
    const [page, setPage] = useState(1);
    const [open, setOpen] = useState(null);
    const [ask, setAsk] = useState(null); // { b, action }
    const [busy, setBusy] = useState(false);
    const [ticketFor, setTicketFor] = useState(null);

    const set = useCallback((patch) => { setF((x) => ({ ...x, ...patch })); setPage(1); }, []);
    const { data, error, loading, setData, reload } = useApiGet(`/admin/insights/all-bookings/rental?${query({ ...f, page, limit: 100 })}`);

    const run = async (reason) => {
        const { b, action } = ask;
        setBusy(true);
        const r = await api("POST", `/admin/insights/all-bookings/rental/${b.id}/${action}`, { reason });
        setBusy(false);
        if (!r.ok) { toast.error(r.message); return; }
        toast.success(r.message);
        setAsk(null);
        setData((d) => (d ? { ...d, items: d.items.map((x) => (x.id === b.id ? r.data.booking : x)) } : d));
    };

    const counts = data?.counts || {};
    const all = Object.values(counts).reduce((a, n) => a + n, 0);
    const filtered = f.status || f.q || f.hub || f.when !== "all";
    const value = data ? data.items.filter((b) => !["CANCELLED", "NO_SHOW"].includes(b.status)).reduce((t, b) => t + (b.money?.total || 0), 0) : 0;

    return (
        <div className="space-y-4">
            <section className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
                <Tile label="Rentals" value={data ? data.total : "—"} hint="in this view" />
                <Tile label="On ride now" value={data ? counts.PICKED_UP || 0 : "—"} hint="vehicle is out" tone="text-sky-700" />
                <Tile label="Confirmed" value={data ? counts.CONFIRMED || 0 : "—"} hint={data ? `${counts.PENDING || 0} not paid yet` : ""} tone="text-emerald-700" />
                <Tile label="Value (this page)" value={data ? inr(value) : "—"} hint="cancelled left out" />
            </section>

            <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-3 sm:p-4">
                <div className="flex flex-wrap items-center gap-2">
                    <SearchBox value={f.q} onChange={(q) => set({ q })} placeholder="Customer, phone, booking ID, number plate…" />
                    <select value={f.hub} onChange={(e) => set({ hub: e.target.value })} className="max-w-[14rem] rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700">
                        <option value="">All hubs</option>
                        {(data?.hubs || []).map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                    </select>
                </div>
                <DateFilter when={f.when} date={f.date} by={f.by} onChange={set} tripWord="Rental dates" />
                <ChipRow>
                    <Chip active={!f.status} onClick={() => set({ status: "" })} count={data ? all : undefined}>All</Chip>
                    {CHIPS.map(([k, label]) => <Chip key={k} active={f.status === k} onClick={() => set({ status: k })} count={data ? counts[k] || 0 : undefined}>{label}</Chip>)}
                </ChipRow>
            </section>

            <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
                <div className="hidden grid-cols-[1.05fr_1fr_1.25fr_1fr_0.9fr_0.8fr_196px] gap-3 border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 xl:grid">
                    <span>Booking</span><span>Customer</span><span>Vehicle · hub</span><span>Dates</span><span>Status</span><span className="text-right">Amount</span><span />
                </div>
                {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <Loading /> : !data.items.length ? (
                    <Empty title="No rentals here" hint={filtered ? "Try other filters." : ""} onReset={filtered ? () => set(FRESH) : null} />
                ) : (
                    <div className={`divide-y divide-slate-100 ${loading ? "opacity-60" : ""}`}>
                        {data.items.map((b) => {
                            const expanded = open === b.id;
                            const can = (a) => b.actions.includes(a);
                            const late = b.status === "PICKED_UP" && b.overdueMinutes > 0;
                            const primary = can("confirm") ? "confirm" : b.status === "CONFIRMED" && can("pickup") ? "picked-up" : can("return") ? "returned" : null;
                            const numbers = (b.assigned || []).map((a) => a.number).filter(Boolean);
                            return (
                                <Fragment key={b.id}>
                                    <div onClick={() => setOpen(expanded ? null : b.id)} className={`grid cursor-pointer grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 px-4 py-3 transition hover:bg-slate-50/80 xl:grid-cols-[1.05fr_1fr_1.25fr_1fr_0.9fr_0.8fr_196px] xl:items-center ${expanded ? "bg-teal-50/40" : ""}`}>
                                        <div className="col-start-1 row-start-1 flex min-w-0 items-start gap-2 xl:col-start-auto xl:row-start-auto">
                                            <ChevronDown className={`mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition ${expanded ? "rotate-180" : ""}`} />
                                            <div className="min-w-0">
                                                <p className="font-mono text-[13px] font-bold text-slate-900">{b.ref}</p>
                                                <p className="text-[11px] text-slate-400">{b.agent ? `Agent ${b.agent.name || b.agent.code}` : b.source === "walkin" ? "At the hub" : "Online"} · booked {stamp(b.createdAt)}</p>
                                            </div>
                                        </div>
                                        <div className="col-start-2 row-start-1 justify-self-end xl:hidden"><Pill tone={late ? "red" : TONE[b.status]}>{late ? "Late return" : b.statusLabel}</Pill></div>
                                        <div className="col-start-1 row-start-2 min-w-0 pl-6 xl:col-start-auto xl:row-start-auto xl:pl-0">
                                            <p className="truncate font-semibold text-slate-800">{b.customer?.name}</p>
                                            <p className="text-xs text-slate-500">{b.customer?.phone}</p>
                                        </div>
                                        <div className="col-span-2 min-w-0 pl-6 xl:col-span-1 xl:pl-0">
                                            <p className="truncate font-semibold text-slate-800">{b.quantity > 1 ? `${b.quantity} × ` : ""}{b.vehicle?.name}{numbers.length > 0 && <span className="ml-1 font-mono text-xs font-semibold text-teal-700">{numbers.join(", ")}</span>}</p>
                                            <p className="truncate text-xs text-slate-500">{b.hub?.name}{b.hub?.city ? `, ${b.hub.city}` : ""}</p>
                                        </div>
                                        <div className="col-span-2 pl-6 text-sm xl:col-span-1 xl:pl-0">
                                            <p className="font-semibold text-slate-800">{relativeDay(b.startKey)} → {relativeDay(b.endKey)}</p>
                                            <p className="text-xs text-slate-500">{b.days} {b.days === 1 ? "day" : "days"}{late ? ` · late ${Math.floor(b.overdueMinutes / 60)}h ${b.overdueMinutes % 60}m` : ""}</p>
                                        </div>
                                        <div className="hidden xl:block"><Pill tone={late ? "red" : TONE[b.status]}>{late ? "Late return" : b.statusLabel}</Pill></div>
                                        <div className="col-start-2 row-start-2 xl:col-start-auto xl:row-start-auto"><MoneyCell total={b.money?.total} paid={b.money?.paid} balance={["CANCELLED", "NO_SHOW"].includes(b.status) ? 0 : b.money?.balance} /></div>
                                        <div className="col-span-2 flex items-center justify-end gap-1.5 xl:col-span-1" onClick={(e) => e.stopPropagation()}>
                                            <button type="button" onClick={() => setTicketFor(b)} className="flex items-center gap-1 rounded-lg bg-orange-500 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-orange-600" title="Download or send the ticket"><Ticket className="h-3.5 w-3.5" />Ticket</button>
                                            {primary && <button type="button" onClick={() => setAsk({ b, action: primary })} className="rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800">{STEPS[primary].label}</button>}
                                            <ActionMenu items={[
                                                { label: "Mark picked up", icon: KeyRound, onClick: () => setAsk({ b, action: "picked-up" }), hidden: !can("pickup") || primary === "picked-up" },
                                                { label: "Mark no-show", icon: UserX, tone: "red", onClick: () => setAsk({ b, action: "no-show" }), hidden: !can("no_show") },
                                                { label: "Cancel rental", icon: Ban, tone: "red", onClick: () => setAsk({ b, action: "cancel" }), hidden: !can("cancel") },
                                                { label: "Open ticket page", icon: ExternalLink, onClick: () => window.open(b.ticketUrl, "_blank", "noopener"), hidden: !b.ticketUrl },
                                                { label: "WhatsApp customer", icon: Phone, onClick: () => window.open(waLink(b.customer?.phone), "_blank", "noopener"), hidden: !b.customer?.phone },
                                                { label: "Call hub", icon: Store, onClick: () => { window.location.href = telHref(b.hub?.phone); }, hidden: !b.hub?.phone },
                                            ]} />
                                        </div>
                                    </div>
                                    {expanded && <RentalDetails b={b} />}
                                </Fragment>
                            );
                        })}
                    </div>
                )}
                {data && <Pager page={data.page} pages={data.pages} total={data.total} limit={data.limit} noun="rentals" onPage={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: "smooth" }); }} />}
            </section>

            {ticketFor && <RentalTicketDialog booking={ticketFor} onClose={() => setTicketFor(null)} />}
            <ConfirmDialog
                open={!!ask}
                title={ask ? STEPS[ask.action].title : ""}
                confirmLabel={ask ? STEPS[ask.action].label : ""}
                tone={ask ? STEPS[ask.action].tone : "dark"}
                reason={ask ? STEPS[ask.action].reason : false}
                reasonRequired={ask?.action === "cancel"}
                reasonPlaceholder="Why is it cancelled? (the customer sees this)"
                busy={busy}
                onClose={() => setAsk(null)}
                onConfirm={run}
            >
                {ask && (
                    <>
                        <p><b>{ask.b.ref}</b> · {ask.b.customer?.name} · {ask.b.vehicle?.name} at {ask.b.hub?.name}, {keyLabel(ask.b.startKey)} → {keyLabel(ask.b.endKey)}</p>
                        <p>{STEPS[ask.action].text(ask.b)}</p>
                    </>
                )}
            </ConfirmDialog>
        </div>
    );
}

function RentalDetails({ b }) {
    const m = b.money || {};
    const LIC = { verified: "Verified", uploaded: "Uploaded, not checked", rejected: "Rejected", none: "Not uploaded" };
    return (
        <div className="grid gap-3 border-t border-teal-100 bg-teal-50/30 px-4 py-4 sm:grid-cols-2 xl:grid-cols-4">
            <Box title="Customer" icon={User}>
                <Field label="Name">{b.customer?.name}</Field>
                <Field label="Phone">{b.customer?.phone && <span className="flex flex-wrap items-center gap-2">{b.customer.phone}<a href={telHref(b.customer.phone)} className="text-teal-700" title="Call"><Phone className="h-3.5 w-3.5" /></a><a href={waLink(b.customer.phone)} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-600">WhatsApp</a></span>}</Field>
                <Field label="Driving licence">{LIC[b.license?.status] || b.license?.status}{b.license?.number ? ` · ${b.license.number}` : ""}</Field>
            </Box>
            <Box title="Rental" icon={Bike}>
                <Field label="Vehicle">{b.quantity > 1 ? `${b.quantity} × ` : ""}{b.vehicle?.name}{(b.assigned || []).some((a) => a.number) ? ` · ${b.assigned.map((a) => a.number).filter(Boolean).join(", ")}` : " · vehicle given at pickup"}</Field>
                <Field label="Dates">{keyLabel(b.startKey, true)} → {keyLabel(b.endKey, true)} · {b.days} {b.days === 1 ? "day" : "days"}</Field>
                <Field label="Hub">{b.hub?.name}{b.hub?.city ? `, ${b.hub.city}` : ""}{b.hub?.phone ? ` · ${b.hub.phone}` : ""}</Field>
                {b.status === "PICKED_UP" && <Field label="Due back">{stamp(b.dueBackAt)}</Field>}
            </Box>
            <Box title="Payment" icon={CreditCard}>
                <div className="space-y-1 text-sm">
                    <div className="flex justify-between"><span className="text-slate-500">Total</span><b>{inr(m.total)}</b></div>
                    {m.charges > 0 && <div className="flex justify-between"><span className="text-slate-500">Extra charges</span><span className="font-semibold">{inr(m.charges)}</span></div>}
                    <div className="flex justify-between"><span className="text-slate-500">Paid online</span><span className="font-semibold text-emerald-600">{inr(m.paidOnline)}</span></div>
                    {m.paid > m.paidOnline && <div className="flex justify-between"><span className="text-slate-500">Paid at hub</span><span className="font-semibold text-emerald-600">{inr(m.paid - m.paidOnline)}</span></div>}
                    <div className="flex justify-between"><span className="text-slate-500">Due at hub</span><span className="font-semibold text-amber-600">{inr(Math.max(0, m.balance))}</span></div>
                    {m.deposit?.held > 0 && <div className="flex justify-between"><span className="text-slate-500">Deposit held</span><span className="font-semibold">{inr(m.deposit.held)}</span></div>}
                </div>
            </Box>
            <Box title="History" icon={ClipboardList}>
                <Field label="Last step">{b.lastHistory ? `${b.lastHistory.action}${b.lastHistory.by ? ` · ${b.lastHistory.by}` : ""} · ${stamp(b.lastHistory.at)}` : "—"}</Field>
                {b.cancelReason && <Field label="Why cancelled">{b.cancelReason}</Field>}
                {b.review && <Field label="Review">{b.review.rating}★</Field>}
                {b.notes && <Field label="Notes"><span className="whitespace-pre-wrap text-xs">{b.notes}</span></Field>}
                <p className="flex items-center gap-1 text-[11px] text-slate-400"><CheckCircle2 className="h-3 w-3" />Full counter steps (odometer, deposit, payments) are in the hub&apos;s dashboard</p>
            </Box>
        </div>
    );
}
