"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { Eye, EyeOff, History, KeyRound, Loader2, Power, ShieldCheck, Trash2, UserPlus, Users } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { api, query, useApiGet } from "@/lib/bookings";
import { ago } from "@/lib/marketing";
import { Modal } from "@/components/admin/marketing/ui";
import { Chip, ChipRow, ConfirmDialog, Empty, ErrorBox, Loading, Pager, Pill, SearchBox } from "@/components/admin/bookings/ui";

/*
 * Team & activity (main admin only; the API checks it too):
 *   Team          add a person with name + email + password, reset a password, turn a login off / on,
 *                 remove; everyone signs in on the normal panel login page.
 *   Activity log  every change made in the panel (and the admin dashboard) with who did it and when:
 *                 bookings made / edited / cancelled, packages, combos, offers, coupons, raft board…
 *   My password   anyone can change their own password (they are signed out everywhere after).
 */

const input = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500";
const when = (d) => (d ? new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "");

function PasswordInput({ value, onChange, placeholder, autoComplete = "new-password" }) {
    const [show, setShow] = useState(false);
    return (
        <div className="relative">
            <input type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete={autoComplete} className={`${input} pr-10`} />
            <button type="button" onClick={() => setShow(!show)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label={show ? "Hide password" : "Show password"}>
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
        </div>
    );
}

function AddMemberDialog({ open, onClose, onSaved }) {
    const [f, setF] = useState({ name: "", email: "", password: "" });
    const [busy, setBusy] = useState(false);
    const [wasOpen, setWasOpen] = useState(open);
    if (wasOpen !== open) { setWasOpen(open); if (open) setF({ name: "", email: "", password: "" }); }
    const ready = f.name.trim().length >= 2 && /\S+@\S+\.\S+/.test(f.email) && f.password.length >= 6;
    const save = async () => {
        setBusy(true);
        const r = await api("POST", "/admin/team", { name: f.name.trim(), email: f.email.trim(), password: f.password });
        setBusy(false);
        if (!r.ok) { toast.error(r.message); return; }
        toast.success(r.message || "Added");
        onSaved();
    };
    return (
        <Modal open={open} onClose={busy ? () => {} : onClose} title="Add a team member">
            <div className="space-y-3">
                <p className="text-sm text-slate-500">They sign in on the normal panel login page with this email and password. Everything they change shows their name in the activity log.</p>
                <label className="block text-xs font-semibold text-slate-500">Name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Sneha" className={`${input} mt-1`} autoComplete="off" /></label>
                <label className="block text-xs font-semibold text-slate-500">Email (login)<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="name@gmail.com" className={`${input} mt-1`} autoComplete="off" /></label>
                <label className="block text-xs font-semibold text-slate-500">Password (6 or more characters)<div className="mt-1"><PasswordInput value={f.password} onChange={(v) => setF({ ...f, password: v })} placeholder="First password" /></div></label>
                <div className="grid grid-cols-2 gap-2 pt-1">
                    <button type="button" onClick={onClose} disabled={busy} className="rounded-2xl border border-slate-200 bg-white py-3 font-bold text-slate-700 disabled:opacity-50">Back</button>
                    <button type="button" onClick={save} disabled={!ready || busy} className="flex items-center justify-center gap-2 rounded-2xl bg-slate-900 py-3 font-bold text-white disabled:opacity-50">{busy && <Loader2 className="h-4 w-4 animate-spin" />}Add to team</button>
                </div>
            </div>
        </Modal>
    );
}

function ResetPasswordDialog({ member, onClose, onSaved }) {
    const [pw, setPw] = useState("");
    const [busy, setBusy] = useState(false);
    const [was, setWas] = useState(member);
    if (was !== member) { setWas(member); setPw(""); }
    const save = async () => {
        setBusy(true);
        if (!member) return;
        const r = await api("PATCH", `/admin/team/${member?.id}`, { password: pw });
        setBusy(false);
        if (!r.ok) { toast.error(r.message); return; }
        toast.success(`New password saved for ${member?.name}. They are signed out and must log in again.`);
        onSaved();
    };
    return (
        <Modal open={!!member} onClose={busy ? () => {} : onClose} title={`New password · ${member?.name || ""}`}>
            <div className="space-y-3">
                <p className="text-sm text-slate-500">{member?.email} will be signed out on every device and must log in with the new password.</p>
                <PasswordInput value={pw} onChange={setPw} placeholder="New password (6 or more)" />
                <div className="grid grid-cols-2 gap-2 pt-1">
                    <button type="button" onClick={onClose} disabled={busy} className="rounded-2xl border border-slate-200 bg-white py-3 font-bold text-slate-700 disabled:opacity-50">Back</button>
                    <button type="button" onClick={save} disabled={pw.length < 6 || busy} className="flex items-center justify-center gap-2 rounded-2xl bg-slate-900 py-3 font-bold text-white disabled:opacity-50">{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save password</button>
                </div>
            </div>
        </Modal>
    );
}

function MyPassword() {
    const { logout } = useAuth();
    const [f, setF] = useState({ current: "", next: "", again: "" });
    const [busy, setBusy] = useState(false);
    const mismatch = f.again && f.next !== f.again;
    const save = async () => {
        setBusy(true);
        const r = await api("POST", "/admin/team/me/password", { currentPassword: f.current, newPassword: f.next });
        setBusy(false);
        if (!r.ok) { toast.error(r.message); return; }
        toast.success(r.message || "Password changed");
        setTimeout(logout, 1200);
    };
    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="flex items-center gap-2 text-sm font-bold text-slate-900"><KeyRound className="h-4 w-4 text-teal-600" />Change my password</p>
            <p className="mt-1 text-xs text-slate-500">After this you are signed out everywhere and log in again with the new password.</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
                <PasswordInput value={f.current} onChange={(v) => setF({ ...f, current: v })} placeholder="Current password" autoComplete="current-password" />
                <PasswordInput value={f.next} onChange={(v) => setF({ ...f, next: v })} placeholder="New password (6+)" />
                <PasswordInput value={f.again} onChange={(v) => setF({ ...f, again: v })} placeholder="New password again" />
            </div>
            {mismatch && <p className="mt-2 text-xs font-semibold text-rose-600">The two new passwords are not the same.</p>}
            <button type="button" onClick={save} disabled={busy || !f.current || f.next.length < 6 || f.next !== f.again} className="mt-3 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{busy && <Loader2 className="h-4 w-4 animate-spin" />}Change password</button>
        </div>
    );
}

function TeamTab({ onShowActivity }) {
    const { data, error, loading, reload } = useApiGet("/admin/team");
    const [adding, setAdding] = useState(false);
    const [resetFor, setResetFor] = useState(null);
    const [removing, setRemoving] = useState(null);
    const [busy, setBusy] = useState("");
    const members = data?.members || [];

    const toggle = async (m) => {
        setBusy(m.id);
        const r = await api("PATCH", `/admin/team/${m.id}`, { isActive: !m.isActive });
        setBusy("");
        if (!r.ok) { toast.error(r.message); return; }
        toast.success(m.isActive ? `${m.name} can't log in now` : `${m.name} can log in again`);
        reload();
    };
    const remove = async () => {
        if (!removing) return;
        setBusy(removing?.id);
        const r = await api("DELETE", `/admin/team/${removing?.id}`);
        setBusy("");
        if (!r.ok) { toast.error(r.message); return; }
        toast.success(r.message || "Removed");
        setRemoving(null);
        reload();
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-500">{members.length ? `${members.length} login${members.length === 1 ? "" : "s"} on the panel` : ""}</p>
                <button type="button" onClick={() => setAdding(true)} className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white shadow-sm"><UserPlus className="h-4 w-4" />Add team member</button>
            </div>
            {error && <ErrorBox message={error} onRetry={reload} />}
            {loading && !data ? <Loading rows={3} /> : (
                <div className="grid gap-3 md:grid-cols-2">
                    {members.map((m) => (
                        <div key={m.id} className={`rounded-2xl border p-4 ${m.isActive ? "border-slate-200 bg-white" : "border-slate-200 bg-slate-50"}`}>
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="flex flex-wrap items-center gap-2 font-bold text-slate-900">
                                        {m.name}
                                        {m.teamMember ? <Pill tone="teal">Team member</Pill> : <Pill tone="dark"><ShieldCheck className="h-3 w-3" />Main admin</Pill>}
                                        {m.id === data?.me && <Pill tone="slate">You</Pill>}
                                        {!m.isActive && <Pill tone="red">Turned off</Pill>}
                                    </p>
                                    <p className="truncate text-sm text-slate-500">{m.email}</p>
                                </div>
                                <div className="shrink-0 text-right">
                                    <p className="text-lg font-bold text-slate-900">{m.changesToday}</p>
                                    <p className="text-[11px] text-slate-400">changes today</p>
                                </div>
                            </div>
                            <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-500">
                                <p>Last sign-in: <b className="text-slate-700">{m.lastLoginAt ? ago(m.lastLoginAt) : "never"}</b></p>
                                <p>Last change: <b className="text-slate-700">{m.lastActionAt ? ago(m.lastActionAt) : "none yet"}</b></p>
                                {m.teamMember && <p className="col-span-2">Added {m.addedByName ? `by ${m.addedByName} ` : ""}on {new Date(m.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</p>}
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2">
                                <button type="button" onClick={() => onShowActivity(m.id)} className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"><History className="h-3.5 w-3.5" />Activity</button>
                                {m.teamMember && (
                                    <>
                                        <button type="button" onClick={() => setResetFor(m)} className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"><KeyRound className="h-3.5 w-3.5" />New password</button>
                                        <button type="button" disabled={busy === m.id} onClick={() => toggle(m)} className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${m.isActive ? "border-amber-200 bg-amber-50 text-amber-800" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}><Power className="h-3.5 w-3.5" />{m.isActive ? "Turn off" : "Turn on"}</button>
                                        <button type="button" onClick={() => setRemoving(m)} className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"><Trash2 className="h-3.5 w-3.5" />Remove</button>
                                    </>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
            {!loading && data && members.filter((m) => m.teamMember).length === 0 && (
                <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                    <Users className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 font-semibold text-slate-700">No team members yet</p>
                    <p>Add someone and they can use the panel with their own login.</p>
                </div>
            )}
            <MyPassword />
            <AddMemberDialog open={adding} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />
            <ResetPasswordDialog member={resetFor} onClose={() => setResetFor(null)} onSaved={() => { setResetFor(null); reload(); }} />
            <ConfirmDialog open={!!removing} title={`Remove ${removing?.name || ""}?`} confirmLabel="Remove" tone="red" busy={busy === removing?.id} onConfirm={remove} onClose={() => setRemoving(null)}>
                <p>{removing?.email} can&apos;t log in any more. Everything they did stays in the activity log. You can add the same email again later.</p>
            </ConfirmDialog>
        </div>
    );
}

const KINDS = [["", "All changes"], ["bookings", "Bookings"], ["packages", "Packages"], ["combos", "Combos"], ["offers", "Offers, customers & coupons"], ["team", "Team"], ["signins", "Sign-ins"]];
const ACTION_TONE = (a = "") => (/cancel|remove|delete/.test(a) ? "red" : /^package|^combo/.test(a) ? "violet" : /^booking|^raft|^hotel|^rental/.test(a) ? "blue" : /^team|^auth/.test(a) ? "slate" : "teal");
const isBookingCode = (ref) => /^ACT[A-Z0-9]{4,}$/i.test(ref || "");

/** "what was sent" of a log line, as short key: value rows. */
function MetaRows({ meta }) {
    if (!meta) return null;
    const rows = Object.entries(meta.cut ? { details: meta.text } : meta)
        .filter(([, v]) => v !== "" && v !== null && v !== undefined)
        .slice(0, 24);
    if (!rows.length) return null;
    const show = (v) => (typeof v === "object" ? JSON.stringify(v) : String(v));
    return (
        <div className="mt-2 grid gap-1 rounded-xl bg-slate-50 p-3 text-xs">
            {rows.map(([k, v]) => (
                <div key={k} className="flex gap-3"><span className="w-32 shrink-0 text-slate-400">{k}</span><span className="min-w-0 break-all font-mono text-slate-700">{show(v).slice(0, 400)}</span></div>
            ))}
        </div>
    );
}

function ActivityTab({ actor, setActor, initialQuery }) {
    const [kind, setKind] = useState("");
    const [q, setQ] = useState(initialQuery || "");
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [page, setPage] = useState(1);
    const [open, setOpen] = useState("");
    const team = useApiGet("/admin/team");
    const path = `/admin/team/activity?${query({ actor, kind, q, from, to, page })}`;
    const { data, error, loading, reload } = useApiGet(path);
    const reset = useCallback(() => { setKind(""); setQ(""); setFrom(""); setTo(""); setActor(""); setPage(1); }, [setActor]);
    const set = (fn) => (v) => { fn(v); setPage(1); };
    const items = data?.items || [];
    const people = team.data?.members || [];
    const filtered = Boolean(kind || q || from || to || actor);

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
                <select value={actor} onChange={(e) => set(setActor)(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-500">
                    <option value="">Everyone</option>
                    {people.map((p) => <option key={p.id} value={p.id}>{p.name}{p.teamMember ? "" : " (main admin)"}</option>)}
                </select>
                <SearchBox value={q} onChange={set(setQ)} placeholder="Booking ID or words" />
                <label className="flex items-center gap-1 text-xs text-slate-500">From<input type="date" value={from} onChange={(e) => set(setFrom)(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-sm outline-none [color-scheme:light]" /></label>
                <label className="flex items-center gap-1 text-xs text-slate-500">To<input type="date" value={to} onChange={(e) => set(setTo)(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-sm outline-none [color-scheme:light]" /></label>
            </div>
            <ChipRow>{KINDS.map(([k, label]) => <Chip key={k || "all"} active={kind === k} onClick={() => set(setKind)(k)}>{label}</Chip>)}</ChipRow>
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                {error && <ErrorBox message={error} onRetry={reload} />}
                {loading && !data ? <Loading /> : !items.length ? (
                    <Empty title={filtered ? "Nothing matches these filters" : "No changes logged yet"} hint={filtered ? "" : "Changes made in the panel show up here with the person's name."} onReset={filtered ? reset : undefined} />
                ) : (
                    <ul className={`divide-y divide-slate-100 ${loading ? "opacity-60" : ""}`}>
                        {items.map((i) => (
                            <li key={i.id} className="px-4 py-3">
                                <button type="button" onClick={() => setOpen(open === i.id ? "" : i.id)} className="flex w-full items-start gap-3 text-left">
                                    <div className="w-24 shrink-0 text-xs text-slate-400 sm:w-28">{when(i.at)}</div>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm text-slate-800"><b className="text-slate-900">{i.actor?.name || "Someone"}</b>{i.actor?.teamMember ? <span className="ml-1 text-[11px] text-teal-700">team</span> : ""} · {i.summary}</p>
                                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                            <Pill tone={ACTION_TONE(i.action)}>{i.action}</Pill>
                                            {i.app === "dashboard" && <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-indigo-600">dashboard</span>}
                                            {i.ref && (isBookingCode(i.ref)
                                                ? <Link href={`/admin/all-bookings?q=${encodeURIComponent(i.ref)}`} onClick={(e) => e.stopPropagation()} className="font-mono text-[11px] font-bold text-teal-700 underline-offset-2 hover:underline">{i.ref}</Link>
                                                : <span className="font-mono text-[11px] text-slate-500">{i.ref}</span>)}
                                        </div>
                                    </div>
                                </button>
                                {open === i.id && <MetaRows meta={i.meta} />}
                            </li>
                        ))}
                    </ul>
                )}
                <Pager page={data?.page || 1} pages={data?.pages || 1} total={data?.total || 0} limit={50} onPage={setPage} noun="changes" />
            </div>
        </div>
    );
}

export function TeamClient({ initialTab = "", initialQuery = "" }) {
    const { isMainAdmin, user } = useAuth();
    const [tab, setTab] = useState(initialTab === "activity" || initialQuery ? "activity" : "team");
    const [actor, setActor] = useState("");
    const showActivity = useMemo(() => (id) => { setActor(id); setTab("activity"); }, []);

    if (!isMainAdmin) {
        return (
            <div className="space-y-4">
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                    Only the main admin can see the team and the activity log. You are signed in as <b>{user?.name}</b>.
                </div>
                <MyPassword />
            </div>
        );
    }
    return (
        <div className="space-y-4">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-sm font-semibold">
                <button type="button" onClick={() => setTab("team")} className={`rounded-lg px-4 py-2 ${tab === "team" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>Team</button>
                <button type="button" onClick={() => setTab("activity")} className={`rounded-lg px-4 py-2 ${tab === "activity" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>Activity log</button>
            </div>
            {tab === "team" ? <TeamTab onShowActivity={showActivity} /> : <ActivityTab actor={actor} setActor={setActor} initialQuery={initialQuery} />}
        </div>
    );
}
