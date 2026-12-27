import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import Button from "@/components/ui/button";
import AdminOnly from "../_components/AdminOnly";
import WithdrawalQueue from "./_components/WithdrawalQueue";

export const metadata: Metadata = { title: "Penarikan Dana - SewaKit" };

export default function AdminWithdrawalsPage() {
  return (
    <div className="min-h-screen">
      <PageHeader
        eyebrow="Moderasi Kampus"
        title="Penarikan Dana Pemilik"
        actions={
          <Button href="/admin/dashboard" variant="outline">
            ← Dashboard Admin
          </Button>
        }
      />
      <main className="page-container space-y-6 py-10">
        <AdminOnly>
          <WithdrawalQueue />
        </AdminOnly>
      </main>
    </div>
  );
}
