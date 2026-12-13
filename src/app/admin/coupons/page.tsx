import { AdminShell } from "@/components/admin/admin-shell";
import { CouponsClient } from "@/components/admin/coupons-client";

export default function CouponsPage() {
  return (
    <AdminShell title="Coupons" subtitle="Coupon codes and the offers shown on yatrimap.com.">
      <CouponsClient />
    </AdminShell>
  );
}
