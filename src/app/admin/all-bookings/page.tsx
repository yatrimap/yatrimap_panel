import { AdminShell } from "@/components/admin/admin-shell";
import { AllBookingsClient } from "@/components/admin/bookings/all-bookings-client";

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function AllBookingsPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  return (
    <AdminShell
      title="All bookings"
      subtitle="Every activity, hotel stay and rental, 100 at a time. Change the status, check guests out (the room is free again), and send or download tickets."
    >
      <AllBookingsClient initialTab={one(sp.tab)} initialQuery={one(sp.q)} />
    </AdminShell>
  );
}
