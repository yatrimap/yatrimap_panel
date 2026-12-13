"use client";

import { useEffect, useMemo, useState } from "react";
import { buildBackendUrl, adminAuthHeaders } from "@/lib/api-url";

/*
 * Coupons & website offers.
 *   A coupon is a code worth a fixed ₹ amount. It works on activities, hotels, rentals and holiday
 *   packages (or only the kinds you tick), above a minimum booking, in one city or all.
 *   Switch on "Show on website" to turn it into an offer card on yatrimap.com, in the places you
 *   tick (home page, activities, hotels, rentals, holidays, checkout).
 */

const KINDS = [
  { id: "activity", label: "Activities" },
  { id: "hotel", label: "Hotels" },
  { id: "rental", label: "Rentals" },
  { id: "combo", label: "Holiday packages" },
];
const PLACES = [
  { id: "home", label: "Home page" },
  { id: "activities", label: "Activity pages" },
  { id: "hotels", label: "Hotels page" },
  { id: "rentals", label: "Rentals page" },
  { id: "holidays", label: "Holidays (combos)" },
  { id: "checkout", label: "Checkout" },
];

const EMPTY = {
  code: "", amount: 100, isOneTime: false, isActive: true, usageLimit: 0, minAmount: 0, appliesTo: [], city: "",
  startsAt: "", expiresAt: "", showOnSite: true, title: "", description: "", image: "", places: ["home"], terms: "", sort: 0,
};

const inr = (n) => `₹${Math.max(0, Math.round(Number(n) || 0)).toLocaleString("en-IN")}`;
const dateInput = (d) => (d ? new Date(new Date(d).getTime() + 5.5 * 3600000).toISOString().slice(0, 10) : "");
const fromDateInput = (v, endOfDay) => (v ? new Date(`${v}T${endOfDay ? "23:59:59" : "00:00:00"}+05:30`).toISOString() : null);

async function api(method, path, body) {
  try {
    const res = await fetch(buildBackendUrl(path), {
      method,
      credentials: "include",
      headers: adminAuthHeaders(body ? { "Content-Type": "application/json" } : {}),
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    return { ok: res.ok && json.success !== false, data: json.data, message: json.message || (res.ok ? "" : "Something went wrong") };
  } catch {
    return { ok: false, data: null, message: "Can't reach the server" };
  }
}

const statusOf = (c) => {
  const now = Date.now();
  if (c.expiresAt && new Date(c.expiresAt).getTime() <= now) return { label: "Ended", tone: "bg-slate-100 text-slate-500" };
  if (!c.isActive) return { label: "Off", tone: "bg-slate-100 text-slate-500" };
  if (c.isOneTime && c.isUsed) return { label: "Used", tone: "bg-slate-100 text-slate-500" };
  if (c.usageLimit > 0 && (c.usedCount || 0) >= c.usageLimit) return { label: "Used up", tone: "bg-slate-100 text-slate-500" };
  if (c.startsAt && new Date(c.startsAt).getTime() > now) return { label: "Starts later", tone: "bg-amber-50 text-amber-700" };
  return { label: "Live", tone: "bg-emerald-50 text-emerald-700" };
};

function Chips({ options, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = value.includes(o.id);
        return (
          <button
            type="button"
            key={o.id}
            onClick={() => onChange(on ? value.filter((x) => x !== o.id) : [...value, o.id])}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${on ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-400"}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function Field({ label, hint, children, className = "" }) {
  return (
    <label className={`block ${className}`}>
      <span className="text-xs font-bold text-slate-500">{label}</span>
      <div className="mt-1">{children}</div>
      {hint && <span className="mt-1 block text-[11px] text-slate-400">{hint}</span>}
    </label>
  );
}

const input = "w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-slate-400";

function Switch({ checked, onChange, label }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex items-center gap-2 text-sm font-semibold text-slate-700">
      <span className={`relative h-5 w-9 rounded-full transition ${checked ? "bg-emerald-500" : "bg-slate-300"}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${checked ? "left-[18px]" : "left-0.5"}`} />
      </span>
      {label}
    </button>
  );
}

function OfferPreview({ form }) {
  const title = form.title || `Flat ${inr(form.amount)} off`;
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="relative h-24 bg-gradient-to-br from-emerald-600 to-teal-500">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {form.image && /^https?:\/\//.test(form.image) && <img src={form.image} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="absolute bottom-2 left-3 right-3 text-white">
          <div className="text-sm font-bold leading-tight">{title}</div>
          {form.description && <div className="line-clamp-1 text-[11px] opacity-90">{form.description}</div>}
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <span className="rounded-md border border-dashed border-emerald-500 px-2 py-0.5 text-xs font-bold tracking-wider text-emerald-700">{form.code || "CODE"}</span>
        <span className="text-[11px] text-slate-500">{Number(form.minAmount) > 0 ? `Min. booking ${inr(form.minAmount)}` : "No minimum"}</span>
      </div>
    </div>
  );
}

function CouponForm({ initial, onSaved, onCancel }) {
  const editing = Boolean(initial?._id);
  const [form, setForm] = useState(() => (initial ? {
    ...EMPTY, ...initial,
    startsAt: dateInput(initial.startsAt), expiresAt: dateInput(initial.expiresAt),
    terms: (initial.terms || []).join("\n"), appliesTo: initial.appliesTo || [], places: initial.places || [],
  } : EMPTY));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const upload = async (file) => {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const body = new FormData();
      body.append("photo", file);
      const res = await fetch(buildBackendUrl("/admin/marketing/combos/photo"), { method: "POST", credentials: "include", headers: adminAuthHeaders(), body });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.data?.url) set("image")(json.data.url);
      else setError(json.message || "Could not upload the photo");
    } catch {
      setError("Could not upload the photo");
    } finally {
      setUploading(false);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    setError("");
    if (!editing && !/^[A-Z0-9-]{3,32}$/.test(form.code.trim().toUpperCase())) return setError("Code: 3 to 32 letters, numbers or dashes (e.g. RAFT200)");
    if (!(Number(form.amount) > 0)) return setError("Enter the discount amount in ₹");
    if (form.showOnSite && !form.places.length) return setError("Tick at least one place to show the offer on the website");
    const body = {
      amount: Number(form.amount), isOneTime: form.isOneTime, isActive: form.isActive, usageLimit: Number(form.usageLimit) || 0,
      minAmount: Number(form.minAmount) || 0, appliesTo: form.appliesTo, city: form.city, showOnSite: form.showOnSite,
      title: form.title, description: form.description, image: form.image, places: form.places,
      terms: form.terms.split("\n").map((t) => t.trim()).filter(Boolean), sort: Number(form.sort) || 0,
      startsAt: fromDateInput(form.startsAt, false), expiresAt: fromDateInput(form.expiresAt, true),
    };
    setBusy(true);
    const res = editing
      ? await api("PATCH", `/admin-coupon/${initial._id}`, body)
      : await api("POST", "/admin-coupon", { ...body, code: form.code.trim().toUpperCase() });
    setBusy(false);
    if (!res.ok) return setError(res.message);
    onSaved(res.data);
  };

  return (
    <form onSubmit={save} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-bold text-slate-900">{editing ? `Edit ${initial.code}` : "New coupon / offer"}</h3>
        {onCancel && <button type="button" onClick={onCancel} className="text-sm font-semibold text-slate-500 hover:text-slate-900">Close</button>}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Code" hint={editing ? "The code can't change" : "Customers type this"}>
          <input value={form.code} disabled={editing} onChange={(e) => set("code")(e.target.value.toUpperCase())} placeholder="RAFT200" className={`${input} uppercase tracking-wider disabled:opacity-60`} />
        </Field>
        <Field label="Discount (₹)" hint="Fixed rupees off. On activities and holidays it comes off the online advance">
          <input type="number" min="1" value={form.amount} onChange={(e) => set("amount")(e.target.value)} className={input} />
        </Field>
        <Field label="Minimum booking (₹)" hint="0 = no minimum">
          <input type="number" min="0" value={form.minAmount} onChange={(e) => set("minAmount")(e.target.value)} className={input} />
        </Field>
      </div>

      <Field label="Works on" hint="None ticked = works on everything">
        <Chips options={KINDS} value={form.appliesTo} onChange={set("appliesTo")} />
      </Field>

      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="City" hint="Empty = every city">
          <input value={form.city} onChange={(e) => set("city")(e.target.value)} placeholder="rishikesh" className={input} />
        </Field>
        <Field label="Starts" hint="Empty = now">
          <input type="date" value={form.startsAt} onChange={(e) => set("startsAt")(e.target.value)} className={input} />
        </Field>
        <Field label="Ends" hint="Last day it works">
          <input type="date" value={form.expiresAt} onChange={(e) => set("expiresAt")(e.target.value)} className={input} />
        </Field>
        <Field label="Total uses" hint="0 = no limit">
          <input type="number" min="0" value={form.usageLimit} onChange={(e) => set("usageLimit")(e.target.value)} className={input} />
        </Field>
      </div>

      <div className="flex flex-wrap gap-5">
        <Switch checked={form.isActive} onChange={set("isActive")} label="Coupon on" />
        <Switch checked={form.isOneTime} onChange={set("isOneTime")} label="One booking only" />
        <Switch checked={form.showOnSite} onChange={set("showOnSite")} label="Show on website" />
      </div>

      {form.showOnSite && (
        <div className="grid gap-4 rounded-2xl bg-slate-50 p-4 lg:grid-cols-[1fr_260px]">
          <div className="space-y-3">
            <Field label="Offer title" hint="Short, e.g. “Flat ₹200 off on river rafting”">
              <input value={form.title} maxLength={80} onChange={(e) => set("title")(e.target.value)} className={input} />
            </Field>
            <Field label="One line about it">
              <input value={form.description} maxLength={240} onChange={(e) => set("description")(e.target.value)} placeholder="Book any rafting in Rishikesh and save" className={input} />
            </Field>
            <Field label="Banner photo" hint="Optional. Wide photos look best (about 1200 × 500)">
              <div className="flex gap-2">
                <input value={form.image} onChange={(e) => set("image")(e.target.value)} placeholder="https://…" className={input} />
                <label className="shrink-0 cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 hover:border-slate-400">
                  {uploading ? "Uploading…" : "Upload"}
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
                </label>
              </div>
            </Field>
            <Field label="Show it on">
              <Chips options={PLACES} value={form.places} onChange={set("places")} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
              <Field label="Terms (one per line)">
                <textarea rows={3} value={form.terms} onChange={(e) => set("terms")(e.target.value)} placeholder={"Valid on online bookings only\nOne code per booking"} className={input} />
              </Field>
              <Field label="Order" hint="Higher shows first">
                <input type="number" value={form.sort} onChange={(e) => set("sort")(e.target.value)} className={input} />
              </Field>
            </div>
          </div>
          <div>
            <span className="text-xs font-bold text-slate-500">Preview</span>
            <div className="mt-1"><OfferPreview form={form} /></div>
          </div>
        </div>
      )}

      {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">{error}</p>}
      <div className="flex justify-end gap-2">
        <button disabled={busy} className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60">
          {busy ? "Saving…" : editing ? "Save changes" : "Create coupon"}
        </button>
      </div>
    </form>
  );
}

export function CouponsClient() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null); // coupon being edited
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState("all");

  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    api("GET", "/admin-coupon").then((res) => {
      if (!live) return;
      setLoading(false);
      if (!res.ok) return setError(res.message || "Not authorized. Please log in again.");
      setError("");
      setCoupons(res.data || []);
    });
    return () => { live = false; };
  }, [tick]);
  const load = () => { setLoading(true); setTick((t) => t + 1); };

  const quick = async (c, patch) => {
    const res = await api("PATCH", `/admin-coupon/${c._id}`, patch);
    if (res.ok) setCoupons((list) => list.map((x) => (x._id === c._id ? res.data : x)));
    else setError(res.message);
  };

  const shown = useMemo(() => coupons.filter((c) => {
    if (filter === "site") return c.showOnSite;
    if (filter === "live") return c.source !== "points" && statusOf(c).label === "Live";
    if (filter === "points") return c.source === "points";
    return c.source !== "points";
  }), [coupons, filter]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
        <b>How offers work:</b> create a coupon, switch on <b>Show on website</b> and tick where it should appear. It shows on
        yatrimap.com within a minute: home page offers, activity pages (“Offers for you”), the hotels page, holidays
        (combo) pages and checkout. Customers copy the code and use it when they book.
      </div>

      {(creating || editing) ? (
        <CouponForm
          key={editing?._id || "new"}
          initial={editing}
          onCancel={() => { setCreating(false); setEditing(null); }}
          onSaved={(saved) => {
            setCoupons((list) => (editing ? list.map((x) => (x._id === saved._id ? saved : x)) : [saved, ...list]));
            setCreating(false);
            setEditing(null);
          }}
        />
      ) : (
        <button onClick={() => setCreating(true)} className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800">
          + New coupon / offer
        </button>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {[["all", "All coupons"], ["live", "Live"], ["site", "On website"], ["points", "Explorer vouchers"]].map(([id, label]) => (
          <button key={id} onClick={() => setFilter(id)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${filter === id ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>{label}</button>
        ))}
        <button onClick={load} className="ml-auto text-xs font-semibold text-slate-500 hover:text-slate-900">Refresh</button>
      </div>

      {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">{error}</p>}

      <div className="grid gap-3 md:grid-cols-2">
        {loading ? (
          <div className="text-sm text-slate-500">Loading…</div>
        ) : shown.length === 0 ? (
          <div className="text-sm text-slate-500">No coupons here yet.</div>
        ) : shown.map((c) => {
          const st = statusOf(c);
          return (
            <div key={c._id} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-dashed border-slate-400 px-2 py-0.5 font-mono text-sm font-bold tracking-wider">{c.code}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${st.tone}`}>{st.label}</span>
                    {c.showOnSite && <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-700">On website</span>}
                  </div>
                  <div className="mt-1.5 truncate text-sm font-semibold text-slate-900">{c.title || `${inr(c.amount)} off`}</div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {inr(c.amount)} off
                    {c.minAmount > 0 && ` · min ${inr(c.minAmount)}`}
                    {(c.appliesTo || []).length > 0 && ` · ${c.appliesTo.map((k) => KINDS.find((x) => x.id === k)?.label || k).join(", ")}`}
                    {c.city && ` · ${c.city}`}
                    {c.isOneTime ? " · one booking" : ""}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    Used {c.usedCount || (c.isUsed ? 1 : 0)}{c.usageLimit > 0 ? ` of ${c.usageLimit}` : ""} times
                    {c.expiresAt && ` · ends ${new Date(c.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`}
                  </div>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {c.image && <img src={c.image} alt="" className="h-14 w-20 shrink-0 rounded-lg object-cover" />}
              </div>
              {c.source !== "points" && (
                <div className="flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3">
                  <Switch checked={c.isActive} onChange={(v) => quick(c, { isActive: v })} label="On" />
                  <Switch checked={Boolean(c.showOnSite)} onChange={(v) => quick(c, { showOnSite: v, ...(v && !(c.places || []).length && { places: ["home"] }) })} label="Website" />
                  <button onClick={() => { setCreating(false); setEditing(c); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="ml-auto text-sm font-semibold text-slate-700 hover:text-slate-950">Edit</button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
