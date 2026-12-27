import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import Button from "@/components/ui/button";
import AdminOnly from "../_components/AdminOnly";
import CategoryManager from "./_components/CategoryManager";

export const metadata: Metadata = { title: "Kategori Alat - SewaKit" };

export default function AdminCategoriesPage() {
  return (
    <div className="min-h-screen">
      <PageHeader
        eyebrow="Moderasi Kampus"
        title="Kelola Kategori Alat"
        actions={
          <Button href="/admin/dashboard" variant="outline" className="border-ink">
            ← Dashboard Admin
          </Button>
        }
      />
      <main className="page-container space-y-6 py-10">
        <AdminOnly>
          <CategoryManager />
        </AdminOnly>
      </main>
    </div>
  );
}
