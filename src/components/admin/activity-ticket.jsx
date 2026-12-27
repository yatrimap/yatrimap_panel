"use client";

import React, { forwardRef, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import { Download, MapPin, MessageCircle, Phone, X } from "lucide-react";
import { buildBackendUrl, adminAuthHeaders } from "@/lib/api-url";

/*
 * The activity ticket — the same card, PDF and WhatsApp send as the company dashboard
 * (touristgo.in/partner/booking/… → components/partner/PartnerTicket.jsx). Keep the two in step.
 */

const QRCodeSVG = dynamic(() => import("qrcode.react").then((m) => m.QRCodeSVG), { ssr: false });

const SITE_URL = (process.env.NEXT_PUBLIC_TOURISTGO_URL || "https://touristgo.in").replace(/\/+$/, "");
const DEFAULT_SHOP_ID = "touristgo";
const citySlug = (s) => String(s || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
const keyToDate = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const longDateLabel = (key) =>
  key ? keyToDate(key).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "";
const unitText = (label = "Persons", n = 1) => `${n} ${n === 1 ? label.replace(/s$/, "") : label}`;

export const ticketQrValue = (location, shopId, bookingId) =>
  `${SITE_URL}/${location}/${shopId}/trips?booking=${encodeURIComponent(bookingId)}`;

/** Printable ticket. `items` holds every booking on the ticket; the QR opens the first one. */
export const ActivityTicket = forwardRef(function ActivityTicket({ items, company, location, shopId }, ref) {
  const primary = items[0];
  if (!primary) return null;
  const totals = items.reduce(
    (acc, b) => ({
      total: acc.total + (b.pricing?.total || 0),
      discount: acc.discount + (b.pricing?.discount || 0),
      paid: acc.paid + (b.pricing?.advancePaid || 0) + (b.pricing?.officeCollected || 0),
      due: acc.due + (b.pricing?.balance || 0),
      persons: acc.persons + (b.persons || 0),
    }),
    { total: 0, discount: 0, paid: 0, due: 0, persons: 0 }
  );
  const isOffice = primary.source === "walkin";
  const cancelled = ["cancelled", "refunded"].includes(primary.status);

  return (
    <div ref={ref} className="relative w-full overflow-hidden rounded-3xl bg-white font-sans text-slate-900 shadow-sm ring-1 ring-slate-100">
      <div className="bg-gradient-to-br from-orange-500 to-amber-500 px-5 pb-6 pt-5 text-white">
        <div className="flex items-center justify-between">
          <p className="text-sm font-extrabold">{company?.name || "TouristGo"}</p>
          <span className={`rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-widest ${cancelled ? "bg-red-700/90" : "bg-white/20"}`}>
            {cancelled ? "Cancelled" : isOffice ? "Booked at office" : "Booked on TouristGo"}
          </span>
        </div>
        <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-white/75">Booking ID</p>
        <p className="font-mono text-2xl font-black tracking-wider">{primary.bookingId}</p>
        <p className="mt-1 text-xs font-semibold text-white/90">{longDateLabel(primary.dateKey)}{primary.activityTime ? ` · ${primary.activityTime}` : ""}</p>
      </div>

      <div className="relative px-5 py-4">
        <span className="absolute -left-3 -top-3 h-6 w-6 rounded-full bg-slate-50" />
        <span className="absolute -right-3 -top-3 h-6 w-6 rounded-full bg-slate-50" />

        <div className="flex justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Guest</p>
            <p className="text-sm font-extrabold">{primary.customer?.name}</p>
            <p className="text-xs text-slate-500">{primary.customer?.phone}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Guests</p>
            <p className="text-sm font-extrabold">{totals.persons} pax</p>
          </div>
        </div>

        <div className="mt-4 space-y-2 rounded-2xl bg-slate-50 p-3">
          {items.map((b) => (
            <div key={b._id} className="flex items-start justify-between gap-3 text-xs">
              <div className="min-w-0">
                <p className="font-bold text-slate-800">{b.variationName || b.activityName}</p>
                <p className="text-[11px] text-slate-500">
                  {unitText(b.unitLabel || "Persons", b.quantity)}{b.persons !== b.quantity ? ` · ${b.persons} pax` : ""}{items.length > 1 ? ` · ${b.bookingId}` : ""}
                </p>
                {b.video && <p className="text-[11px] font-semibold text-violet-600">🎥 Video included ({inr(b.video.amount)})</p>}
                {b.raftDeal?.discount > 0 && <p className="text-[11px] font-semibold text-emerald-600">🎉 Raft offer −{inr(b.raftDeal.discount)}</p>}
              </div>
              {/* Price before discount; the discount has its own line below. */}
              <p className="shrink-0 font-bold">{inr(Math.max(b.pricing?.subtotal || 0, b.pricing?.total || 0))}</p>
            </div>
          ))}
        </div>

        <div className="mt-3 space-y-1 text-xs">
          {totals.discount > 0 && (
            <div className="flex justify-between text-emerald-600"><span>Discount</span><span>−{inr(totals.discount)}</span></div>
          )}
          <div className="flex justify-between font-extrabold text-slate-900"><span>Total</span><span>{inr(totals.total)}</span></div>
          <div className="flex justify-between text-slate-500"><span>Paid</span><span>{inr(totals.paid)}</span></div>
          <div className={`flex justify-between font-bold ${totals.due > 0 ? "text-orange-600" : "text-emerald-600"}`}>
            <span>{totals.due > 0 ? "Pay at office" : "Payment"}</span>
            <span>{totals.due > 0 ? inr(totals.due) : "Fully paid"}</span>
          </div>
        </div>

        <div className="my-4 border-t-2 border-dashed border-slate-200" />

        <div className="flex items-center gap-4">
          <div className="rounded-2xl bg-white p-1 ring-1 ring-slate-100">
            <QRCodeSVG value={ticketQrValue(location, shopId, primary.bookingId)} size={104} level="M" includeMargin={false} />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5 text-[11px] text-slate-500">
            <p className="font-semibold text-slate-700">Show this QR at the office counter</p>
            {company?.address && (
              <p className="flex gap-1"><MapPin size={12} className="mt-0.5 shrink-0 text-orange-500" /> {company.address}</p>
            )}
            {company?.phone && (
              <p className="flex items-center gap-1"><Phone size={12} className="shrink-0 text-orange-500" /> {company.phone}</p>
            )}
          </div>
        </div>
        <p className="mt-4 text-center text-[9px] font-semibold uppercase tracking-[0.2em] text-emerald-600">Powered by TouristGo · a YatriMap product</p>
      </div>
    </div>
  );
});

// 1x1 transparent PNG, drawn instead of any image the browser can't re-download.
const BLANK = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

const ticketToPng = async (node, options = {}) => {
  const { toPng } = await import("html-to-image");
  const base = { backgroundColor: "#ffffff", pixelRatio: 2, ...options };
  try {
    return await toPng(node, base);
  } catch {
    return toPng(node, { ...base, skipFonts: true, imagePlaceholder: BLANK, cacheBust: false });
  }
};

/** Ticket file name — the booking ID guests see. */
export const ticketFileName = (bookingId) => `TouristGo-Ticket-${String(bookingId || "booking").toUpperCase()}.pdf`;

/** Renders the ticket node to a PDF and downloads it (same size and look as the company dashboard's). */
export async function downloadTicketPdf(node, fileName) {
  const { default: jsPDF } = await import("jspdf");
  // No backgroundColor: html-to-image would paint it over the whole card. The card stays white;
  // the page behind it is light grey, like the app's ticket PDF.
  const dataUrl = await ticketToPng(node, { backgroundColor: undefined, pixelRatio: 2.5 });
  const img = new Image();
  img.src = dataUrl;
  await new Promise((resolve) => { img.onload = resolve; });
  const width = 120;
  const height = (img.height * width) / img.width;
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: [width + 10, height + 10] });
  pdf.setFillColor(248, 250, 252);
  pdf.rect(0, 0, width + 10, height + 10, "F");
  pdf.addImage(dataUrl, "PNG", 5, 5, width, height);
  pdf.save(fileName);
}

/** The ticket of one activity booking in a dialog: download it as PDF, or send it to the guest on WhatsApp. */
export function ActivityTicketDialog({ bookingRef, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const ticketRef = useRef(null);

  useEffect(() => {
    let alive = true;
    fetch(buildBackendUrl(`/admin/insights/bookings/activity/${encodeURIComponent(bookingRef)}/ticket`), { cache: "no-store", headers: adminAuthHeaders(), credentials: "include" })
      .then((r) => r.json().then((j) => ({ ok: r.ok, j })))
      .then(({ ok, j }) => {
        if (!alive) return;
        if (!ok || !j.success) setError(j.message || "Could not load the ticket");
        else setData(j.data);
      })
      .catch(() => { if (alive) setError("Could not load the ticket. Check your internet."); });
    return () => { alive = false; };
  }, [bookingRef]);

  const booking = data?.booking;
  const items = booking ? [booking, ...(data.group || [])] : [];
  const company = booking?.company || null;
  const cancelled = ["cancelled", "refunded"].includes(booking?.status);

  const download = async () => {
    if (!ticketRef.current) return;
    setBusy("pdf");
    try {
      await downloadTicketPdf(ticketRef.current, ticketFileName(booking.bookingId));
      toast.success("Ticket downloaded");
    } catch {
      toast.error("Could not create the ticket PDF");
    } finally {
      setBusy("");
    }
  };

  const send = async () => {
    setBusy("whatsapp");
    try {
      const r = await fetch(buildBackendUrl(`/admin/insights/bookings/activity/${encodeURIComponent(bookingRef)}/whatsapp-ticket`), {
        method: "POST",
        headers: adminAuthHeaders({ "Content-Type": "application/json" }),
        credentials: "include",
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.success) toast.error(j.message || "Could not send on WhatsApp");
      else if (j.data?.status === "skipped") toast.info(j.message);
      else toast.success(j.message || "Ticket sent on WhatsApp");
    } catch {
      toast.error("Could not send on WhatsApp");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-6" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-slate-50 p-5 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Ticket</h3>
            <p className="text-xs text-slate-500">Same ticket the company and the guest see</p>
          </div>
          <button onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-500 ring-1 ring-slate-200" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        {error ? (
          <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-600">{error}</p>
        ) : !booking ? (
          <div className="h-80 animate-pulse rounded-3xl bg-white" />
        ) : (
          <>
            <ActivityTicket
              ref={ticketRef}
              items={items}
              company={company}
              location={citySlug(company?.city) || "rishikesh"}
              shopId={booking.agentId || DEFAULT_SHOP_ID}
            />
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button onClick={download} disabled={busy === "pdf"} className="flex items-center justify-center gap-2 rounded-2xl bg-slate-900 py-3 text-sm font-bold text-white disabled:opacity-60">
                {busy === "pdf" ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <Download className="h-4 w-4" />} Download PDF
              </button>
              <button onClick={send} disabled={busy === "whatsapp" || cancelled} className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3 text-sm font-bold text-white disabled:opacity-60">
                {busy === "whatsapp" ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <MessageCircle className="h-4 w-4" />} Send on WhatsApp
              </button>
            </div>
            {cancelled && <p className="mt-2 text-center text-xs text-rose-600">This booking is cancelled, so the ticket can’t be sent.</p>}
          </>
        )}
      </div>
    </div>
  );
}
