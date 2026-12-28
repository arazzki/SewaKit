"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import Input from "@/components/ui/input";
import { toApiError } from "@/lib/api";
import { fetchBankAccount, saveBankAccount, type BankAccount } from "@/lib/owner";

const BANKS = ["BCA", "Mandiri", "BNI", "BRI", "BSI", "CIMB Niaga", "Bank Jago", "SeaBank"];

const EMPTY: BankAccount = { bankName: "", accountNumber: "", accountName: "" };

const LABEL = "mb-1.5 block text-xs font-medium text-ink";

/** Rekening tujuan penarikan dana. Bisa diisi walaupun saldo masih kosong. */
export default function BankAccountCard() {
  const [account, setAccount] = useState(EMPTY);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let isStale = false;
    fetchBankAccount()
      .then((saved) => {
        if (isStale) return;
        setAccount(saved ?? EMPTY);
        setLoadError(null);
        setIsLoading(false);
      })
      .catch((e: unknown) => {
        if (!isStale) setLoadError(toApiError(e).message);
      });
    return () => {
      isStale = true;
    };
  }, [reloadKey]);

  // Kartu ini baru muncul setelah sesi siap, jadi browser tidak sempat melompat ke #rekening sendiri.
  useEffect(() => {
    if (window.location.hash === "#rekening") {
      document.getElementById("rekening")?.scrollIntoView();
    }
  }, []);

  const retry = () => {
    setLoadError(null);
    setReloadKey((key) => key + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      setAccount(await saveBankAccount(account));
      toast.success("Rekening tersimpan.");
    } catch (error) {
      toast.error(toApiError(error).message);
    }
    setIsSaving(false);
  };

  return (
    <Card id="rekening" className="scroll-mt-28 p-6">
      <h3 className="text-base font-bold text-ink">Rekening Saya</h3>
      <p className="mb-4 mt-1 text-xs text-ink-muted">
        Tujuan transfer saat Anda menarik pendapatan sewa. Hanya Anda dan Admin yang bisa melihatnya.
      </p>

      {loadError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-xs text-danger">
          <span>{loadError}</span>
          <Button variant="outline" size="sm" onClick={retry}>
            Coba lagi
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <fieldset disabled={isLoading || isSaving} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label htmlFor="bank" className={LABEL}>
                  Bank
                </label>
                <select
                  id="bank"
                  required
                  value={account.bankName}
                  onChange={(e) => setAccount({ ...account, bankName: e.target.value })}
                  className="h-10 w-full rounded-xl border border-hairline bg-canvas px-3.5 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
                >
                  <option value="" disabled>
                    Pilih bank
                  </option>
                  {[...new Set([...BANKS, account.bankName])].filter(Boolean).map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="account-number" className={LABEL}>
                  Nomor rekening
                </label>
                <Input
                  id="account-number"
                  required
                  inputMode="numeric"
                  pattern="[0-9]{5,30}"
                  title="5 sampai 30 angka, tanpa spasi"
                  placeholder="1234567890"
                  value={account.accountNumber}
                  onChange={(e) => setAccount({ ...account, accountNumber: e.target.value })}
                  className="bg-canvas font-mono focus:bg-surface"
                />
              </div>
              <div>
                <label htmlFor="account-name" className={LABEL}>
                  Nama pemilik rekening
                </label>
                <Input
                  id="account-name"
                  required
                  maxLength={150}
                  placeholder="Sesuai buku tabungan"
                  value={account.accountName}
                  onChange={(e) => setAccount({ ...account, accountName: e.target.value })}
                  className="bg-canvas focus:bg-surface"
                />
              </div>
            </div>
            <Button type="submit">{isSaving ? "Menyimpan..." : "Simpan Rekening"}</Button>
          </fieldset>
        </form>
      )}
    </Card>
  );
}
