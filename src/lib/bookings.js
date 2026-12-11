import { useCallback, useEffect, useState } from "react";
import { buildBackendUrl, adminAuthHeaders } from "@/lib/api-url";

/** Booking panel → the API (any path). Never throws: { ok, status, data, message }. */
export async function api(method, path, body) {
    try {
        const res = await fetch(buildBackendUrl(path), {
            method,
            cache: "no-store",
            credentials: "include",
            headers: adminAuthHeaders(body ? { "Content-Type": "application/json" } : {}),
            body: body ? JSON.stringify(body) : undefined,
        });
        const json = await res.json().catch(() => ({}));
        return { ok: res.ok && json.success !== false, status: res.status, data: json.data, message: json.message || (res.ok ? "" : "Something went wrong") };
    } catch {
        return { ok: false, status: 0, data: null, message: "Can't reach the server. Check your internet." };
    }
}

/**
 * GET a panel path and keep the answer. While a new path loads, the old rows stay on screen
 * (loading = true) so the list does not flash. reload() asks again for the same path.
 */
export function useApiGet(path) {
    const [nonce, setNonce] = useState(0);
    const key = path ? `${path}#${nonce}` : "";
    const [res, setRes] = useState({ key: "", data: null, error: "" });
    useEffect(() => {
        if (!path) return undefined;
        let alive = true;
        api("GET", path).then((r) => {
            if (!alive) return;
            setRes((p) => ({ key, data: r.ok ? r.data : p.data, error: r.ok ? "" : r.message || "Could not load" }));
        });
        return () => { alive = false; };
    }, [path, key]);
    const setData = useCallback((next) => setRes((p) => ({ ...p, data: typeof next === "function" ? next(p.data) : next })), []);
    const reload = useCallback(() => setNonce((n) => n + 1), []);
    return { data: res.data, error: res.key === key ? res.error : "", loading: Boolean(path) && res.key !== key, setData, reload };
}

export const query = (params) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== "" && v !== null && v !== undefined && v !== false) q.set(k, v === true ? "1" : String(v));
    return q.toString();
};

export const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;

/** "2026-12-11" → "Thu, 11 Dec" (no time-zone shift: the key already is the Indian day). */
export const keyLabel = (key, withYear = false) => {
    if (!key) return "";
    const [y, m, d] = String(key).split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) });
};

export const todayKey = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
export const addDaysKey = (key, n) => new Date(Date.parse(`${key}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/** "Today" / "Tomorrow" / "Yesterday" / "Thu, 11 Dec". */
export const relativeDay = (key) => {
    const t = todayKey();
    if (key === t) return "Today";
    if (key === addDaysKey(t, 1)) return "Tomorrow";
    if (key === addDaysKey(t, -1)) return "Yesterday";
    return keyLabel(key, key.slice(0, 4) !== t.slice(0, 4));
};

export const stamp = (d) => (d ? new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "");

export const phone10 = (p) => String(p || "").replace(/\D/g, "").slice(-10);
export const telHref = (p) => (phone10(p) ? `tel:+91${phone10(p)}` : undefined);
/** wa.me link to an Indian number, with an optional ready message. */
export const waLink = (phone, text = "") => {
    const digits = String(phone || "").replace(/\D/g, "");
    const full = digits.length === 10 ? `91${digits}` : digits;
    return full ? `https://wa.me/${full}${text ? `?text=${encodeURIComponent(text)}` : ""}` : undefined;
};

export const TONES = {
    green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    blue: "bg-sky-50 text-sky-700 ring-sky-200",
    amber: "bg-amber-50 text-amber-800 ring-amber-200",
    red: "bg-rose-50 text-rose-700 ring-rose-200",
    violet: "bg-violet-50 text-violet-700 ring-violet-200",
    slate: "bg-slate-100 text-slate-600 ring-slate-200",
    teal: "bg-teal-50 text-teal-700 ring-teal-200",
    dark: "bg-slate-900 text-white ring-slate-900",
};
