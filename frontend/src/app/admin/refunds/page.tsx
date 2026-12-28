import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import Button from "@/components/ui/button";
import AdminOnly from "../_components/AdminOnly";
import RefundQueue from "./_components/RefundQueue";

export const metadata: Metadata = { title: "Refund Gagal - SewaKit" };

export default function AdminRefundsPage() {
  return (
    <div className="min-h-screen">
      <PageHeader
        title="Refund Gagal"
        actions={
          <Button href="/admin/dashboard" variant="outline">
            ← Dashboard Admin
          </Button>
        }
      />
      <main className="page-container space-y-6 py-10">
        <AdminOnly>
          <RefundQueue />
        </AdminOnly>
      </main>
    </div>
  );
}
