import type { Metadata } from "next";
import { Wallet } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import Button from "@/components/ui/button";
import ItemManager from "./_components/ItemManager";

export const metadata: Metadata = { title: "Barang Saya - SewaKit" };

export default function KelolaBarangPage() {
  return (
    <div className="flex min-h-screen flex-col text-ink">
      <PageHeader
        eyebrow="Panel Pemilik"
        title="Kelola Barang Sewaan Saya"
        actions={
          <Button href="/owner/wallet" variant="outline">
            <Wallet className="size-3.5 text-forest" />
            Dompet Pendapatan
          </Button>
        }
      />
      <main className="page-container flex-1 space-y-6 py-8 sm:py-10">
        <ItemManager />
      </main>
    </div>
  );
}
