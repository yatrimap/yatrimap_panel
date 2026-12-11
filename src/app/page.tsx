import { AdminShell } from "@/components/admin/admin-shell";
import { DashboardClient } from "@/components/admin/dashboard-client";

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function Home({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  return (
    <AdminShell
      title="Bookings dashboard"
      subtitle="Pick a day to see what is happening or what was booked. Each hotel stay shows once; open a row for the guest, money and ticket."
    >
      <DashboardClient initialDate={one(sp.date)} initialTab={one(sp.tab)} />
    </AdminShell>
  );
}
