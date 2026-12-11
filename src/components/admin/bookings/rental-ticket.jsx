"use client";

import { forwardRef, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import { Copy, Download, ExternalLink, MapPin, MessageCircle, Phone } from "lucide-react";
import { Modal, copy } from "@/components/admin/marketing/ui";
import { downloadTicketPdf } from "@/components/admin/activity-ticket";
import { api, inr, keyLabel, waLink } from "@/lib/bookings";

const QRCodeSVG = dynamic(() => import("qrcode.react").then((m) => m.QRCodeSVG), { ssr: false });

/** The rental ticket card: the QR opens the customer's ticket page (touristgo.in/r/…), the hub scans it at pickup. */
export const RentalTicket = forwardRef(function RentalTicket({ b }, ref) {
    const m = b.money || {};
    const due = Math.max(0, m.balance || 0);
    return (
        <div ref={ref} className="w-full overflow-hidden rounded-3xl bg-white font-sans text-slate-900 shadow-sm ring-1 ring-slate-100">
            <div className="bg-gradient-to-br from-teal-600 to-emerald-500 px-5 pb-6 pt-5 text-white">
                <div className="flex items-center justify-between">
                    <p className="text-sm font-extrabold">{b.hub?.name || "TouristGo rentals"}</p>
                    <span className="rounded-full bg-white/20 px-2.5 py-1 text-[9px] font-bold uppercase tracking-widest">{b.source === "walkin" ? "Booked at hub" : "Booked on TouristGo"}</span>
                </div>
                <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-white/75">Booking ID</p>
                <p className="font-mono text-2xl font-black tracking-wider">{b.ref}</p>
                <p className="mt-1 text-xs font-semibold text-white/90">{keyLabel(b.startKey, true)} → {keyLabel(b.endKey, true)} · {b.days} {b.days === 1 ? "day" : "days"}</p>
            </div>
            <div className="px-5 py-4">
                <div className="flex justify-between gap-4">
                    <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Customer</p>
                        <p className="text-sm font-extrabold">{b.customer?.name}</p>
                        <p className="text-xs text-slate-500">{b.customer?.phone}</p>
                    </div>
                    <div className="text-right">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Vehicle</p>
                        <p className="text-sm font-extrabold">{b.quantity > 1 ? `${b.quantity} × ` : ""}{b.vehicle?.name}</p>
                        {b.assigned?.some((a) => a.number) && <p className="font-mono text-xs text-slate-500">{b.assigned.map((a) => a.number).filter(Boolean).join(", ")}</p>}
                    </div>
                </div>
                <div className="mt-4 space-y-1 rounded-2xl bg-slate-50 p-3 text-xs">
                    <div className="flex justify-between font-extrabold text-slate-900"><span>Total</span><span>{inr(m.total)}</span></div>
                    <div className="flex justify-between text-slate-500"><span>Paid</span><span>{inr(m.paid)}</span></div>
                    <div className={`flex justify-between font-bold ${due > 0 ? "text-orange-600" : "text-emerald-600"}`}><span>{due > 0 ? "Pay at the hub" : "Payment"}</span><span>{due > 0 ? inr(due) : "Fully paid"}</span></div>
                </div>
                <div className="my-4 border-t-2 border-dashed border-slate-200" />
                <div className="flex items-center gap-4">
                    <div className="rounded-2xl bg-white p-1 ring-1 ring-slate-100">{b.ticketUrl && <QRCodeSVG value={b.ticketUrl} size={104} level="M" includeMargin={false} />}</div>
                    <div className="min-w-0 flex-1 space-y-1.5 text-[11px] text-slate-500">
                        <p className="font-semibold text-slate-700">Show this QR at the hub. Bring your driving licence.</p>
                        {b.hub?.city && <p className="flex gap-1"><MapPin size={12} className="mt-0.5 shrink-0 text-teal-600" />{b.hub.name}, {b.hub.city}</p>}
                        {b.hub?.phone && <p className="flex items-center gap-1"><Phone size={12} className="shrink-0 text-teal-600" />{b.hub.phone}</p>}
                    </div>
                </div>
                <p className="mt-4 text-center text-[9px] font-semibold uppercase tracking-[0.2em] text-slate-300">Powered by TouristGo · a YatriMap product</p>
            </div>
        </div>
    );
});

/** Download the ticket (PDF), send it on WhatsApp, or share its link. */
export function RentalTicketDialog({ booking, onClose }) {
    const ref = useRef(null);
    const [busy, setBusy] = useState("");
    if (!booking) return null;
    const dead = ["CANCELLED", "NO_SHOW"].includes(booking.status);
    const download = async () => {
        setBusy("pdf");
        try {
            await downloadTicketPdf(ref.current, `TouristGo-Rental-${booking.ref}.pdf`);
            toast.success("Ticket downloaded");
        } catch {
            toast.error("Could not create the ticket PDF");
        } finally {
            setBusy("");
        }
    };
    const send = async () => {
        setBusy("wa");
        const r = await api("POST", `/admin/insights/all-bookings/rental/${booking.id}/resend`);
        setBusy("");
        if (r.ok) toast.success(r.message);
        else toast.error(r.message);
    };
    const shareText = `Hi ${booking.customer?.name || ""}, your TouristGo rental ticket (${booking.ref}): ${booking.ticketUrl}`;
    return (
        <Modal open onClose={onClose} title="Rental ticket">
            <div className="rounded-3xl bg-slate-50 p-3"><RentalTicket ref={ref} b={booking} /></div>
            <div className="mt-4 grid grid-cols-2 gap-2">
                <button type="button" onClick={download} disabled={busy === "pdf"} className="flex items-center justify-center gap-2 rounded-2xl bg-slate-900 py-3 text-sm font-bold text-white disabled:opacity-60">
                    {busy === "pdf" ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <Download className="h-4 w-4" />} Download PDF
                </button>
                <button type="button" onClick={send} disabled={busy === "wa" || dead} className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3 text-sm font-bold text-white disabled:opacity-60">
                    {busy === "wa" ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <MessageCircle className="h-4 w-4" />} Send on WhatsApp
                </button>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-xs font-semibold">
                <button type="button" onClick={() => copy(booking.ticketUrl, "Ticket link")} className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-slate-700"><Copy className="h-3.5 w-3.5" />Copy link</button>
                <a href={dead ? undefined : waLink(booking.customer?.phone, shareText)} target="_blank" rel="noreferrer" className={`flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-emerald-700 ${dead ? "pointer-events-none opacity-50" : ""}`}><MessageCircle className="h-3.5 w-3.5" />From my WhatsApp</a>
                <a href={booking.ticketUrl} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-slate-700"><ExternalLink className="h-3.5 w-3.5" />Open page</a>
            </div>
            {dead && <p className="mt-2 text-center text-xs text-rose-600">This booking is cancelled, so the ticket can’t be sent.</p>}
        </Modal>
    );
}
