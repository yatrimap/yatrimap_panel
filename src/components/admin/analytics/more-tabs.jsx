"use client";

import { Compass, Eye, Footprints, Layers, MapPinned, MessageCircle, MousePointerClick, Navigation, Send, ShoppingBag, Users } from "lucide-react";
import { BarList, C, Delta, Heatmap, SegBar, inr, num, pct } from "./charts";
import { Card, Note, Stat, Td, Th } from "./parts";

const GROUP_ORDER = ["Browse", "Booking", "Combos", "Explore", "After booking", "QR pages", "Other"];

/* ------------------------------------------------------------ Features */

export function FeaturesTab({ data }) {
    const customer = data.features.filter((f) => !f.staff);
    const staff = data.features.filter((f) => f.staff);
    const used = [...customer].filter((f) => f.views > 0).sort((a, b) => b.views - a.views);
    const unused = customer.filter((f) => !f.views);
    const label = Object.fromEntries(data.features.map((f) => [f.page, f.label]));

    return (
        <div className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
                <Card title="Pages and features, most used first" sub="Page opens in this period · people · change against the period before">
                    <BarList
                        rows={used.map((f) => ({
                            key: f.page,
                            label: f.label,
                            value: f.views,
                            sub: <span className="inline-flex items-center gap-1.5">{f.group} · {num(f.visitors)} people · <Delta cur={f.views} prev={f.prev} /></span>,
                        }))}
                        empty="No page opens recorded in this period yet"
                    />
                </Card>
                <div className="space-y-4">
                    <Card title="Not used at all" sub="Customer pages nobody opened in this period">
                        {unused.length ? (
                            <ul className="flex flex-wrap gap-1.5">
                                {unused.map((f) => (
                                    <li key={f.page} className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
                                        {f.label}<span className="ml-1 font-normal text-rose-500">· {f.group}</span>
                                    </li>
                                ))}
                            </ul>
                        ) : <p className="text-sm text-slate-500">Every page was opened at least once.</p>}
                    </Card>
                    <Card title="What people did" sub="Taps and finished steps (not page opens)">
                        <BarList
                            color={C.orange}
                            rows={data.actions.map((a) => ({ key: a.n, label: a.label, value: a.count, sub: <span className="inline-flex items-center gap-1.5">{num(a.visitors)} people · <Delta cur={a.count} prev={a.prev} /></span> }))}
                        />
                    </Card>
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {GROUP_ORDER.map((g) => {
                    const rows = customer.filter((f) => f.group === g);
                    const total = rows.reduce((a, f) => a + f.views, 0);
                    return (
                        <Card key={g} title={g} sub={`${num(total)} page opens`}>
                            <BarList rows={rows.map((f) => ({ key: f.page, label: f.label, value: f.views, sub: `${num(f.visitors)} people` }))} />
                        </Card>
                    );
                })}
                <Card title="Staff apps" sub="Agents, hubs and companies (kept out of visitor numbers)">
                    <BarList color={C.aqua} rows={staff.map((f) => ({ key: f.page, label: f.label, value: f.views, sub: `${num(f.visitors)} devices` }))} />
                </Card>
            </div>

            <Card title="Most opened addresses" sub="The exact page links, top 25">
                <div className="-mx-4 overflow-x-auto sm:-mx-5">
                    <table className="w-full min-w-[620px] text-sm">
                        <thead className="border-y border-slate-100 bg-slate-50/70"><tr><Th>Address</Th><Th>Page</Th><Th right>Opens</Th><Th right>People</Th></tr></thead>
                        <tbody className="divide-y divide-slate-100">
                            {data.topPaths.map((p) => (
                                <tr key={p.path} className="hover:bg-slate-50/60">
                                    <Td className="max-w-[22rem]"><span className="block truncate font-mono text-xs text-slate-800">{p.path}</span></Td>
                                    <Td><span className="text-xs text-slate-600">{label[p.page] || p.page}</span></Td>
                                    <Td right><b className="text-slate-900">{num(p.views)}</b></Td>
                                    <Td right>{num(p.visitors)}</Td>
                                </tr>
                            ))}
                            {!data.topPaths.length && <tr><td colSpan={4} className="px-3 py-10 text-center text-sm text-slate-400">Nothing yet</td></tr>}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
}

/* -------------------------------------------------------------- Combos */

export function CombosTab({ data }) {
    const rows = data.combos.rows;
    const views = rows.reduce((a, r) => a + r.views, 0);
    const taps = rows.reduce((a, r) => a + r.taps, 0);
    const requests = rows.reduce((a, r) => a + r.requests, 0);
    const paid = rows.reduce((a, r) => a + r.paid, 0);
    const b = data.business.combos || {};

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                <Stat icon={Layers} label="Combo list opened" value={num(data.combos.listViews)} sub="The page with all combos" />
                <Stat icon={Eye} label="Combo pages opened" value={num(views)} sub={`${num(rows.reduce((a, r) => a + r.viewers, 0))} people (added up per combo)`} />
                <Stat icon={MousePointerClick} label="Tapped “Book this combo”" value={num(taps)} sub={`${pct(taps, views)} of combo page opens`} />
                <Stat icon={Send} label="Combo requests" value={num(requests)} sub={`${Object.entries(b).map(([s, n]) => `${n} ${s}`).join(" · ") || "none"}`} />
                <Stat icon={ShoppingBag} label="Paid / booked" value={num(paid)} sub={`${pct(paid, requests)} of requests`} />
            </div>

            <div className="grid gap-4 lg:grid-cols-[1fr_1.5fr]">
                <Card title="Most looked at combos" sub="Combo page opens in this period">
                    <BarList rows={[...rows].filter((r) => r.views).map((r) => ({ key: r.slug, label: r.title, value: r.views, sub: `${num(r.viewers)} people · ${num(r.taps)} book taps` }))} empty="No combo page was opened in this period" />
                </Card>
                <Card title="Every combo" sub="From looking to paying">
                    <div className="-mx-4 overflow-x-auto sm:-mx-5">
                        <table className="w-full min-w-[680px] text-sm">
                            <thead className="border-y border-slate-100 bg-slate-50/70"><tr><Th>Combo</Th><Th right>Price</Th><Th right>Opens</Th><Th right>People</Th><Th right>Book taps</Th><Th right>Requests</Th><Th right>Paid</Th></tr></thead>
                            <tbody className="divide-y divide-slate-100">
                                {rows.map((r) => (
                                    <tr key={r.slug} className={`hover:bg-slate-50/60 ${r.status !== "live" ? "opacity-60" : ""}`}>
                                        <Td className="max-w-[16rem]">
                                            <p className="truncate font-semibold text-slate-900">{r.title}</p>
                                            <p className="text-[11px] text-slate-500"><span className="font-mono">{r.code}</span>{r.city ? <span className="capitalize"> · {r.city}</span> : ""}{r.status !== "live" ? " · archived" : ""}</p>
                                        </Td>
                                        <Td right>{r.price ? inr(r.price) : "—"}</Td>
                                        <Td right><b className="text-slate-900">{num(r.views)}</b></Td>
                                        <Td right>{num(r.viewers)}</Td>
                                        <Td right>{num(r.taps)}</Td>
                                        <Td right>{num(r.requests)}</Td>
                                        <Td right>{r.paid ? <b className="text-emerald-700">{num(r.paid)}</b> : "0"}</Td>
                                    </tr>
                                ))}
                                {!rows.length && <tr><td colSpan={7} className="px-3 py-10 text-center text-sm text-slate-400">No live combos</td></tr>}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>
        </div>
    );
}

/* ------------------------------------------------------------- Explore */

export function ExploreTab({ data, onWhatsapp }) {
    const e = data.explore;
    const nudges = e.nudges || [];
    const sum = (k) => nudges.reduce((a, m) => a + (m[k] || 0), 0);
    return (
        <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                <Stat icon={Compass} label="Explore page opens" value={num(e.total.views)} sub={`${num(e.total.visitors)} people`} />
                <Stat icon={MessageCircle} label="Came from a WhatsApp link" value={num(e.fromWhatsapp.visitors)} sub={`${num(e.fromWhatsapp.views)} Explore pages opened from WhatsApp`} />
                <Stat icon={Navigation} label="Started navigation" value={num(e.navStarts)} sub="Tapped Start on a place" />
                <Stat icon={Footprints} label="Reached the place" value={num(e.arrivals)} sub="Arrivals recorded by the app" />
                <Stat icon={Send} label="Explore WhatsApp messages" value={num(sum("total"))} sub={`${num(sum("opened"))} opened · ${pct(sum("opened"), sum("linked"))} open rate`} />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
                <Card title="Explore parts" sub="Page opens · people">
                    <BarList rows={[...e.pages].sort((a, b) => b.views - a.views).map((p) => ({ key: p.page, label: p.label, value: p.views, sub: <span className="inline-flex items-center gap-1.5">{num(p.visitors)} people · <Delta cur={p.views} prev={p.prev} /></span> }))} />
                </Card>
                <Card
                    title="Explore WhatsApp messages"
                    sub="Evening before, same day and after the trip"
                    right={<button type="button" onClick={onWhatsapp} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">See who opened</button>}
                >
                    {nudges.length ? (
                        <table className="w-full text-sm">
                            <thead><tr className="border-b border-slate-100"><Th>Message</Th><Th right>Sent</Th><Th right>Read</Th><Th right>Opened</Th><Th right>Rate</Th></tr></thead>
                            <tbody className="divide-y divide-slate-100">
                                {nudges.map((m) => (
                                    <tr key={m.template}>
                                        <Td><span className="text-slate-800">{m.label}</span></Td>
                                        <Td right>{num(m.total)}</Td>
                                        <Td right>{num(m.read)}</Td>
                                        <Td right><b className="text-slate-900">{num(m.opened)}</b></Td>
                                        <Td right>{m.linked ? pct(m.opened, m.linked) : "—"}</Td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : <p className="py-6 text-center text-sm text-slate-400">No Explore messages sent in this period</p>}
                </Card>
            </div>

            <Card title="Places people looked at" sub="Place pages, navigation opens and people">
                <div className="-mx-4 overflow-x-auto sm:-mx-5">
                    <table className="w-full min-w-[560px] text-sm">
                        <thead className="border-y border-slate-100 bg-slate-50/70"><tr><Th>Place</Th><Th right>Opens</Th><Th right>Navigation opened</Th><Th right>People</Th></tr></thead>
                        <tbody className="divide-y divide-slate-100">
                            {e.places.map((p) => (
                                <tr key={p.slug} className="hover:bg-slate-50/60">
                                    <Td><span className="inline-flex items-center gap-1.5 font-semibold text-slate-900"><MapPinned className="h-3.5 w-3.5 text-slate-400" />{p.name}</span></Td>
                                    <Td right><b className="text-slate-900">{num(p.views)}</b></Td>
                                    <Td right>{num(p.navOpens)}</Td>
                                    <Td right>{num(p.visitors)}</Td>
                                </tr>
                            ))}
                            {!e.places.length && <tr><td colSpan={4} className="px-3 py-10 text-center text-sm text-slate-400">No place pages opened in this period yet</td></tr>}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
}

/* ------------------------------------------------------------ Visitors */

const DEV = { mobile: "Phone", desktop: "Computer", tablet: "Tablet" };
const KIND = { activity: "Activity", hotel: "Hotel", rental: "Rental", cart: "Cart", combo: "Combo" };

export function VisitorsTab({ data }) {
    const t = data.totals;
    const dev = data.devices.dev;
    const items = data.items;
    return (
        <div className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-2">
                <Card title="New and returning people" sub="Returning = was on the site before this period">
                    <SegBar parts={[{ label: "New", value: t.newVisitors, color: C.blue }, { label: "Returning", value: t.returning, color: C.orange }]} />
                </Card>
                <Card title="Device" sub="People by the kind of device">
                    <SegBar parts={dev.slice(0, 3).map((d, i) => ({ label: DEV[d.key] || d.key, value: d.n, color: [C.blue, C.orange, C.aqua][i] }))} />
                </Card>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
                <Card title="Phone system" sub="People">
                    <BarList rows={data.devices.os.slice(0, 8).map((o) => ({ key: o.key, label: o.key, value: o.n }))} />
                </Card>
                <Card title="Browser" sub="People (in-app = opened inside Instagram, WhatsApp…)">
                    <BarList rows={data.devices.br.slice(0, 8).map((o) => ({ key: o.key, label: o.key, value: o.n }))} />
                </Card>
            </div>
            <Card title="When people visit" sub="Visits by weekday and hour (India time)">
                <Heatmap grid={data.heat} unit="visits" />
            </Card>
            <Card title="Most opened activities, stays and rentals" sub="Opened vs booked on the website in this period">
                <div className="-mx-4 overflow-x-auto sm:-mx-5">
                    <table className="w-full min-w-[620px] text-sm">
                        <thead className="border-y border-slate-100 bg-slate-50/70"><tr><Th>Name</Th><Th right>Opens</Th><Th right>People</Th><Th right>Booked</Th><Th right>Booked ÷ people</Th></tr></thead>
                        <tbody className="divide-y divide-slate-100">
                            {items.map((x) => (
                                <tr key={`${x.kind}-${x.id}`} className="hover:bg-slate-50/60">
                                    <Td className="max-w-[20rem]">
                                        <p className="truncate font-semibold text-slate-900">{x.name}</p>
                                        <p className="text-[11px] text-slate-500">{KIND[x.kind] || x.kind || "Item"}</p>
                                    </Td>
                                    <Td right><b className="text-slate-900">{num(x.views)}</b></Td>
                                    <Td right>{num(x.viewers)}</Td>
                                    <Td right>{x.booked ? <b className="text-emerald-700">{num(x.booked)}</b> : "0"}</Td>
                                    <Td right>{pct(x.booked, x.viewers)}</Td>
                                </tr>
                            ))}
                            {!items.length && <tr><td colSpan={5} className="px-3 py-10 text-center text-sm text-slate-400">Nothing opened yet</td></tr>}
                        </tbody>
                    </table>
                </div>
            </Card>
            <Note><Users className="mr-1 inline h-3.5 w-3.5" />A person = one phone or computer (counted without names or IP addresses). Someone who clears their browser or changes phone counts again.</Note>
        </div>
    );
}
