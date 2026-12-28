import type { Metadata } from "next";
import HandoverView from "./_components/HandoverView";
import PageHeader from "@/components/PageHeader";
import Button from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Serah Terima dan Pengembalian - SewaKit",
  description: "Konfirmasi serah terima dan pengembalian barang sewa dengan checklist dua pihak.",
};

export default function HandoverPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <PageHeader
        title="Serah Terima"
        actions={
          <Button href="/disputes" variant="outline" className="border-ink">
            Deposit &amp; Klaim →
          </Button>
        }
      />

      <main className="page-container flex-1 py-10">
        <HandoverView />
      </main>
    </div>
  );
}
