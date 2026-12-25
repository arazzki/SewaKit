import { Package } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import Button from "@/components/ui/button";
import WalletPanel from "./_components/WalletPanel";

export default function WalletPage() {
  return (
    <div className="flex min-h-screen flex-col text-ink">
      <PageHeader
        eyebrow="Panel Pemilik"
        title="Dompet Pendapatan & Penarikan Dana"
        actions={
          <Button href="/owner/items" variant="outline">
            <Package className="size-3.5" />
            Kelola Barang
          </Button>
        }
      />
      <main className="page-container flex-1 space-y-6 py-8 sm:py-10">
        <WalletPanel />
      </main>
    </div>
  );
}
