import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import Button from "@/components/ui/button";
import AdminOnly from "../_components/AdminOnly";
import NoShowQueue from "./_components/NoShowQueue";

export const metadata: Metadata = { title: "Laporan Tidak Hadir - SewaKit" };

export default function AdminNoShowsPage() {
  return (
    <div className="min-h-screen">
      <PageHeader
        title="Laporan Tidak Hadir"
        actions={
          <Button href="/admin/dashboard" variant="outline">
            ← Dashboard Admin
          </Button>
        }
      />
      <main className="page-container space-y-6 py-10">
        <AdminOnly>
          <NoShowQueue />
        </AdminOnly>
      </main>
    </div>
  );
}
