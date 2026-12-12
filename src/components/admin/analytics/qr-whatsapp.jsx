"use client";

import { useState } from "react";
import { Ban, CheckCircle2, Download, Eye, MailOpen, MessageCircle, QrCode, Search, ShoppingBag, Users } from "lucide-react";
import { BarList, Columns, Delta, Sparkline, inr, num, pct } from "./charts";
import { Card, Chips, Note, Stat, Td, Th, ago, dateTime, downloadCsv, phone } from "./parts";

const KINDS = {
    agent: { label: "Agent shop", tone: "bg-blue-50 text-blue-700 ring-blue-200" },
    office: { label: "Company office", tone: "bg-amber-50 text-amber-800 ring-amber-200" },
    hub: { label: "Rental hub", tone: "bg-teal-50 text-teal-800 ring-teal-200" },
    shop: { label: "TouristGo shop", tone: "bg-slate-100 text-slate-700 ring-slate-200" },
};
const kindOf = (k) => KINDS[k] || KINDS.shop;
const pad2 = (h) => String(h).padStart(2, "0");

/* ------------------------------------------------------------------ QR */

export function QrTab({ data, now }) {
    const rows = data.qr.rows;
    const cities = [...new Set(rows.map((r) => (r.city || "").trim().toLowerCase()).filter(Boolean))].sort();
    const [kind, setKind] = useState("all");
    const [cityPick, setCity] = useState(null); // null = Rishikesh when it is on the list
    const [show, setShow] = useState("all");
    const [q, setQ] = useState("");
    const city = cityPick ?? (cities.includes("rishikesh") ? "rishikesh" : "");

    const inCity = rows.filter((r) => !city || (r.city || "").trim().toLowerCase() === city);
    const ofKind = inCity.filter((r) => kind === "all" || (kind === "shop" ? !["agent", "office", "hub"].includes(r.kind) : r.kind === kind));
    const needle = q.trim().toLowerCase();
    const list = ofKind.filter((r) => {
        if (show === "scanned" && !r.scans) return false;
        if (show === "quiet" && r.scans) return false;
        if (show === "never" && r.totalScans) return false;
        if (!needle) return true;
        return [r.name, r.code, r.owner, r.phone].some((v) => String(v || "").toLowerCase().includes(needle));
    });

    const scans = inCity.reduce((a, r) => a + r.scans, 0);
    const prevScans = inCity.reduce((a, r) => a + r.prevScans, 0);
    const working = inCity.filter((r) => r.scans > 0).length;
    const never = inCity.filter((r) => !r.totalScans).length;
    const bookedAfter = inCity.reduce((a, r) => a + r.bookedAfterScan, 0);
    const kindCount = (k) => inCity.filter((r) => (k === "shop" ? !["agent", "office", "hub"].includes(r.kind) : r.kind === k)).length;
    const top = [...inCity].filter((r) => r.scans > 0).sort((a, b) => b.scans - a.scans).slice(0, 8);

    const exportCsv = () => downloadCsv(
        `qr-scans-${data.range.days}d.csv`,
        ["QR", "Code", "Type", "City", "Owner", "Phone", `Scans (${data.range.days} days)`, "People", "Scans before", "All-time scans", "First scan", "Last scan", "Bookings after scan", "Booking value after scan", "Bookings (records)"],
        list.map((r) => [r.name, r.code, kindOf(r.kind).label, r.city, r.owner || "", r.phone || "", r.scans, r.people, r.prevScans, r.totalScans, dateTime(r.firstScan), dateTime(r.lastScan), r.bookedAfterScan, r.valueAfterScan, r.bookings ?? ""]),
    );

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                <Stat icon={QrCode} label="QR codes on the list" value={num(inCity.length)} sub={city ? `In ${city[0].toUpperCase()}${city.slice(1)}` : "All cities"} />
                <Stat icon={Eye} label="Scans" value={num(scans)} cur={scans} prev={prevScans} sub="Against the same number of days before" spark={data.daily.map((d) => d.scans)} />
                <Stat icon={CheckCircle2} label="Scanned in this period" value={`${num(working)} / ${num(inCity.length)}`} sub={`${pct(working, inCity.length)} of the QR codes`} />
                <Stat icon={Ban} label="Never scanned at all" value={num(never)} sub="No scan since tracking started" />
                <Stat icon={ShoppingBag} label="Bookings after a scan" value={num(bookedAfter)} sub="Booked in the same visit as the scan" />
            </div>

            <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
                <Card title="QR scans per day" sub="Every scan of an agent shop, company office or rental hub QR">
                    <Columns rows={data.daily} series={[{ key: "scans", label: "Scans", color: "#257de0" }]} />
                </Card>
                <Card title="Most scanned QR codes" sub="In this period">
                    <BarList rows={top.map((r) => ({ key: r.code, label: r.name, value: r.scans, sub: `${kindOf(r.kind).label} · ${r.code} · ${num(r.people)} people` }))} empty="No QR scans in this period yet" />
                </Card>
            </div>

            <Card
                title="Every QR code"
                sub="Scans in this period, the trend per day, and the last time each one was scanned"
                right={<button type="button" onClick={exportCsv} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Download className="h-3.5 w-3.5" />Excel (CSV)</button>}
            >
                <div className="mb-3 flex flex-col gap-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                        <Chips value={kind} onChange={setKind} options={[
                            { value: "all", label: "All", count: inCity.length },
                            { value: "agent", label: "Agent shops", count: kindCount("agent") },
                            { value: "office", label: "Company offices", count: kindCount("office") },
                            { value: "hub", label: "Rental hubs", count: kindCount("hub") },
                            { value: "shop", label: "Other", count: kindCount("shop") },
                        ]} />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <select value={city} onChange={(e) => setCity(e.target.value)} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
                            <option value="">All cities</option>
                            {cities.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}
                        </select>
                        <select value={show} onChange={(e) => setShow(e.target.value)} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
                            <option value="all">All QR codes</option>
                            <option value="scanned">Scanned in this period</option>
                            <option value="quiet">Not scanned in this period</option>
                            <option value="never">Never scanned at all</option>
                        </select>
                        <label className="relative min-w-[12rem] flex-1 sm:max-w-xs">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Shop, code, owner or phone" className="w-full rounded-full border border-slate-200 py-1.5 pl-8 pr-3 text-xs outline-none focus:border-slate-400" />
                        </label>
                        <span className="text-xs text-slate-500">{num(list.length)} shown</span>
                    </div>
                </div>
                <div className="-mx-4 overflow-x-auto sm:-mx-5">
                    <table className="w-full min-w-[860px] text-sm">
                        <thead className="border-y border-slate-100 bg-slate-50/70">
                            <tr><Th>QR code</Th><Th right>Scans</Th><Th right>People</Th><Th>Per day</Th><Th>Last scan</Th><Th right>All time</Th><Th right>Booked after scan</Th><Th right>Bookings</Th></tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {list.map((r) => {
                                const k = kindOf(r.kind);
                                return (
                                    <tr key={r.code} className={`hover:bg-slate-50/60 ${!r.active ? "opacity-60" : ""}`}>
                                        <Td className="max-w-[17rem]">
                                            <p className="truncate font-semibold text-slate-900">{r.name}</p>
                                            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                                                <span className={`rounded-full px-1.5 py-px font-semibold ring-1 ${k.tone}`}>{k.label}</span>
                                                <span className="font-mono">{r.code}</span>
                                                {r.city && <span className="capitalize">· {r.city}</span>}
                                                {!r.active && <span>· switched off</span>}
                                                {r.unknown && <span>· not on any list</span>}
                                            </p>
                                            {(r.owner || r.phone) && <p className="mt-0.5 truncate text-[11px] text-slate-500">{[r.owner, r.phone].filter(Boolean).join(" · ")}</p>}
                                        </Td>
                                        <Td right>
                                            <b className="text-slate-900">{num(r.scans)}</b>
                                            <div><Delta cur={r.scans} prev={r.prevScans} /></div>
                                        </Td>
                                        <Td right>{num(r.people)}</Td>
                                        <Td><Sparkline values={r.spark} /></Td>
                                        <Td>
                                            {r.lastScan
                                                ? <><p className="whitespace-nowrap font-medium text-slate-800">{ago(r.lastScan, now)}</p><p className="whitespace-nowrap text-[11px] text-slate-500">{dateTime(r.lastScan)}</p></>
                                                : <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200"><Ban className="h-3 w-3" />Never scanned</span>}
                                        </Td>
                                        <Td right>{num(r.totalScans)}</Td>
                                        <Td right>{r.bookedAfterScan ? <><b className="text-slate-900">{num(r.bookedAfterScan)}</b><p className="text-[11px] text-slate-500">{inr(r.valueAfterScan)}</p></> : <span className="text-slate-400">0</span>}</Td>
                                        <Td right>{r.bookings === undefined ? <span className="text-slate-300">—</span> : num(r.bookings)}</Td>
                                    </tr>
                                );
                            })}
                            {!list.length && <tr><td colSpan={8} className="px-3 py-10 text-center text-sm text-slate-400">No QR codes match</td></tr>}
                        </tbody>
                    </table>
                </div>
            </Card>

            <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
                <Card title="What time people scan" sub="All QR scans in this period, by hour (India time)">
                    <Columns
                        rows={data.qr.byHour.map((n, h) => ({ h, n }))}
                        series={[{ key: "n", label: "Scans", color: "#257de0" }]}
                        labelKey="h"
                        labelFmt={(h) => `${h}`}
                        titleFmt={(h) => `${pad2(h)}:00 – ${pad2(h + 1)}:00`}
                    />
                </Card>
                <Note>
                    <p className="mb-1 font-semibold text-slate-800">How a scan is counted</p>
                    A scan is a visit that <b>starts</b> on a QR address (an agent shop like <span className="font-mono">/rishikesh/AGT-…</span>, a company <span className="font-mono">/q/…</span> or a hub <span className="font-mono">/h/…</span>) without coming from another website or a WhatsApp link.
                    QR codes printed from now on carry a hidden <span className="font-mono">via=qr</span> mark, so they are counted exactly. On stickers printed before, someone who types or pastes the same link also counts as a scan.
                    <br />
                    <b>Booked after scan</b> = a booking finished in the same visit. <b>Bookings</b> = all bookings saved under that agent / office QR in this period (from booking records).
                    Scans before the new website went live were not recorded.
                </Note>
            </div>
        </div>
    );
}

/* ------------------------------------------------------------ WhatsApp */

export function WhatsappTab({ data, now, labels, initialFilter = "all" }) {
    const wa = data.whatsapp;
    const [filter, setFilter] = useState(initialFilter);
    const [q, setQ] = useState("");
    const msgs = wa.messages;
    const sum = (k) => msgs.reduce((a, m) => a + (m[k] || 0), 0);
    const linked = sum("linked");
    const opened = sum("opened");
    const bookedAfter = wa.opens.filter((o) => o.booked).length;

    const needle = q.trim().toLowerCase();
    const isExplore = (t) => /^explore|explorer_invite/.test(t || "");
    const people = wa.opens.filter((o) => {
        if (filter === "explore" && !isExplore(o.template)) return false;
        if (filter !== "all" && filter !== "explore" && o.template !== filter) return false;
        if (!needle) return true;
        return [o.name, o.to, o.bookingId].some((v) => String(v || "").toLowerCase().includes(needle));
    });
    const templates = [...new Set(wa.opens.map((o) => o.template))];

    return (
        <div className="space-y-4">
            {!wa.linkTrackingSince && (
                <Note tone="amber">
                    Link opens are counted from the day the new API goes live. From then on every customer WhatsApp message carries its own link mark,
                    so you will see exactly who opened which message. Sent / delivered / read numbers below already work.
                </Note>
            )}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                <Stat icon={MessageCircle} label="Messages to customers" value={num(sum("total"))} sub={`${num(sum("failed"))} failed`} />
                <Stat icon={CheckCircle2} label="Read on WhatsApp" value={num(sum("read"))} sub={`${pct(sum("read"), sum("sent"))} of the sent ones (blue ticks)`} />
                <Stat icon={MailOpen} label="Link opened" value={num(opened)} sub={`${pct(opened, linked)} of ${num(linked)} messages with a link`} />
                <Stat icon={Eye} label="Total link opens" value={num(sum("opens"))} sub="Counting every time a link was opened" spark={data.daily.map((d) => d.waOpens)} />
                <Stat icon={ShoppingBag} label="Booked after opening" value={num(bookedAfter)} sub="Finished a booking in that visit" />
            </div>

            <Card title="Each message type" sub="Customer messages sent in this period. Open rate = opened ÷ messages that had a link.">
                <div className="-mx-4 overflow-x-auto sm:-mx-5">
                    <table className="w-full min-w-[760px] text-sm">
                        <thead className="border-y border-slate-100 bg-slate-50/70">
                            <tr><Th>Message</Th><Th right>Sent</Th><Th right>Delivered</Th><Th right>Read</Th><Th right>Failed</Th><Th right>With link</Th><Th right>Opened</Th><Th>Open rate</Th></tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {msgs.map((m) => {
                                const rate = m.linked ? m.opened / m.linked : 0;
                                return (
                                    <tr key={m.template} className="hover:bg-slate-50/60">
                                        <Td>
                                            <button type="button" onClick={() => setFilter(m.template)} className="text-left font-semibold text-slate-900 hover:underline">{m.label}</button>
                                            {m.handed > 0 && <p className="text-[11px] text-slate-500">{num(m.handed)} sent by hand from WhatsApp</p>}
                                        </Td>
                                        <Td right>{num(m.total)}</Td>
                                        <Td right>{num(m.delivered)}</Td>
                                        <Td right>{num(m.read)}</Td>
                                        <Td right>{m.failed ? <span className="font-semibold text-rose-700">{num(m.failed)}</span> : "0"}</Td>
                                        <Td right>{num(m.linked)}</Td>
                                        <Td right><b className="text-slate-900">{num(m.opened)}</b></Td>
                                        <Td>
                                            <div className="flex items-center gap-2">
                                                <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#257de0]" style={{ width: `${Math.round(rate * 100)}%` }} /></div>
                                                <span className="tabular-nums text-xs font-semibold text-slate-700">{m.linked ? pct(m.opened, m.linked) : "—"}</span>
                                            </div>
                                        </Td>
                                    </tr>
                                );
                            })}
                            {!msgs.length && <tr><td colSpan={8} className="px-3 py-10 text-center text-sm text-slate-400">No customer messages in this period</td></tr>}
                        </tbody>
                    </table>
                </div>
            </Card>

            <Card title="Who opened the link" sub="Newest first. Pages = what they looked at after opening.">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                    <select value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
                        <option value="all">All messages</option>
                        <option value="explore">All Explore messages</option>
                        {[...new Set([...templates, ...(filter !== "all" && filter !== "explore" ? [filter] : [])])].map((t) => (
                            <option key={t} value={t}>{msgs.find((m) => m.template === t)?.label || wa.opens.find((o) => o.template === t)?.label || t}</option>
                        ))}
                    </select>
                    <label className="relative min-w-[12rem] flex-1 sm:max-w-xs">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, phone or booking ID" className="w-full rounded-full border border-slate-200 py-1.5 pl-8 pr-3 text-xs outline-none focus:border-slate-400" />
                    </label>
                    <span className="flex items-center gap-1 text-xs text-slate-500"><Users className="h-3.5 w-3.5" />{num(people.length)} people</span>
                </div>
                <div className="-mx-4 overflow-x-auto sm:-mx-5">
                    <table className="w-full min-w-[820px] text-sm">
                        <thead className="border-y border-slate-100 bg-slate-50/70">
                            <tr><Th>Customer</Th><Th>Message</Th><Th>Sent</Th><Th>Opened</Th><Th right>Opens</Th><Th>Looked at</Th><Th>Booked?</Th></tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {people.map((o) => (
                                <tr key={o.id} className="hover:bg-slate-50/60">
                                    <Td>
                                        <p className="font-semibold text-slate-900">{o.name || "Guest"}</p>
                                        <p className="text-[11px] text-slate-500">{phone(o.to)}{o.bookingId ? ` · ${o.bookingId}` : ""}</p>
                                    </Td>
                                    <Td className="max-w-[13rem]"><span className="line-clamp-2 text-slate-700">{o.label}</span></Td>
                                    <Td><span className="whitespace-nowrap text-slate-600">{dateTime(o.sentAt)}</span></Td>
                                    <Td>
                                        <p className="whitespace-nowrap font-medium text-slate-800">{ago(o.openedAt, now)}</p>
                                        {o.opens > 1 && <p className="whitespace-nowrap text-[11px] text-slate-500">last {ago(o.lastOpenedAt, now)}</p>}
                                    </Td>
                                    <Td right><b className="text-slate-900">{num(o.opens)}</b></Td>
                                    <Td className="max-w-[15rem]"><span className="line-clamp-2 text-xs text-slate-600">{o.pages.map((p) => labels[p] || p).join(", ") || "—"}</span></Td>
                                    <Td>{o.booked ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200"><CheckCircle2 className="h-3 w-3" />Booked</span> : <span className="text-xs text-slate-400">No</span>}</Td>
                                </tr>
                            ))}
                            {!people.length && <tr><td colSpan={7} className="px-3 py-10 text-center text-sm text-slate-400">{wa.opens.length ? "Nobody matches" : "No link opens in this period yet"}</td></tr>}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
}
