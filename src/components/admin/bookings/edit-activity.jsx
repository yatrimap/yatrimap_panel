"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Loader2, MessageCircle, Minus, Plus, Video } from "lucide-react";
import { Modal } from "@/components/admin/marketing/ui";
import { api, inr } from "@/lib/bookings";

/*
 * "Edit booking" and "Edit history" for an activity booking — the same screens and server calls as
 * the company dashboard (dashboard.yatrimap.com → components/booking-page/EditActivityBooking.jsx).
 * Keep the two in step.
 */

const unitText = (label = "Persons", n = 1) => `${n} ${n === 1 ? label.replace(/s$/, "") : label}`;
const MONEY = new Set(["Price each", "Price", "Discount", "Total", "Advance paid", "Pay at office", "Refund due"]);
const normSlot = (v) => String(v || "").trim().replace(/\s+/g, " ");
const isDateKey = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v));
const shortDate = (key) => {
    const [y, m, d] = String(key).split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};
const minutesLabel = (m) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")} ${m < 720 ? "AM" : "PM"}`;
const show = (field, v) => (MONEY.has(field) ? inr(v) : isDateKey(v) ? shortDate(v) : String(v));
/** Standard video price per guest (raft settings), or what was agreed before. */
const videoPerPersonOf = (m) => m?.videoOption?.perPerson || (m?.video > 0 && m.videoPersons ? Math.round(m.video / m.videoPersons) : 0);

function Stepper({ value, min = 1, max = 100, label, onChange }) {
    return (
        <div className="flex items-center rounded-xl bg-slate-100">
            <button type="button" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))} className="px-3 py-2 text-slate-700 disabled:opacity-30"><Minus size={15} /></button>
            <span className="min-w-[80px] text-center text-sm font-bold text-slate-900">{label ? unitText(label, value) : value}</span>
            <button type="button" disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))} className="px-3 py-2 text-slate-700 disabled:opacity-30"><Plus size={15} /></button>
        </div>
    );
}

/** Quantity / guests, price each, discount, advance, date, slot and rafting video — every change is logged in the edit history. */
export function EditActivityBookingDialog({ booking, onClose, onSaved }) {
    const [meta, setMeta] = useState(null);
    const [error, setError] = useState("");
    const [quantity, setQuantity] = useState(1);
    const [persons, setPersons] = useState(1);
    const [unitPrice, setUnitPrice] = useState("");
    const [discount, setDiscount] = useState("");
    const [advance, setAdvance] = useState("");
    const [note, setNote] = useState("");
    const [notify, setNotify] = useState(true);
    const [saving, setSaving] = useState(false);
    const [date, setDate] = useState("");
    const [slot, setSlot] = useState("");
    const [slots, setSlots] = useState([]);
    const [priceTouched, setPriceTouched] = useState(false);
    const [videoOn, setVideoOn] = useState(false);
    const [videoPersons, setVideoPersons] = useState(1);
    const [videoTotal, setVideoTotal] = useState("");
    const [videoTouched, setVideoTouched] = useState(false);

    useEffect(() => {
        if (!booking) return;
        api("GET", `/activity-booking/bookings/${booking._id}/edit`).then((r) => {
            if (!r.ok) { setError(r.message || "Could not load booking"); return; }
            const m = r.data.editMeta;
            setMeta(m);
            setQuantity(m.quantity);
            setPersons(m.persons);
            setUnitPrice(String(m.unitPrice));
            setDiscount(String(m.discount || ""));
            setAdvance(String(m.paidOnline || 0));
            setNote("");
            setDate(m.dateKey || "");
            setSlot(normSlot(m.activityTime));
            setSlots(r.data.slots || []);
            setPriceTouched(false);
            const hadVideo = m.video > 0;
            setVideoOn(hadVideo);
            setVideoPersons(hadVideo ? m.videoPersons || m.persons : m.persons);
            setVideoTotal(hadVideo ? String(m.video) : "");
            // A total that isn't the standard price × guests was agreed by hand: keep it as typed.
            setVideoTouched(hadVideo && m.video !== videoPerPersonOf(m) * (m.videoPersons || m.persons));
        });
    }, [booking]);

    useEffect(() => {
        if (!booking || !meta || !date || date === meta.dateKey) return undefined;
        let alive = true;
        api("GET", `/activity-booking/bookings/${booking._id}/edit?date=${date}`).then((r) => { if (alive) setSlots(r.ok ? r.data.slots || [] : []); });
        return () => { alive = false; };
    }, [booking, meta, date]);

    const pickSlot = (s) => {
        setSlot(s.label);
        if (s.price != null && !priceTouched) setUnitPrice(String(s.price));
    };

    const calc = useMemo(() => {
        if (!meta) return null;
        const price = Math.max(0, Math.round(Number(unitPrice) || 0));
        const guests = meta.mode === "group" ? persons : quantity * (meta.personsPerUnit || 1);
        // Rafting video (paid at the counter): standard price × guests, or the total typed in.
        const perPerson = videoPerPersonOf(meta);
        const vPersons = Math.max(1, Math.min(videoPersons, guests));
        const videoStandard = perPerson * vPersons;
        const video = videoOn ? (videoTouched ? Math.max(0, Math.round(Number(videoTotal) || 0)) : videoStandard) : 0;
        const hadVideo = meta.video > 0;
        const lineTotal = price * quantity;
        const subtotal = lineTotal + video;
        const disc = Math.max(0, Math.round(Number(discount) || 0));
        const total = Math.max(0, subtotal - disc);
        // Advance paid to YatriMap (online, UPI…); the company collects the rest at the counter.
        const adv = Math.max(0, Math.round(Number(advance) || 0));
        const advChanged = adv !== (meta.paidOnline || 0);
        const paid = adv + (meta.paidOffice || 0);
        return {
            price, lineTotal, subtotal, discount: disc, total, tooHigh: disc > subtotal, balance: Math.max(0, total - paid), refund: Math.max(0, paid - total),
            adv, advChanged, advTooHigh: advChanged && adv > total,
            guests, perPerson, vPersons, videoStandard, video,
            videoMissing: videoOn && video < 1,
            videoChanged: videoOn !== hadVideo || (videoOn && (video !== meta.video || vPersons !== (meta.videoPersons || meta.persons))),
        };
    }, [meta, quantity, persons, unitPrice, discount, advance, videoOn, videoPersons, videoTotal, videoTouched]);

    const dateChanged = meta && date && date !== meta.dateKey;
    const slotChanged = meta && normSlot(slot) !== normSlot(meta.activityTime);
    const changed = meta && calc && (quantity !== meta.quantity || (meta.mode === "group" && persons !== meta.persons) || calc.price !== meta.unitPrice || calc.discount !== meta.discount || calc.advChanged || dateChanged || slotChanged || calc.videoChanged);
    const canVideo = Boolean(meta && (meta.videoOption || meta.video > 0));
    const agentCash = meta?.advanceVia === "agent";
    const slotList = slot && !slots.some((x) => normSlot(x.label) === normSlot(slot)) ? [{ label: slot, start: null, price: null }, ...slots] : slots;

    // Optional chaining on purpose: the React Compiler reads these values while the dialog is still
    // loading (meta/calc empty) to decide when to rebuild save — plain calc.price crashed the dialog.
    const save = async () => {
        if (!meta || !calc) return;
        setSaving(true);
        setError("");
        const r = await api("PATCH", `/activity-booking/bookings/${booking._id}/edit`, {
            quantity, ...(meta?.mode === "group" ? { persons } : {}), unitPrice: calc?.price, discount: calc?.discount,
            ...(dateChanged ? { date } : {}), ...(slotChanged ? { activityTime: slot } : {}),
            ...(calc?.advChanged ? { advancePaid: calc?.adv } : {}),
            ...(calc?.videoChanged ? { video: videoOn ? { on: true, persons: calc?.vPersons, amount: calc?.video } : { on: false } } : {}),
            note, notify,
        });
        setSaving(false);
        if (!r.ok) { setError(r.message || "Could not save"); return; }
        onSaved?.(r.data);
        onClose();
    };

    return (
        <Modal open={!!booking} onClose={onClose} title={`Edit booking ${booking?.bookingId || ""}`}>
            <p className="-mt-1 mb-4 text-sm text-slate-500">{booking?.userName} · {booking?.variationName || booking?.activityName}. Every change is saved in the edit history.</p>
            {!meta ? (
                error ? <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-600">{error}</p> : <Loader2 className="mx-auto my-8 h-6 w-6 animate-spin text-slate-400" />
            ) : (
                <div className="space-y-4">
                    <div className="space-y-2 rounded-xl border border-slate-100 p-3">
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-bold text-slate-900">Date</span>
                            {meta.canChangeDate
                                ? <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-sm font-semibold" />
                                : <span className="text-xs font-semibold text-slate-500">{meta.dateKey ? shortDate(meta.dateKey) : ""} · locked after arrival</span>}
                        </div>
                        {dateChanged && <p className="text-xs font-semibold text-orange-600">Moving from {shortDate(meta.dateKey)} to {shortDate(date)}</p>}
                        <div>
                            <p className="mb-1 text-xs font-bold text-slate-500">Slot</p>
                            {slotList.length ? (
                                <div className="flex flex-wrap gap-1.5">
                                    {slotList.map((x) => {
                                        const on = normSlot(x.label) === normSlot(slot);
                                        return (
                                            <button key={x.label} type="button" onClick={() => pickSlot(x)} className={`rounded-lg border px-2.5 py-1 text-left text-xs font-semibold ${on ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-700"}`}>
                                                {x.label}
                                                {(x.start != null || x.price != null) && <span className={`block text-[10px] ${on ? "text-white/70" : "text-slate-400"}`}>{[x.start != null ? minutesLabel(x.start) : null, x.price != null ? inr(x.price) : null].filter(Boolean).join(" · ")}</span>}
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : (
                                <input value={slot} onChange={(e) => setSlot(e.target.value)} placeholder="No slots set for this day — type a time" className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm" />
                            )}
                        </div>
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-slate-100 p-3">
                        <div><p className="text-sm font-bold text-slate-900">{meta.label}</p><p className="text-xs text-slate-500">was {unitText(meta.label, meta.quantity)}</p></div>
                        <Stepper value={quantity} label={meta.label} onChange={setQuantity} />
                    </div>
                    {meta.mode === "group" && (
                        <div className="flex items-center justify-between rounded-xl border border-sky-100 bg-sky-50 p-3">
                            <div><p className="text-sm font-bold text-sky-900">Guests</p><p className="text-xs text-sky-700">was {meta.persons}</p></div>
                            <Stepper value={persons} max={500} onChange={setPersons} />
                        </div>
                    )}
                    <div className="grid grid-cols-2 gap-3">
                        <label className="text-xs font-bold text-slate-500">Price each
                            <input type="number" value={unitPrice} onChange={(e) => { setUnitPrice(e.target.value); setPriceTouched(true); }} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold" />
                        </label>
                        <label className="text-xs font-bold text-slate-500">Discount
                            <input type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0" className={`mt-1 w-full rounded-xl border bg-slate-50 px-3 py-2 text-sm font-bold ${calc.tooHigh ? "border-rose-300" : "border-slate-200"}`} />
                        </label>
                    </div>
                    <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3">
                        <label className="block text-xs font-bold text-emerald-900">Advance paid to YatriMap
                            <input
                                type="number"
                                min="0"
                                value={advance}
                                disabled={agentCash}
                                onChange={(e) => setAdvance(e.target.value)}
                                className={`mt-1 w-full rounded-xl border bg-white px-3 py-2 text-sm font-bold disabled:bg-slate-50 disabled:text-slate-400 ${calc.advTooHigh ? "border-rose-300" : "border-emerald-200"}`}
                            />
                        </label>
                        <p className="mt-1 text-xs text-emerald-800">
                            {agentCash
                                ? `${inr(meta.paidOnline)} is cash the agent took at the desk. It can't be changed here.`
                                : `was ${inr(meta.paidOnline || 0)}${meta.paidByRazorpay ? " · paid online" : ""} · the company collects the rest at the counter`}
                        </p>
                        {calc.advTooHigh && <p className="mt-1 text-xs font-semibold text-rose-600">The advance can&apos;t be more than the total ({inr(calc.total)})</p>}
                        {calc.advChanged && meta.paidByRazorpay && calc.adv < meta.paidOnline && (
                            <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-amber-700"><AlertTriangle size={13} /> {inr(meta.paidOnline)} came in online. Lowering it here does not refund the guest.</p>
                        )}
                    </div>
                    {canVideo && (
                        <div className="space-y-3 rounded-xl border border-pink-100 bg-pink-50 p-3">
                            <label className="flex cursor-pointer items-center justify-between gap-3">
                                <span>
                                    <span className="flex items-center gap-1.5 text-sm font-bold text-pink-900"><Video size={15} className="text-pink-500" /> Rafting video</span>
                                    <span className="text-xs text-pink-700">{meta.video > 0 ? `was ${inr(meta.video)} for ${meta.videoPersons || meta.persons}` : "Not added yet"} · paid at the counter</span>
                                </span>
                                <input type="checkbox" role="switch" checked={videoOn} onChange={(e) => setVideoOn(e.target.checked)} className="h-5 w-5 accent-pink-500" />
                            </label>
                            {videoOn && (
                                <>
                                    <div className="flex items-center justify-between gap-3">
                                        <div><p className="text-sm font-bold text-pink-900">Guests with video</p><p className="text-xs text-pink-700">of {calc.guests} in this booking</p></div>
                                        <Stepper value={calc.vPersons} max={calc.guests} onChange={setVideoPersons} />
                                    </div>
                                    <label className="block text-xs font-bold text-pink-900">Video total
                                        <input
                                            type="number"
                                            value={videoTouched ? videoTotal : String(calc.videoStandard || "")}
                                            onChange={(e) => { setVideoTotal(e.target.value); setVideoTouched(true); }}
                                            className={`mt-1 w-full rounded-xl border bg-white px-3 py-2 text-sm font-bold ${calc.videoMissing ? "border-rose-300" : "border-pink-200"}`}
                                        />
                                        <span className="mt-1 block font-normal text-pink-700">
                                            {calc.videoMissing ? "Enter the video total, or switch the video off" : calc.perPerson ? `Standard ${inr(calc.perPerson)} × ${calc.vPersons} = ${inr(calc.videoStandard)}` : ""}
                                        </span>
                                    </label>
                                    {videoTouched && calc.perPerson > 0 && calc.video !== calc.videoStandard && (
                                        <button type="button" onClick={() => { setVideoTouched(false); setVideoTotal(""); }} className="text-xs font-bold text-pink-600 underline underline-offset-2">
                                            Use the standard {inr(calc.videoStandard)}
                                        </button>
                                    )}
                                </>
                            )}
                        </div>
                    )}
                    <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-sm">
                        <div className="flex justify-between text-slate-500"><span>{unitText(meta.label, quantity)} × {inr(calc.price)}</span><span>{inr(calc.lineTotal)}</span></div>
                        {(calc.video > 0 || meta.video > 0) && <div className="flex justify-between text-pink-700"><span>Video{calc.video > 0 ? ` · ${calc.vPersons} guests` : " removed"} <span className="text-xs text-slate-400">(was {inr(meta.video || 0)})</span></span><span>{inr(calc.video)}</span></div>}
                        {calc.discount > 0 && <div className="flex justify-between text-emerald-600"><span>Discount</span><span>−{inr(calc.discount)}</span></div>}
                        <div className="flex justify-between border-t border-dashed pt-1 font-bold text-slate-900"><span>Total <span className="text-xs font-normal text-slate-400">(was {inr(meta.total)})</span></span><span>{inr(calc.total)}</span></div>
                        <div className={`flex justify-between ${calc.advChanged ? "font-semibold text-emerald-700" : "text-slate-500"}`}><span>Advance to YatriMap{calc.advChanged && <span className="text-xs font-normal text-slate-400"> (was {inr(meta.paidOnline || 0)})</span>}</span><span>{inr(calc.adv)}</span></div>
                        {meta.paidOffice > 0 && <div className="flex justify-between text-slate-500"><span>Collected at the office</span><span>{inr(meta.paidOffice)}</span></div>}
                        {calc.refund > 0
                            ? <div className="flex items-center justify-between font-bold text-rose-600"><span className="flex items-center gap-1"><AlertTriangle size={14} /> Refund to guest</span><span>{inr(calc.refund)}</span></div>
                            : <div className="flex justify-between font-bold text-amber-600"><span>Pay at office</span><span>{inr(calc.balance)}</span></div>}
                    </div>
                    <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reason (saved in the log)" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
                    <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                        <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
                        <MessageCircle size={15} className="text-emerald-600" /> Send the updated ticket to the guest on WhatsApp
                    </label>
                    {error && <p className="rounded-lg bg-rose-50 p-2 text-sm text-rose-600">{error}</p>}
                    <button type="button" disabled={!changed || calc.tooHigh || calc.advTooHigh || calc.videoMissing || saving} onClick={save} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 py-3 text-sm font-bold text-white disabled:opacity-40">
                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : changed ? `Save · new total ${inr(calc.total)}` : "No changes yet"}
                    </button>
                </div>
            )}
        </Modal>
    );
}

/** What changed, who changed it and when. */
export function ActivityBookingEditHistoryDialog({ booking, onClose }) {
    const history = (booking?.editHistory || []).slice().reverse();
    return (
        <Modal open={!!booking} onClose={onClose} title={`Edit history · ${booking?.bookingId || ""}`}>
            <p className="-mt-1 mb-3 text-sm text-slate-500">{history.length} change{history.length === 1 ? "" : "s"}</p>
            <div className="space-y-3">
                {history.map((h, i) => (
                    <div key={i} className="rounded-xl border border-slate-100 p-3">
                        <div className="flex items-center justify-between text-sm">
                            <span className="font-bold text-slate-900">{h.by || "Someone"} <span className={`ml-1 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${h.role === "admin" ? "bg-orange-50 text-orange-600" : "bg-violet-50 text-violet-600"}`}>{h.role === "admin" ? "YatriMap" : "Company"}</span></span>
                            <span className="text-xs text-slate-400">{new Date(h.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>
                        </div>
                        <div className="mt-2 space-y-1">
                            {(h.changes || []).map((c, j) => (
                                <div key={j} className="flex justify-between gap-3 text-xs">
                                    <span className="text-slate-500">{c.field}</span>
                                    <span><span className="text-slate-400 line-through">{show(c.field, c.from)}</span> → <b>{show(c.field, c.to)}</b></span>
                                </div>
                            ))}
                        </div>
                        {h.note && <p className="mt-2 rounded-lg bg-slate-50 px-2 py-1 text-xs italic text-slate-600">“{h.note}”</p>}
                    </div>
                ))}
            </div>
        </Modal>
    );
}
