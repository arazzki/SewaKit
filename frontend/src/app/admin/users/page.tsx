import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import Button from "@/components/ui/button";
import AdminOnly from "../_components/AdminOnly";
import UserList from "./_components/UserList";

export const metadata: Metadata = { title: "Pengguna - SewaKit" };

export default function AdminUsersPage() {
  return (
    <div className="min-h-screen">
      <PageHeader
        title="Pengguna"
        actions={
          <Button href="/admin/dashboard" variant="outline">
            ← Dashboard Admin
          </Button>
        }
      />
      <main className="page-container space-y-6 py-10">
        <AdminOnly>
          <UserList />
        </AdminOnly>
      </main>
    </div>
  );
}
