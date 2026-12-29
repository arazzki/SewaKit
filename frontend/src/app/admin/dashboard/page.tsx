import type { Metadata } from "next";
import { ArrowUpRight, Banknote, Receipt, RotateCcw, Scale, Users, UserX } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import Button from "@/components/ui/button";
import AdminOnly from "../_components/AdminOnly";
import DashboardSummary from "./_components/DashboardSummary";
import RentalAudit from "./_components/RentalAudit";

export const metadata: Metadata = { title: "Dashboard Moderator - SewaKit" };

export default function AdminDashboardPage() {
  return (
    <div className="min-h-screen">
      <PageHeader
        title="Dashboard"
        actions={
          <>
            <Button href="/admin/users" variant="outline">
              <Users className="size-3.5 text-accent" />
              Pengguna
            </Button>
            <Button href="/disputes" variant="outline">
              <Scale className="size-3.5 text-accent" />
              Mediasi Sengketa
            </Button>
            <Button href="/admin/no-shows" variant="outline">
              <UserX className="size-3.5 text-accent" />
              Tidak Hadir
            </Button>
            <Button href="/admin/refunds" variant="outline">
              <RotateCcw className="size-3.5 text-accent" />
              Refund Gagal
            </Button>
            <Button href="/admin/fines" variant="outline">
              <Receipt className="size-3.5 text-accent" />
              Tagihan Denda
            </Button>
            <Button href="/admin/withdrawals" variant="outline">
              <Banknote className="size-3.5 text-accent" />
              Penarikan Dana
            </Button>
            <Button href="/admin/categories">
              Kategori Alat
              <ArrowUpRight className="size-3.5" />
            </Button>
          </>
        }
      />
      <main className="page-container space-y-6 py-8 sm:py-10">
        <AdminOnly>
          <DashboardSummary />
          <RentalAudit />
        </AdminOnly>
      </main>
    </div>
  );
}
