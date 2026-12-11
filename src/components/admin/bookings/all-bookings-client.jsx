"use client";

import { useState } from "react";
import { Bike, Building2, Tent } from "lucide-react";
import { ActivityTab } from "./activity-tab";
import { HotelTab } from "./hotel-tab";
import { RentalTab } from "./rental-tab";

const TABS = [
    { key: "activity", label: "Activities", icon: Tent, hint: "Rafting, bungee, camps…" },
    { key: "hotel", label: "Hotels", icon: Building2, hint: "One row per stay" },
    { key: "rental", label: "Rentals", icon: Bike, hint: "Bikes and scooties" },
];

/** /admin/all-bookings?tab=hotel&q=YM-123456 — the tab and a search can come in the link (e.g. from the Bookings tab). */
export function AllBookingsClient({ initialTab = "", initialQuery = "" }) {
    const [tab, setTab] = useState(TABS.some((x) => x.key === initialTab) ? initialTab : "activity");
    const [q, setQ] = useState(initialQuery);

    const pick = (key) => {
        setTab(key);
        setQ("");
        window.history.replaceState(null, "", `/admin/all-bookings?tab=${key}`);
    };

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 rounded-3xl border border-slate-200 bg-white p-1.5 sm:inline-grid sm:min-w-[34rem]">
                {TABS.map((t) => {
                    const I = t.icon;
                    const on = tab === t.key;
                    return (
                        <button key={t.key} type="button" onClick={() => pick(t.key)} className={`flex items-center justify-center gap-2 rounded-2xl px-3 py-2.5 text-left transition sm:justify-start ${on ? "bg-slate-900 text-white shadow-md" : "text-slate-600 hover:bg-slate-50"}`}>
                            <I className={`h-5 w-5 shrink-0 ${on ? "text-teal-300" : "text-slate-400"}`} />
                            <span className="min-w-0">
                                <span className="block text-sm font-bold">{t.label}</span>
                                <span className={`hidden truncate text-[11px] sm:block ${on ? "text-white/60" : "text-slate-400"}`}>{t.hint}</span>
                            </span>
                        </button>
                    );
                })}
            </div>
            {tab === "activity" && <ActivityTab key={`a:${q}`} initialQuery={q} />}
            {tab === "hotel" && <HotelTab key={`h:${q}`} initialQuery={q} />}
            {tab === "rental" && <RentalTab key={`r:${q}`} initialQuery={q} />}
        </div>
    );
}
