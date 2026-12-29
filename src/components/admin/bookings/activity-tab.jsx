"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Ban, Calendar, Check, CheckCircle2, ChevronDown, Clock, Copy, CreditCard, Flag, History, Info, Loader2, MessageSquare, Pencil, Phone, Star, Ticket, User, UserCheck } from "lucide-react";
import { Modal, Tile } from "@/components/admin/marketing/ui";
import { ActivityTicketDialog } from "@/components/admin/activity-ticket";
import { api, inr, keyLabel, query, relativeDay, stamp, telHref, useApiGet, waLink } from "@/lib/bookings";
import { EditActivityBookingDialog, ActivityBookingEditHistoryDialog } from "./edit-activity";
import { ActionMenu, Box, Chip, ChipRow, ConfirmDialog, DateFilter, Empty, ErrorBox, Field, Loading, MoneyCell, Pager, Pill, SearchBox } from "./ui";

const STATUS = {
    pending: ["Pending", "amber"],
    confirmed: ["Confirmed", "green"],
    arrived: ["Arrived", "blue"],
    completed: ["Completed", "violet"],
    cancelled: ["Cancelled", "red"],
    refunded: ["Refunded", "slate"],
};
const PAYMENT = { paid: ["Paid", "green"], partial: ["Part paid", "teal"], pending: ["Not paid", "amber"], failed: ["Payment failed", "red"], refunded: ["Refunded", "slate"] };
const STATUS_CHIPS = ["pending", "confirmed", "arrived", "completed", "cancelled"];
const FRESH = { when: "all", date: "", by: "trip", status: "", payment: "", q: "", checkouts: false };

export function ActivityTab({ initialQuery = "" }) {
    const [f, setF] = useState({ ...FRESH, q: initialQuery });
    const [page, setPage] = useState(1);
    const [open, setOpen] = useState(null);
    const [busy, setBusy] = useState("");
    const [ticketFor, setTicketFor] = useState(null);
    const [editFor, setEditFor] = useState(null);
    const [historyFor, setHistoryFor] = useState(null);
    const [reviewFor, setReviewFor] = useState(null);
    const [cancelFor, setCancelFor] = useState(null);

    const set = useCallback((patch) => { setF((x) => ({ ...x, ...patch })); setPage(1); }, []);
    const { data, error, loading, setData, reload } = useApiGet(`/admin/insights/all-bookings/activity?${query({ ...f, page, limit: 100 })}`);

    const patchRow = (id, patch) => setData((d) => (d ? { ...d, items: d.items.map((b) => (b._id === id ? { ...b, ...patch } : b)) } : d));

    const setStatus = async (b, status, done) => {
        setBusy(`${b._id}:${status}`);
        const r = await api("PATCH", `/activity-booking/bookings/${b._id}`, { status });
        setBusy("");
        if (!r.ok) { toast.error(r.message || "Could not change the status"); return false; }
        patchRow(b._id, { status });
        toast.success(done);
        return true;
    };

    const counts = data?.counts || {};
    const all = Object.values(counts).reduce((a, n) => a + n, 0);
    const filtered = f.status || f.payment || f.q || f.when !== "all" || f.checkouts;

    return (
        <div className="space-y-4">
            <section className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
                <Tile label="Bookings" value={data ? data.total : "—"} hint={f.status ? STATUS[f.status]?.[0] : "in this view"} />
                <Tile label="Confirmed" value={data ? counts.confirmed || 0 : "—"} hint="waiting for the trip" tone="text-emerald-700" />
                <Tile label="Booking value" value={data ? inr(data.totals.value) : "—"} hint="cancelled left out" />
                <Tile label="Paid online" value={data ? inr(data.totals.paidOnline) : "—"} hint={data ? `${data.totals.guests} guests` : ""} tone="text-teal-700" />
            </section>

            <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-3 sm:p-4">
                <div className="flex flex-wrap items-center gap-2">
                    <SearchBox value={f.q} onChange={(q) => set({ q })} placeholder="Name, phone, email, booking ID, activity…" />
                    <select value={f.payment} onChange={(e) => set({ payment: e.target.value })} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700">
                        <option value="">All payments</option>
                        <option value="paid">Paid</option>
                        <option value="partial">Part paid</option>
                        <option value="pending">Not paid</option>
                        <option value="failed">Payment failed</option>
                        <option value="refunded">Refunded</option>
                    </select>
                    <label className="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-2 text-xs font-medium text-slate-500">
                        <input type="checkbox" checked={f.checkouts} onChange={(e) => set({ checkouts: e.target.checked })} />
                        Show unpaid online checkouts{data?.hiddenCheckouts ? ` (${data.hiddenCheckouts})` : ""}
                    </label>
                </div>
                <DateFilter when={f.when} date={f.date} by={f.by} onChange={set} tripWord="Activity date" />
                <ChipRow>
                    <Chip active={!f.status} onClick={() => set({ status: "" })} count={data ? all : undefined}>All</Chip>
                    {STATUS_CHIPS.map((s) => <Chip key={s} active={f.status === s} onClick={() => set({ status: s })} count={data ? counts[s] || 0 : undefined}>{STATUS[s][0]}</Chip>)}
                </ChipRow>
            </section>

            <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
                <div className="hidden grid-cols-[1.25fr_1fr_1.45fr_0.95fr_0.95fr_0.8fr_176px] gap-3 border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 xl:grid">
                    <span>Booking</span><span>Guest</span><span>Activity</span><span>Date</span><span>Status</span><span className="text-right">Amount</span><span />
                </div>
                {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <Loading /> : !data.items.length ? (
                    <Empty title="No activity bookings here" hint={filtered ? "Try other filters." : ""} onReset={filtered ? () => set(FRESH) : null} />
                ) : (
                    <div className={`divide-y divide-slate-100 ${loading ? "opacity-60" : ""}`}>
                        {data.items.map((b) => {
                            const [sLabel, sTone] = STATUS[b.status] || [b.status, "slate"];
                            const [pLabel, pTone] = PAYMENT[b.paymentStatus] || [b.paymentStatus, "slate"];
                            const expanded = open === b._id;
                            const live = !["cancelled", "refunded"].includes(b.status);
                            const paid = (b.pricing?.advancePaid || 0) + (b.officeCollected || 0);
                            return (
                                <Fragment key={b._id}>
                                    <div onClick={() => setOpen(expanded ? null : b._id)} className={`grid cursor-pointer grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 px-4 py-3 transition hover:bg-slate-50/80 xl:grid-cols-[1.25fr_1fr_1.45fr_0.95fr_0.95fr_0.8fr_176px] xl:items-center ${expanded ? "bg-teal-50/40" : ""}`}>
                                        <div className="col-start-1 row-start-1 flex min-w-0 items-start gap-2 xl:col-start-auto xl:row-start-auto">
                                            <ChevronDown className={`mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition ${expanded ? "rotate-180" : ""}`} />
                                            <div className="min-w-0">
                                                <p className="flex flex-wrap items-center gap-1.5 font-mono text-[13px] font-bold text-slate-900">
                                                    {b.bookingId}
                                                    {b.editCount > 0 && <button type="button" onClick={(e) => { e.stopPropagation(); setHistoryFor(b); }} className="rounded-full bg-violet-50 px-1.5 py-0.5 font-sans text-[10px] font-bold uppercase text-violet-600 ring-1 ring-violet-100" title="Show what changed">✎ Edited{b.editCount > 1 ? ` ×${b.editCount}` : ""}</button>}
                                                </p>
                                                <p className="text-[11px] text-slate-400">{b.sourceLabel} · booked {stamp(b.createdAt)}</p>
                                            </div>
                                        </div>
                                        <div className="col-start-2 row-start-1 justify-self-end xl:hidden"><Pill tone={sTone}>{sLabel}</Pill></div>
                                        <div className="col-start-1 row-start-2 min-w-0 pl-6 xl:col-start-auto xl:row-start-auto xl:pl-0">
                                            <p className="truncate font-semibold text-slate-800">{b.userName}</p>
                                            <p className="text-xs text-slate-500">{b.phone}</p>
                                        </div>
                                        <div className="col-span-2 min-w-0 pl-6 xl:col-span-1 xl:pl-0">
                                            <p className="truncate font-semibold text-slate-800">{b.activityName}</p>
                                            <p className="truncate text-xs text-slate-500">{[b.variationName, b.company?.name].filter(Boolean).join(" · ")}</p>
                                        </div>
                                        <div className="col-span-2 pl-6 text-sm xl:col-span-1 xl:pl-0">
                                            <p className="font-semibold text-slate-800">{relativeDay(b.dateKey)}</p>
                                            <p className="text-xs text-slate-500">{b.activityTime || "—"} · {b.quantity} {b.quantity === 1 ? "guest" : "guests"}</p>
                                        </div>
                                        <div className="hidden flex-wrap gap-1 xl:flex"><Pill tone={sTone}>{sLabel}</Pill><Pill tone={pTone}>{pLabel}</Pill></div>
                                        <div className="col-start-2 row-start-2 xl:col-start-auto xl:row-start-auto"><MoneyCell total={b.netTotal} paid={paid} balance={live ? b.balance : 0} /></div>
                                        <div className="col-span-2 flex items-center justify-end gap-1.5 xl:col-span-1" onClick={(e) => e.stopPropagation()}>
                                            {live && <button type="button" onClick={() => setTicketFor(b._id)} className="flex items-center gap-1 rounded-lg bg-orange-500 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-orange-600" title="Send the ticket on WhatsApp or download it"><Ticket className="h-3.5 w-3.5" />Ticket</button>}
                                            {b.review
                                                ? <span className="flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200" title={`Rated ${b.review.rating}★`}><Check className="h-3.5 w-3.5" strokeWidth={3} />{b.review.rating}★</span>
                                                : b.status === "completed" && <button type="button" onClick={() => setReviewFor(b)} className="flex items-center gap-1 rounded-lg bg-violet-50 px-2 py-1.5 text-xs font-bold text-violet-700 ring-1 ring-violet-200 hover:bg-violet-100" title="Ask for a review on WhatsApp"><Star className="h-3.5 w-3.5" />Review</button>}
                                            {busy.startsWith(b._id) ? <Loader2 className="mx-2 h-4 w-4 animate-spin text-slate-400" /> : (
                                                <ActionMenu items={[
                                                    { label: "Edit booking", icon: Pencil, tone: "violet", onClick: () => setEditFor(b), hidden: !live },
                                                    { label: `Edit history (${b.editCount || 0})`, icon: History, onClick: () => setHistoryFor(b), hidden: !b.editCount },
                                                    { label: "Get review (WhatsApp)", icon: MessageSquare, onClick: () => setReviewFor(b), hidden: b.status !== "completed" || !!b.review },
                                                    { label: "Confirm", icon: CheckCircle2, onClick: () => setStatus(b, "confirmed", "Confirmed. The guest gets the ticket on WhatsApp"), hidden: b.status !== "pending" },
                                                    { label: "Mark arrived", icon: UserCheck, onClick: () => setStatus(b, "arrived", "Marked arrived"), hidden: b.status !== "confirmed" },
                                                    { label: "Complete trip", icon: Flag, onClick: () => setStatus(b, "completed", "Trip completed"), hidden: !["confirmed", "arrived"].includes(b.status) },
                                                    { label: "Back to pending", icon: Clock, onClick: () => setStatus(b, "pending", "Set to pending"), hidden: b.status !== "confirmed" },
                                                    { label: "Cancel booking", icon: Ban, tone: "red", onClick: () => setCancelFor(b), hidden: !live || b.status === "completed" },
                                                ]} />
                                            )}
                                        </div>
                                    </div>
                                    {expanded && <ActivityDetails b={b} />}
                                </Fragment>
                            );
                        })}
                    </div>
                )}
                {data && <Pager page={data.page} pages={data.pages} total={data.total} limit={data.limit} onPage={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: "smooth" }); }} />}
            </section>

            {ticketFor && <ActivityTicketDialog bookingRef={ticketFor} onClose={() => setTicketFor(null)} />}
            {editFor && <EditActivityBookingDialog key={editFor._id} booking={editFor} onClose={() => setEditFor(null)} onSaved={() => { toast.success("Booking updated"); reload(); }} />}
            {historyFor && <ActivityBookingEditHistoryDialog key={historyFor._id} booking={historyFor} onClose={() => setHistoryFor(null)} />}
            <ReviewDialog booking={reviewFor} onClose={() => setReviewFor(null)} onRated={(id, review) => patchRow(id, { review })} />
            <ConfirmDialog
                open={!!cancelFor}
                title={`Cancel ${cancelFor?.bookingId || ""}?`}
                confirmLabel="Cancel booking"
                tone="red"
                busy={!!cancelFor && busy === `${cancelFor._id}:cancelled`}
                onClose={() => setCancelFor(null)}
                onConfirm={async () => { if (await setStatus(cancelFor, "cancelled", "Booking cancelled")) setCancelFor(null); }}
            >
                <p><b>{cancelFor?.userName}</b> · {cancelFor?.activityName} on {keyLabel(cancelFor?.dateKey)}.</p>
                <p>The guest gets a cancellation message on WhatsApp. Any refund is done separately.</p>
            </ConfirmDialog>
        </div>
    );
}

function ActivityDetails({ b }) {
    const p = b.pricing || {};
    return (
        <div className="grid gap-3 border-t border-teal-100 bg-teal-50/30 px-4 py-4 sm:grid-cols-2 xl:grid-cols-4">
            <Box title="Guest" icon={User}>
                <Field label="Name">{b.userName}</Field>
                <Field label="Phone">{b.phone && <span className="flex flex-wrap items-center gap-2">{b.phone}<a href={telHref(b.phone)} className="text-teal-700" title="Call"><Phone className="h-3.5 w-3.5" /></a><a href={waLink(b.phone)} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-600">WhatsApp</a></span>}</Field>
                <Field label="Email">{b.email && !/walkin\.yatrimap\.com$/.test(b.email) ? b.email : ""}</Field>
            </Box>
            <Box title="Trip" icon={Calendar}>
                <Field label="Date and slot">{keyLabel(b.dateKey, true)}{b.activityTime ? ` · ${b.activityTime}` : ""}</Field>
                <Field label="Booked for">{b.quantity} × {b.variationName || b.activityName}{b.persons && b.persons !== b.quantity ? ` · ${b.persons} guests` : ""}{b.participants ? ` (${b.participants.adults || 0} adults, ${b.participants.children || 0} children)` : ""}</Field>
                <Field label="Company">{b.company ? `${b.company.name}${b.company.city ? `, ${b.company.city}` : ""}` : ""}</Field>
            </Box>
            <Box title="Payment" icon={CreditCard}>
                <div className="space-y-1 text-sm">
                    <Row k="Total" v={inr(b.netTotal)} bold />
                    {p.discount > 0 && <Row k="Discount" v={`−${inr(p.discount)}`} tone="text-emerald-600" />}
                    <Row k="Paid online" v={inr(p.advancePaid)} tone="text-emerald-600" />
                    {b.officeCollected > 0 && <Row k="Paid at office" v={inr(b.officeCollected)} tone="text-emerald-600" />}
                    <Row k="Pay at office" v={inr(b.balance)} tone="text-amber-600" />
                    {b.couponCode && <Row k="Coupon" v={b.couponCode} />}
                </div>
                {p.razorpayPaymentId && <p className="break-all font-mono text-[11px] text-slate-400">Razorpay {p.razorpayPaymentId}</p>}
            </Box>
            <Box title="More" icon={Info}>
                <Field label="Agent">{b.agentDeal?.agentName ? `${b.agentDeal.agentName}${b.agentDeal.agentCode ? ` (${b.agentDeal.agentCode})` : ""}` : b.agentId || ""}</Field>
                {b.customPackage?.packageId && <Field label="Package">{b.customPackage.bookingId || "Custom package"}</Field>}
                <Field label="Made by">{madeBy(b)}</Field>
                {lastEdit(b) && <Field label="Last edited by">{lastEdit(b)}</Field>}
                {b.panelLast && <Field label="Last change in the panel">{`${b.panelLast.by}: ${b.panelLast.summary} · ${stamp(b.panelLast.at)}`}</Field>}
                <Field label="Last update">{b.lastStatus ? `${b.lastStatus.status} · ${b.lastStatus.by || ""} · ${stamp(b.lastStatus.at)}` : ""}</Field>
                {(b.specialRequests || b.notes) && <Field label="Notes">{[b.specialRequests, b.notes].filter(Boolean).join(" · ")}</Field>}
            </Box>
        </div>
    );
}

/** Who made the booking: a YatriMap team member in the panel, the company's office, an agent or the guest. */
const madeBy = (b) => {
    if (b.panelBy?.name) return `${b.panelBy.name} · YatriMap panel`;
    if (b.createdBy?.role === "qr") return "Guest · office QR";
    if (b.createdBy?.name) return `${b.createdBy.name} · at the company office`;
    if (b.source === "walkin") return "At the company office";
    if (b.customPackage?.packageId) return "YatriMap panel (package)";
    if (b.agentDeal?.agentName) return `Agent ${b.agentDeal.agentName}`;
    return "Guest online";
};
/** The last "Edit booking" change: who and when (+ how many edits in all). */
const lastEdit = (b) => {
    const h = b.editHistory || [];
    const last = h[h.length - 1];
    if (!last) return "";
    return `${last.by || "Someone"}${last.role === "admin" ? " (YatriMap)" : " (company)"} · ${stamp(last.at)}${h.length > 1 ? ` · ${h.length} edits` : ""}`;
};

const Row = ({ k, v, bold, tone = "text-slate-800" }) => (
    <div className="flex justify-between gap-3"><span className="text-slate-500">{k}</span><span className={`${bold ? "font-bold" : "font-semibold"} ${tone}`}>{v}</span></div>
);

/** "Get review": the short no-login review link in a ready WhatsApp message (same as the company dashboard). */
function ReviewDialog({ booking, onClose, onRated }) {
    const [link, setLink] = useState({ id: null, url: "", loading: false });
    const rated = useRef(onRated);
    useEffect(() => { rated.current = onRated; });
    const id = booking?._id;
    useEffect(() => {
        if (!id) return undefined;
        let alive = true;
        api("POST", `/activity-booking/admin/bookings/${id}/review-link`).then((r) => {
            if (!alive) return;
            setLink({ id, url: r.ok ? r.data?.link || "" : "", loading: false });
            if (r.ok && r.data?.review) rated.current(id, { rating: r.data.review.rating });
        });
        return () => { alive = false; };
    }, [id]);
    if (!booking) return null;
    const message = `🌟 *Hello ${booking.userName || "Valued Customer"}!*

Thank you for booking *"${booking.activityName || "your activity"}"${booking.variationName ? ` (${booking.variationName})` : ""}* with YatriMap! 🛶✨
We hope you had a thrilling and wonderful experience!

We would truly appreciate your valuable feedback. Please take a quick minute to share your review & photos here:
👉 ${link.url}

Your review helps fellow travelers and means the world to us! Thank you 🙏`;
    const loadingLink = link.id !== id;
    const ready = !loadingLink && link.url;
    return (
        <Modal open onClose={onClose} title="Ask for a review">
            <div className="space-y-3 text-sm">
                <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                    <p className="flex justify-between"><span>Guest</span><b className="text-slate-900">{booking.userName}</b></p>
                    <p className="flex justify-between"><span>Phone</span><span className="font-mono">{booking.phone || "—"}</span></p>
                    <p className="flex justify-between gap-3"><span>Activity</span><span className="truncate text-right">{booking.activityName}{booking.variationName ? ` (${booking.variationName})` : ""}</span></p>
                </div>
                <div className="max-h-52 overflow-y-auto whitespace-pre-wrap rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs leading-relaxed text-emerald-950">
                    {loadingLink ? "Getting the review link…" : link.url ? message : "Could not make the review link. Try again in a minute."}
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <a href={ready ? waLink(booking.phone, message) : undefined} target="_blank" rel="noreferrer" aria-disabled={!ready} className={`flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3 font-bold text-white ${ready ? "" : "pointer-events-none opacity-50"}`}><MessageSquare className="h-4 w-4" />Send on WhatsApp</a>
                    <button type="button" disabled={!ready} onClick={() => navigator.clipboard.writeText(message).then(() => toast.success("Message copied"), () => toast.error("Couldn't copy"))} className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-3 font-bold text-slate-700 disabled:opacity-50"><Copy className="h-4 w-4" />Copy message</button>
                </div>
            </div>
        </Modal>
    );
}
