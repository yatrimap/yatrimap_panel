import { AdminShell } from "@/components/admin/admin-shell";
import { TeamClient } from "@/components/admin/team-client";

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function TeamPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  return (
    <AdminShell
      title="Team & activity"
      subtitle="Add people to the panel and dashboard with a name, email and password, and see who made, edited or cancelled what."
    >
      <TeamClient initialTab={one(sp.tab)} initialQuery={one(sp.q)} />
    </AdminShell>
  );
}
