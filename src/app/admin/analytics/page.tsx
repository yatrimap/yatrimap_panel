import { AdminShell } from "@/components/admin/admin-shell";
import { AnalyticsClient } from "@/components/admin/analytics/analytics-client";

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function AnalyticsPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  return (
    <AdminShell
      title="Analytics"
      subtitle="Who visits touristgo.in, which QR codes get scanned, who opens our WhatsApp links, and which pages, combos and Explore parts are used."
    >
      <AnalyticsClient initialTab={one(sp.tab)} initialDays={one(sp.days)} />
    </AdminShell>
  );
}
