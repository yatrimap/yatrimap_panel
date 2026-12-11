"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Bike, Briefcase, Building2, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, FileText, Loader2, MessageSquare, Package, Phone, Tent, Ticket, User } from "lucide-react";
import { Tile } from "@/components/admin/marketing/ui";
import { ActivityTicketDialog } from "@/components/admin/activity-ticket";
import { RentalTicketDialog } from "@/components/admin/bookings/rental-ticket";
import { Box, Field, Pill } from "@/components/admin/bookings/ui";
import { STAY_TONE } from "@/components/admin/bookings/hotel-tab";
import { addDaysKey, api, inr, keyLabel, stamp, telHref, todayKey, useApiGet, waLink } from "@/lib/bookings";

/*
 * Bookings (home): what happens on one day, or what was booked on it. Hotels show one row per stay
 * (the website booking and the hotel's copy are one stay), and the items of a custom package show
 * inside the package. To change a status or check a guest out, "Manage" opens All bookings.
 */

const TYPES = [
    { key: "activity", label: "Activities", icon: Tent, color: "#2563eb", manage: "activity" },
    { key: "hotel", label: "Hotels", icon: Building2, color: "#0f766e", manage: "hotel" },
    { key: "rental", label: "Rentals", icon: Bike, color: "#ef4444", manage: "rental" },
    { key: "package", label: "Packages", icon: Package, color: "#d97706" },
    { key: "custom-package", label: "Custom packages", icon: Briefcase, color: "#8b5cf6" },
];
const TYPE = Object.fromEntries(TYPES.map((t) => [t.key, t]));
const DEAD = ["cancelled", "canceled", "refunded", "no-show", "no_show", "CANCELLED", "NO_SHOW"];

const toneOf = (b) => {
    if (b.type === "hotel") return STAY_TONE[b.status] || "slate";
    const s = String(b.status || "").toLowerCase();
    if (["confirmed", "completed", "paid"].includes(s)) return "green";
    if (["arrived", "picked_up"].includes(s)) return "blue";
    if (DEAD.map((x) => x.toLowerCase()).includes(s) || s === "failed") return "red";
    return "amber";
};
const isLive = (b) => !DEAD.includes(b.status);
// Booking dates are stored at UTC or Indian midnight (or a check-in time); +6 h lands both on the right day.
const keyOf = (d) => (d ? new Date(new Date(d).getTime() + 6 * 3600000).toISOString().slice(0, 10) : "");
const monthOf = (key) => key.slice(0, 7);
const monthLabel = (m) => {
    const [y, mo] = m.split("-").map(Number);
    return new Date(y, mo - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
};
const shiftMonth = (m, n) => {
    const [y, mo] = m.split("-").map(Number);
    const d = new Date(y, mo - 1 + n, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

/** initialDate / initialTab come from the link: the team's WhatsApp alerts open /?date=2026-11-18&tab=activity */
export function DashboardClient({ initialDate = "", initialTab = "" }) {
    const today = todayKey();
    const start = /^\d{4}-\d{2}-\d{2}$/.test(initialDate) ? initialDate : today;
    const [month, setMonth] = useState(monthOf(start));
    const [selected, setSelected] = useState(start);
    const [mode, setMode] = useState("trip"); // trip | booked
    const [type, setType] = useState(initialTab === "all" || TYPE[initialTab] ? initialTab : "all");
    const [showMonth, setShowMonth] = useState(false);

    const { data, error, loading, setData, reload } = useApiGet(`/admin/insights/bookings?month=${month}&date=${selected}`);

    const pickDay = (key) => {
        setSelected(key);
        if (monthOf(key) !== month) setMonth(monthOf(key));
    };

    const sections = useMemo(() => (mode === "booked" ? data?.createdOnDate?.sections : data?.selectedDate?.sections) || {}, [data, mode]);
    const list = useMemo(() => TYPES.flatMap((t) => (type === "all" || type === t.key ? sections[t.key] || [] : [])), [sections, type]);
    const dayAll = TYPES.flatMap((t) => sections[t.key] || []);
    const dayValue = dayAll.filter(isLive).reduce((s, b) => s + (Number(b.amount) || 0), 0);
    const dayPaid = dayAll.filter(isLive).reduce((s, b) => s + (Number(b.paid) || 0), 0);
    const dayPhrase = selected === today ? "today" : selected === addDaysKey(today, 1) ? "tomorrow" : `on ${keyLabel(selected)}`;

    const saveNote = async (b, note) => {
        const r = await api("PATCH", `/admin/insights/bookings/${b.type}/${b.rawId}/note`, { note, source: b.source });
        if (!r.ok) { toast.error(r.message || "Could not save the note"); return false; }
        toast.success("Note saved");
        setData((d) => {
            if (!d) return d;
            const fix = (secs) => Object.fromEntries(Object.entries(secs || {}).map(([k, v]) => [k, v.map((x) => (x.id === b.id ? { ...x, notes: note } : x))]));
            return { ...d, selectedDate: { ...d.selectedDate, sections: fix(d.selectedDate.sections) }, createdOnDate: d.createdOnDate ? { ...d.createdOnDate, sections: fix(d.createdOnDate.sections) } : d.createdOnDate };
        });
        return true;
    };

    return (
        <div className="space-y-4">
            <DayPicker
                today={today}
                selected={selected}
                month={month}
                days={data?.calendar?.days || []}
                showMonth={showMonth}
                onToggleMonth={() => setShowMonth((v) => !v)}
                onPick={pickDay}
                onMonth={(m) => setMonth(m)}
            />

            <section className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
                <Tile label={mode === "booked" ? `Booked ${dayPhrase}` : `Happening ${dayPhrase}`} value={data ? dayAll.length : "—"} hint={data ? TYPES.filter((t) => (sections[t.key] || []).length).map((t) => `${(sections[t.key] || []).length} ${t.label.toLowerCase()}`).join(" · ") || "nothing" : ""} />
                <Tile label={`Value ${dayPhrase}`} value={data ? inr(dayValue) : "—"} hint={data ? `${inr(dayPaid)} paid so far` : ""} tone="text-teal-700" />
                <Tile label={`New bookings ${dayPhrase}`} value={data ? data.createdOnDate?.totalBookings || 0 : "—"} hint={data ? `${inr(data.createdOnDate?.totalRevenue || 0)} in new bookings` : ""} tone="text-emerald-700" />
                <Tile label={monthLabel(month)} value={data ? data.metrics.totalBookings : "—"} hint={data ? `${inr(data.metrics.totalRevenue)} · ${data.metrics.activeAgents} active agents` : ""} />
            </section>

            <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-3 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
                        <button type="button" onClick={() => setMode("trip")} className={`rounded-lg px-3 py-1.5 ${mode === "trip" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>Happening {dayPhrase}</button>
                        <button type="button" onClick={() => setMode("booked")} className={`rounded-lg px-3 py-1.5 ${mode === "booked" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>Booked {dayPhrase}</button>
                    </div>
                    <Link href="/admin/all-bookings" className="text-xs font-bold text-teal-700 hover:underline">See every booking →</Link>
                </div>
                <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
                    <TypeChip active={type === "all"} onClick={() => setType("all")} count={dayAll.length}>All</TypeChip>
                    {TYPES.map((t) => <TypeChip key={t.key} active={type === t.key} onClick={() => setType(t.key)} count={(sections[t.key] || []).length} color={t.color}>{t.label}</TypeChip>)}
                </div>
            </section>

            <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
                {error ? (
                    <div className="m-4 flex items-center justify-between gap-3 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700"><span>{error}</span><button type="button" onClick={reload} className="rounded-lg bg-white px-3 py-1.5 font-semibold ring-1 ring-rose-200">Try again</button></div>
                ) : !data ? (
                    <div className="space-y-2 p-4">{[1, 2, 3, 4].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-slate-100" />)}</div>
                ) : !list.length ? (
                    <div className="flex flex-col items-center px-6 py-14 text-center text-slate-500">
                        <FileText className="h-9 w-9 text-slate-300" />
                        <p className="mt-3 font-semibold text-slate-700">{mode === "booked" ? `Nothing was booked on ${keyLabel(selected)}` : `No ${type === "all" ? "" : `${TYPE[type].label.toLowerCase()} `}bookings on ${keyLabel(selected)}`}</p>
                        <p className="mt-1 text-sm text-slate-400">Pick another day above.</p>
                    </div>
                ) : (
                    <div className={loading ? "opacity-60" : ""}>
                        {TYPES.filter((t) => type === "all" || type === t.key).map((t) => {
                            const rows = sections[t.key] || [];
                            if (!rows.length) return null;
                            const I = t.icon;
                            return (
                                <div key={t.key}>
                                    {type === "all" && (
                                        <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50 px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                                            <I className="h-4 w-4" style={{ color: t.color }} />{t.label}<span className="font-semibold text-slate-400">· {rows.length}</span>
                                        </div>
                                    )}
                                    <div className="divide-y divide-slate-100">
                                        {rows.map((b) => <BookingRow key={b.id} b={b} showBookedFor={mode === "booked"} onSaveNote={saveNote} />)}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>
        </div>
    );
}

function TypeChip({ active, onClick, count, color, children }) {
    return (
        <button type="button" onClick={onClick} className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-semibold transition ${active ? "bg-slate-900 text-white shadow-sm" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
            {color && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />}
            {children}
            <span className={`rounded-full px-1.5 text-[11px] ${active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"}`}>{count}</span>
        </button>
    );
}

/** Seven-day strip (today first) + the month calendar on demand. */
function DayPicker({ today, selected, month, days, showMonth, onToggleMonth, onPick, onMonth }) {
    const byKey = Object.fromEntries(days.map((d) => [d.date, d]));
    const strip = Array.from({ length: 7 }, (_, i) => addDaysKey(today, i));
    if (!strip.includes(selected)) strip.unshift(selected);
    const first = new Date(`${month}-01T00:00:00`);
    const blanks = first.getDay();
    const inMonth = Array.from({ length: new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate() }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
    return (
        <section className="rounded-3xl border border-slate-200 bg-white p-3 sm:p-4">
            <div className="flex items-center gap-2">
                <div className="-mx-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
                    {strip.map((key) => {
                        const d = byKey[key];
                        const on = key === selected;
                        const [y, m, dd] = key.split("-").map(Number);
                        const date = new Date(y, m - 1, dd);
                        return (
                            <button key={key} type="button" onClick={() => onPick(key)} className={`flex w-[4.6rem] shrink-0 flex-col items-center rounded-2xl px-2 py-2 transition ${on ? "bg-slate-900 text-white shadow-md" : "bg-slate-50 text-slate-700 hover:bg-teal-50"}`}>
                                <span className={`text-[10px] font-bold uppercase tracking-wider ${on ? "text-teal-300" : "text-slate-400"}`}>{key === today ? "Today" : key === addDaysKey(today, 1) ? "Tmrw" : date.toLocaleDateString("en-IN", { weekday: "short" })}</span>
                                <span className="text-lg font-bold leading-tight">{dd}</span>
                                <span className={`text-[10px] ${on ? "text-white/70" : "text-slate-400"}`}>{d ? `${d.totalBookings} bk` : date.toLocaleDateString("en-IN", { month: "short" })}</span>
                            </button>
                        );
                    })}
                </div>
                <button type="button" onClick={onToggleMonth} className={`flex shrink-0 items-center gap-1.5 rounded-2xl px-3 py-3 text-xs font-bold ring-1 ${showMonth ? "bg-teal-50 text-teal-800 ring-teal-200" : "bg-white text-slate-600 ring-slate-200"}`}>
                    <CalendarDays className="h-4 w-4" /><span className="hidden sm:inline">Month</span><ChevronDown className={`h-3.5 w-3.5 transition ${showMonth ? "rotate-180" : ""}`} />
                </button>
            </div>
            {showMonth && (
                <div className="mt-3 border-t border-slate-100 pt-3">
                    <div className="mb-2 flex items-center justify-between">
                        <button type="button" onClick={() => onMonth(shiftMonth(month, -1))} className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></button>
                        <p className="text-sm font-bold text-slate-900">{monthLabel(month)}</p>
                        <button type="button" onClick={() => onMonth(shiftMonth(month, 1))} className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Next month"><ChevronRight className="h-4 w-4" /></button>
                    </div>
                    <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase text-slate-400">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <span key={d}>{d}</span>)}</div>
                    <div className="mt-1 grid grid-cols-7 gap-1">
                        {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
                        {inMonth.map((key) => {
                            const d = byKey[key];
                            const on = key === selected;
                            return (
                                <button key={key} type="button" onClick={() => onPick(key)} title={d?.preview?.map((p) => `${p.title} · ${p.customerName || ""}`).join("\n")} className={`flex min-h-[3.4rem] flex-col items-start rounded-xl p-1.5 text-left transition sm:min-h-[4.2rem] sm:p-2 ${on ? "bg-slate-900 text-white" : key === today ? "bg-teal-50 ring-1 ring-teal-200" : "bg-slate-50 hover:bg-teal-50"}`}>
                                    <span className="text-xs font-bold">{Number(key.slice(-2))}</span>
                                    {d?.totalBookings > 0 && (
                                        <>
                                            <span className="mt-auto flex gap-0.5">{d.markers.map((mk) => <span key={mk.type} className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: mk.color }} />)}</span>
                                            <span className={`hidden text-[10px] sm:block ${on ? "text-white/70" : "text-slate-500"}`}>{d.totalBookings} · {inr(d.totalRevenue)}</span>
                                        </>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </section>
    );
}

const whenText = (b) => {
    if (b.type === "hotel" && b.stay) return `${keyLabel(keyOf(b.stay.checkIn))} → ${keyLabel(keyOf(b.stay.checkOut))} · ${b.stay.nights || 1} ${b.stay.nights === 1 ? "night" : "nights"}`;
    if (b.type === "activity") return [b.schedule?.time, b.schedule?.quantity ? `${b.schedule.quantity} ${b.schedule.quantity === 1 ? "guest" : "guests"}` : ""].filter(Boolean).join(" · ");
    if (b.schedule?.startDate && b.schedule?.endDate && b.type !== "custom-package") return `${keyLabel(keyOf(b.schedule.startDate))} → ${keyLabel(keyOf(b.schedule.endDate))}${b.schedule.quantity > 1 ? ` · ${b.schedule.quantity} vehicles` : ""}`;
    if (b.type === "custom-package") return `${b.items?.length || 0} items`;
    return "";
};

const subtitleOf = (b) => {
    if (b.type === "hotel") return [b.subtitle, b.stay?.roomNumbers?.length ? `Room ${b.stay.roomNumbers.join(", ")}` : "", b.secondaryInfo].filter(Boolean).join(" · ");
    if (b.type === "activity") return [b.secondaryInfo, b.companyInfo?.name].filter(Boolean).join(" · ");
    if (b.type === "rental") return b.hubInfo?.name || b.secondaryInfo;
    if (b.type === "custom-package") return (b.items || []).map((i) => i.itemType).filter(Boolean).join(" + ");
    return b.secondaryInfo;
};

function BookingRow({ b, showBookedFor, onSaveNote }) {
    const [open, setOpen] = useState(false);
    const [ticket, setTicket] = useState(false);
    const t = TYPE[b.type] || TYPES[0];
    const I = t.icon;
    const live = isLive(b);
    const title = b.type === "custom-package" ? `Custom package · ${b.customer?.name || "Guest"}` : b.title;
    const manage = t.manage ? `/admin/all-bookings?tab=${t.manage}&q=${encodeURIComponent(b.bookingCode)}` : b.type === "custom-package" ? "/admin/custom-package" : null;
    const canTicket = live && (b.type === "activity" || b.type === "rental");
    return (
        <Fragment>
            <div onClick={() => setOpen((o) => !o)} className={`grid cursor-pointer grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-1 px-4 py-3 transition hover:bg-slate-50/80 lg:grid-cols-[auto_1.6fr_1fr_1fr_0.75fr_auto] ${open ? "bg-teal-50/40" : ""}`}>
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{ backgroundColor: `${t.color}14`, color: t.color }}><I className="h-5 w-5" /></div>
                <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="truncate font-semibold text-slate-900">{title}</span>
                        <span className="font-mono text-[11px] text-slate-400">{b.bookingCode}</span>
                    </p>
                    <p className="truncate text-xs text-slate-500">{subtitleOf(b)}</p>
                </div>
                <div className="justify-self-end lg:hidden"><Pill tone={toneOf(b)}>{b.statusLabel || b.status}</Pill></div>
                <div className="col-span-2 col-start-2 min-w-0 text-sm lg:col-span-1 lg:col-start-auto">
                    <p className="truncate font-medium text-slate-800">{b.customer?.name || "Guest"}</p>
                    <p className="truncate text-xs text-slate-500">{b.customer?.phone}</p>
                </div>
                <div className="col-span-2 col-start-2 text-xs text-slate-500 lg:col-span-1 lg:col-start-auto">
                    <p className="font-medium text-slate-700">{whenText(b)}</p>
                    {showBookedFor ? <p>for {keyLabel(keyOf(b.bookingDate))}</p> : b.createdAt && <p>booked {stamp(b.createdAt)}</p>}
                </div>
                <div className="hidden lg:block"><Pill tone={toneOf(b)}>{b.statusLabel || b.status}</Pill></div>
                <div className="col-start-3 row-start-2 text-right lg:col-start-auto lg:row-start-auto">
                    <p className="font-bold text-slate-900">{inr(b.amount)}</p>
                    {live && Number(b.balance) > 0 ? <p className="text-[11px] font-semibold text-amber-600">Due {inr(b.balance)}</p> : live && Number(b.paid) > 0 ? <p className="text-[11px] font-semibold text-emerald-600">Paid</p> : !live ? <p className="text-[11px] text-slate-400">not counted</p> : null}
                </div>
            </div>
            {open && (
                <div className="space-y-3 border-t border-teal-100 bg-teal-50/30 px-4 py-4">
                    {b.type === "custom-package" && b.items?.length > 0 && (
                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {b.items.map((item, i) => (
                                <div key={i} className="rounded-xl border border-violet-100 bg-white p-3 text-sm">
                                    <div className="flex items-center justify-between gap-2">
                                        <Pill tone={item.itemType === "Hotel" ? "teal" : item.itemType === "Rental" ? "red" : "blue"}>{item.itemType}</Pill>
                                        <span className="font-semibold">{inr(item.price)}</span>
                                    </div>
                                    <p className="mt-1.5 line-clamp-1 font-medium text-slate-800">{item.name}</p>
                                    <p className="text-xs text-slate-500">Qty {item.quantity} · {item.itemType === "Activity" ? keyLabel(keyOf(item.activityDate)) : `${keyLabel(keyOf(item.checkIn))} → ${keyLabel(keyOf(item.checkOut))}`}</p>
                                </div>
                            ))}
                        </div>
                    )}
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <Box title="Guest" icon={User}>
                            <Field label="Name">{b.customer?.name}</Field>
                            <Field label="Phone">{b.customer?.phone && <span className="flex flex-wrap items-center gap-2">{b.customer.phone}<a href={telHref(b.customer.phone)} className="text-teal-700" title="Call"><Phone className="h-3.5 w-3.5" /></a><a href={waLink(b.customer.phone)} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-600">WhatsApp</a></span>}</Field>
                            <Field label="Email">{b.customer?.email && !/walkin\.yatrimap\.com$/.test(b.customer.email) ? b.customer.email : ""}</Field>
                        </Box>
                        <Box title="Booking" icon={Briefcase}>
                            <Field label="Status">{b.statusLabel || b.status} · {b.paymentStatus}</Field>
                            <Field label="Money">{inr(b.amount)}{Number(b.paid) > 0 ? ` · paid ${inr(b.paid)}` : ""}{Number(b.balance) > 0 ? ` · due ${inr(b.balance)}` : ""}</Field>
                            <Field label="Provider">{b.hotelInfo?.name || b.hubInfo?.name || b.companyInfo?.name || ""}</Field>
                            {b.hasAgent && b.agent && <Field label="Agent">{b.agent.fullName} ({b.agent.agentCode}){b.commission?.commissionAmount ? ` · commission ${inr(b.commission.commissionAmount)}` : ""}</Field>}
                        </Box>
                        <NoteBox b={b} onSave={onSaveNote} />
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                        {canTicket && <button type="button" onClick={() => setTicket(true)} className="flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2 text-sm font-bold text-white hover:bg-orange-600"><Ticket className="h-4 w-4" />Ticket · send / download</button>}
                        {manage && <Link href={manage} className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800">{b.type === "hotel" ? "Manage stay · check out" : "Manage booking"} →</Link>}
                    </div>
                </div>
            )}
            {ticket && b.type === "activity" && <ActivityTicketDialog bookingRef={b.rawId} onClose={() => setTicket(false)} />}
            {ticket && b.type === "rental" && <RentalTicketLoader code={b.bookingCode} onClose={() => setTicket(false)} />}
        </Fragment>
    );
}

function NoteBox({ b, onSave }) {
    const [text, setText] = useState(b.notes || "");
    const [saving, setSaving] = useState(false);
    const changed = text !== (b.notes || "");
    return (
        <Box title="Admin note" icon={MessageSquare}>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="Note for the team…" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-teal-500 focus:bg-white" />
            <button type="button" disabled={!changed || saving} onClick={async () => { setSaving(true); await onSave(b, text.trim()); setSaving(false); }} className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 disabled:opacity-40">
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}Save note
            </button>
        </Box>
    );
}

/** The Bookings list has a short rental row; the ticket needs the full one (hub, vehicle numbers, ticket link). */
function RentalTicketLoader({ code, onClose }) {
    const [booking, setBooking] = useState(null);
    const close = useRef(onClose);
    useEffect(() => { close.current = onClose; });
    useEffect(() => {
        let alive = true;
        api("GET", `/admin/insights/all-bookings/rental?q=${encodeURIComponent(code)}&limit=10`).then((r) => {
            if (!alive) return;
            const hit = r.ok ? r.data.items.find((x) => x.ref === code) : null;
            if (hit) setBooking(hit);
            else { toast.error(r.ok ? "Ticket not found" : r.message); close.current(); }
        });
        return () => { alive = false; };
    }, [code]);
    return booking ? <RentalTicketDialog booking={booking} onClose={onClose} /> : null;
}
