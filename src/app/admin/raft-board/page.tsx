import { AdminShell } from "@/components/admin/admin-shell";
import { RaftBoardClient } from "@/components/admin/raft/raft-board-client";

export default function RaftBoardPage() {
  return (
    <AdminShell
      title="Raft board"
      subtitle="Every company's rafts for the day, like bus seats. YatriMap fills rafts the best way by itself. Move a group to pin it; nobody is moved once a guest in that raft has arrived."
    >
      <RaftBoardClient />
    </AdminShell>
  );
}
