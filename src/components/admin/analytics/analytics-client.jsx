"use client";

import { useState } from "react";
import { BarChart3, Compass, Eye, IndianRupee, Layers, LayoutGrid, MailOpen, MessageCircle, QrCode, RefreshCw, ShoppingBag, Smartphone, Users } from "lucide-react";
import { useApiGet } from "@/lib/bookings";
import { BarList, C, Columns, Funnel, Legend, TrendChart, inr, num, pct } from "./charts";
import { Card, Chips, Note, Stat } from "./parts";
import { QrTab, WhatsappTab } from "./qr-whatsapp";
import { CombosTab, ExploreTab, FeaturesTab, VisitorsTab } from "./more-tabs";

const TABS = [
    { key: "overview", label: "Overview", icon: LayoutGrid },
    { key: "qr", label: "QR scans", icon: QrCode },
    { key: "whatsapp", label: "WhatsApp links", icon: MessageCircle },
    { key: "features", label: "Pages & features", icon: BarChart3 },
    { key: "combos", label: "Combos", icon: Layers },
    { key: "explore", label: "Explore", icon: Compass },
    { key: "visitors", label: "Visitors", icon: Smartphone },
];
const RANGES = [
    { value: 1, label: "Today" },
    { value: 7, label: "7 days" },
    { value: 30, label: "30 days" },
    { value: 90, label: "90 days" },
];
const CHANNELS = [
    { key: "online", label: "Online (website / app)" },
    { key: "agent", label: "Agent shops" },
    { key: "office-qr", label: "Company office QR" },
    { key: "desk", label: "Cash desk (walk-in)" },
];

/** /admin/analytics?tab=qr&days=30 */
export function AnalyticsClient({ initialTab = "", initialDays = "" }) {
    const [tab, setTab] = useState(TABS.some((t) => t.key === initialTab) ? initialTab : "overview");
    const [days, setDays] = useState(RANGES.some((r) => String(r.value) === initialDays) ? Number(initialDays) : 7);
    const [waFilter, setWaFilter] = useState("all");
    const [fresh, setFresh] = useState(0); // Refresh skips the server's 1-minute cache
    const { data, error, loading } = useApiGet(`/admin/insights/analytics?days=${days}${fresh ? `&fresh=${fresh}` : ""}`);

    const go = (nextTab, nextDays = days) => {
        setTab(nextTab);
        window.history.replaceState(null, "", `/admin/analytics?tab=${nextTab}&days=${nextDays}`);
    };
    const pickDays = (d) => {
        setDays(d);
        setFresh(0);
        window.history.replaceState(null, "", `/admin/analytics?tab=${tab}&days=${d}`);
    };
    const now = data ? new Date(data.range.to).getTime() : 0;
    const labels = data ? Object.fromEntries(data.features.map((f) => [f.page, f.label])) : {};

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Chips value={days} onChange={pickDays} options={RANGES} />
                <div className="flex items-center gap-2">
                    {data && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
                            <span className="relative flex h-2 w-2">
                                {data.liveNow > 0 && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />}
                                <span className={`relative inline-flex h-2 w-2 rounded-full ${data.liveNow > 0 ? "bg-emerald-500" : "bg-slate-300"}`} />
                            </span>
                            {num(data.liveNow)} on the site now
                        </span>
                    )}
                    <button type="button" onClick={() => setFresh((n) => n + 1)} disabled={loading} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
                        <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />Refresh
                    </button>
                </div>
            </div>

            <nav className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
                {TABS.map((t) => {
                    const I = t.icon;
                    const on = tab === t.key;
                    return (
                        <button key={t.key} type="button" onClick={() => go(t.key)} className={`flex shrink-0 items-center gap-2 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition ${on ? "bg-slate-900 text-white shadow-md" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
                            <I className={`h-4 w-4 ${on ? "text-teal-300" : "text-slate-400"}`} />{t.label}
                        </button>
                    );
                })}
            </nav>

            {error && <Note tone="amber">Could not load the numbers: {error}</Note>}
            {!data && !error && <Skeleton />}

            {data && (
                <div className={`space-y-4 transition-opacity ${loading ? "opacity-60" : ""}`}>
                    {!data.trackingSince && (
                        <Note tone="teal">
                            Website tracking starts as soon as the new website and API are live, so visitor, QR and link numbers are empty until then.
                            Booking numbers (bookings per day, by channel, unpaid checkouts) come from booking records and already show the past.
                        </Note>
                    )}
                    {tab === "overview" && <Overview data={data} />}
                    {tab === "qr" && <QrTab data={data} now={now} />}
                    {tab === "whatsapp" && <WhatsappTab key={waFilter} data={data} now={now} labels={labels} initialFilter={waFilter} />}
                    {tab === "features" && <FeaturesTab data={data} />}
                    {tab === "combos" && <CombosTab data={data} />}
                    {tab === "explore" && <ExploreTab data={data} onWhatsapp={() => { setWaFilter("explore"); go("whatsapp"); }} />}
                    {tab === "visitors" && <VisitorsTab data={data} />}
                </div>
            )}
        </div>
    );
}

function Skeleton() {
    return (
        <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">{Array.from({ length: 6 }, (_, i) => <div key={i} className="h-[104px] animate-pulse rounded-3xl bg-slate-200/60" />)}</div>
            <div className="h-72 animate-pulse rounded-3xl bg-slate-200/60" />
        </div>
    );
}

function Overview({ data }) {
    const t = data.totals;
    const p = data.prevTotals;
    const b = data.business;
    const ch = b.channels || {};
    const activity = CHANNELS.reduce((a, c) => a + (ch[c.key]?.n || 0), 0);
    const bookings = activity + b.rentals.n + b.hotels.n;
    const value = CHANNELS.reduce((a, c) => a + (ch[c.key]?.value || 0), 0) + b.rentals.value + b.hotels.value;
    const sum = (k) => b.daily.reduce((a, d) => a + (d[k] || 0), 0);
    const series = [
        { key: "activity", label: "Activities", color: C.blue },
        { key: "rental", label: "Rentals", color: C.orange },
        { key: "hotel", label: "Hotels", color: C.aqua },
    ];

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                <Stat icon={Users} label="People" value={num(t.visitors)} cur={t.visitors} prev={p.visitors} spark={data.daily.map((d) => d.visitors)} sub={`${num(t.newVisitors)} new · ${num(t.returning)} returning`} />
                <Stat icon={Eye} label="Visits" value={num(t.visits)} cur={t.visits} prev={p.visits} spark={data.daily.map((d) => d.visits)} sub={`${num(t.views)} pages opened`} />
                <Stat icon={QrCode} label="QR scans" value={num(t.scans)} cur={t.scans} prev={p.scans} spark={data.daily.map((d) => d.scans)} sub="Agent, office and hub QR" />
                <Stat icon={MailOpen} label="Link opens" value={num(t.waOpens)} cur={t.waOpens} prev={p.waOpens} spark={data.daily.map((d) => d.waOpens)} sub="From our WhatsApp messages" />
                <Stat icon={ShoppingBag} label="Bookings" value={num(bookings)} spark={data.daily.map((d) => d.bookings)} sub={`${num(activity)} activities · ${num(b.rentals.n)} rentals · ${num(b.hotels.n)} hotels`} />
                <Stat icon={IndianRupee} label="Booking value" value={inr(value)} sub={`Website visits that booked: ${pct(t.bookedVisits, t.visits)}`} />
            </div>

            <div className="grid gap-4 xl:grid-cols-2">
                <Card title="People on the website per day" sub="Point at the chart to see visits and page opens too">
                    <TrendChart rows={data.daily} series={[{ key: "visitors", label: "People", color: C.blue }]} extra={[{ key: "visits", label: "Visits" }, { key: "views", label: "Pages opened" }, { key: "scans", label: "QR scans" }, { key: "waOpens", label: "WhatsApp opens" }]} />
                </Card>
                <Card title="Bookings per day" sub="From booking records (paid or confirmed)" right={<Legend items={series.map((s) => ({ label: s.label, color: s.color, total: num(sum(s.key)) }))} />}>
                    <Columns rows={b.daily} series={series} />
                </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
                <Card title="Where visits come from" sub="Visits · people · visits that booked">
                    <BarList rows={data.sources.map((s) => ({ key: s.key, label: s.label, value: s.visits, sub: `${num(s.visitors)} people · ${num(s.booked)} booked (${pct(s.booked, s.visits)})` }))} empty="No visits recorded yet" />
                </Card>
                <Card title="Booking journey" sub="Visits that reached each step">
                    <Funnel steps={data.funnel} />
                </Card>
                <Card title="Activity bookings by channel" sub="From booking records">
                    <BarList rows={CHANNELS.map((c) => ({ key: c.key, label: c.label, value: ch[c.key]?.n || 0, sub: inr(ch[c.key]?.value || 0) }))} />
                    <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4 text-sm">
                        <div className="rounded-2xl bg-amber-50 p-3 ring-1 ring-amber-200">
                            <p className="text-[11px] font-semibold text-amber-900">Started but not paid</p>
                            <p className="mt-0.5 text-lg font-extrabold tabular-nums text-slate-900">{num(b.abandoned.n)}</p>
                            <p className="text-[11px] text-amber-900/80">{inr(b.abandoned.value)} left behind</p>
                        </div>
                        <div className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200">
                            <p className="text-[11px] font-semibold text-slate-600">WhatsApp messages</p>
                            <p className="mt-0.5 text-lg font-extrabold tabular-nums text-slate-900">{num(b.whatsapp.total)}</p>
                            <p className="text-[11px] text-slate-500">{num(b.whatsapp.failed)} failed ({pct(b.whatsapp.failed, b.whatsapp.total)})</p>
                        </div>
                    </div>
                </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
                <Card title="Top QR codes" sub="Scans in this period">
                    <BarList rows={data.qr.rows.filter((r) => r.scans).slice(0, 6).map((r) => ({ key: r.code, label: r.name, value: r.scans, sub: `${r.code} · ${num(r.people)} people` }))} empty="No QR scans in this period yet" />
                </Card>
                <Card title="Most used pages" sub="Page opens in this period">
                    <BarList color={C.blue} rows={[...data.features].filter((f) => !f.staff && f.views).sort((a, b2) => b2.views - a.views).slice(0, 6).map((f) => ({ key: f.page, label: f.label, value: f.views, sub: `${num(f.visitors)} people` }))} empty="No page opens recorded yet" />
                </Card>
            </div>
        </div>
    );
}
