import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import Button from "@/components/ui/button";
import AdminOnly from "../_components/AdminOnly";
import FineQueue from "./_components/FineQueue";

export const metadata: Metadata = { title: "Tagihan Denda - SewaKit" };

export default function AdminFinesPage() {
  return (
    <div className="min-h-screen">
      <PageHeader
        title="Tagihan Denda"
        actions={
          <Button href="/admin/dashboard" variant="outline">
            ← Dashboard Admin
          </Button>
        }
      />
      <main className="page-container space-y-6 py-10">
        <AdminOnly>
          <FineQueue />
        </AdminOnly>
      </main>
    </div>
  );
}
