"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, Receipt } from "lucide-react";
import { toast } from "sonner";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import { toApiError } from "@/lib/api";
import { checkFine, createFineInvoice, fetchMyFines, type FineBill } from "@/lib/fines";
import { formatRupiah } from "@/lib/format";
import { formatDateTime } from "@/lib/rentals";

/** Tagihan denda sewa tanpa deposit yang belum dibayar. Dimuat ulang setiap `version` berubah. */
export default function MyFines({ version, onPaid }: { version: number; onPaid: () => void }) {
  // Terisi saat penyewa kembali dari halaman Xendit.
  const returnedBill = useSearchParams().get("bill");
  const [bills, setBills] = useState<FineBill[]>([]);
  const [payingId, setPayingId] = useState<number | null>(null);
  // Tagihan yang sudah dicek, supaya muat ulang tidak mengeceknya terus-menerus.
  const checkedBill = useRef<string | null>(null);

  useEffect(() => {
    let isStale = false;

    (async () => {
      if (returnedBill && checkedBill.current !== returnedBill) {
        checkedBill.current = returnedBill;
        const bill = await checkFine(returnedBill);
        if (bill.status === "PAID") {
          toast.success("Denda lunas. Terima kasih.", { id: `fine-${bill.id}` });
          onPaid();
        }
      }
      const result = await fetchMyFines();
      if (!isStale) setBills(result);
    })().catch((e: unknown) => {
      if (!isStale) toast.error(toApiError(e).message);
    });

    return () => {
      isStale = true;
    };
  }, [returnedBill, version, onPaid]);

  const pay = async (bill: FineBill) => {
    setPayingId(bill.id);
    try {
      const { invoiceUrl } = await createFineInvoice(bill.id);
      if (invoiceUrl) {
        window.location.assign(invoiceUrl);
        return;
      }
      // Ternyata sudah dibayar di tab lain.
      toast.success("Denda ini sudah lunas.");
    } catch (e) {
      toast.error(toApiError(e).message);
    }
    setPayingId(null);
    onPaid();
  };

  return bills.map((bill) => (
    <Card key={bill.id} className="space-y-3 border-danger-border p-6 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <Receipt className="size-4 shrink-0 text-danger" />
            Tagihan Denda
          </h2>
          <p className="mt-1 break-words text-ink-muted">
            Pesanan #{bill.rentalId} · {bill.itemName} · sejak {formatDateTime(bill.createdAt)}
          </p>
        </div>
        <span className="font-mono text-2xl font-bold text-ink">{formatRupiah(bill.amount)}</span>
      </div>
      <p className="text-ink">Sebelum lunas, Anda tidak bisa mengajukan sewa baru.</p>
      <Button disabled={payingId !== null} onClick={() => pay(bill)}>
        {payingId === bill.id ? "Membuka halaman pembayaran..." : `Bayar ${formatRupiah(bill.amount)}`}
        <ArrowUpRight className="size-3.5" />
      </Button>
    </Card>
  ));
}
