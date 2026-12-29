"use client";

import { useCallback, useEffect, useState } from "react";
import { Ban, Unlock } from "lucide-react";
import { toast } from "sonner";
import { RentalEmpty, RentalError, RentalLoading } from "@/components/rentals/RentalNotice";
import UserRating from "@/components/UserRating";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import Pagination from "@/components/ui/pagination";
import SearchInput from "@/components/ui/search-input";
import { blockUser, fetchUsers, unblockUser, type AdminUser } from "@/lib/admin";
import { toApiError } from "@/lib/api";
import { formatDateTime } from "@/lib/rentals";
import { useAdminQueue } from "../../_components/useAdminQueue";

/** Sama dengan batas di server. */
const MIN_REASON = 10;

function Actions({ user, onDone }: { user: AdminUser; onDone: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [isSending, setIsSending] = useState(false);

  const send = async (request: Promise<unknown>, message: string) => {
    setIsSending(true);
    try {
      await request;
      toast.success(message);
      setIsOpen(false);
      setReason("");
    } catch (error) {
      toast.error(toApiError(error).message);
    }
    setIsSending(false);
    onDone();
  };

  if (user.blockedAt) {
    return (
      <Button
        size="sm"
        variant="outline"
        disabled={isSending}
        onClick={() => send(unblockUser(user.id), `Blokir ${user.name} dibuka.`)}
      >
        <Unlock className="size-3.5" />
        {isSending ? "Membuka..." : "Buka Blokir"}
      </Button>
    );
  }

  if (!isOpen) {
    return (
      <Button size="sm" variant="danger" onClick={() => setIsOpen(true)}>
        <Ban className="size-3.5" />
        Blokir
      </Button>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void send(blockUser(user.id, reason), `${user.name} diblokir.`);
      }}
      className="space-y-3 border-t border-surface-muted pt-4 text-xs"
    >
      <p className="text-ink">
        {user.name} langsung keluar dan tidak bisa masuk lagi. Barangnya hilang dari katalog. Sewa yang
        barangnya belum diambil dibatalkan dan uangnya kembali penuh; yang sudah diambil tetap jalan.
      </p>
      {user.unpaidFines > 0 && (
        <p className="font-semibold text-danger">
          Akun ini masih punya {user.unpaidFines} tagihan denda. Selama diblokir, tagihannya tidak bisa
          dibayar.
        </p>
      )}
      <label htmlFor={`block-reason-${user.id}`} className="block font-semibold text-ink">
        Alasan, akan dibaca pengguna (minimal {MIN_REASON} karakter)
      </label>
      <textarea
        id={`block-reason-${user.id}`}
        autoFocus
        rows={2}
        required
        minLength={MIN_REASON}
        maxLength={500}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className="w-full rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-xs text-ink focus:border-ink focus:outline-none"
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="danger-solid" disabled={isSending}>
          <Ban className="size-3.5" />
          {isSending ? "Memblokir..." : "Ya, blokir"}
        </Button>
        <Button size="sm" variant="outline" disabled={isSending} onClick={() => setIsOpen(false)}>
          Batal
        </Button>
      </div>
    </form>
  );
}

function Results({ query, onlyBlocked }: { query: string; onlyBlocked: boolean }) {
  const fetchPage = useCallback(
    (page: number) => fetchUsers(query, onlyBlocked, page),
    [query, onlyBlocked],
  );
  const { result, error, setPage, reload } = useAdminQueue(fetchPage);

  if (error) return <RentalError error={error} redirect="/admin/users" onRetry={reload} />;
  if (!result) return <RentalLoading />;
  if (result.data.length === 0) {
    return <RentalEmpty title={onlyBlocked ? "Tidak ada akun yang diblokir" : "Pengguna tidak ditemukan"} />;
  }

  return (
    <>
      {result.data.map((user) => (
        <Card key={user.id} className="space-y-4 p-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="break-words text-base font-bold text-ink">{user.name}</h2>
              {user.blockedAt && <Badge variant="danger">Diblokir</Badge>}
            </div>
            <p className="mt-1 break-words text-xs text-ink-muted">
              {user.email} · {user.phone ?? "nomor belum diisi"}
              {user.nim && ` · NIM ${user.nim}`}
            </p>
            <UserRating userId={user.id} rating={user.rating} className="mt-1.5" />
            <p className="mt-1.5 text-xs text-ink-muted">
              {user.itemsCount} barang · {user.ongoingRentals} sewa berjalan
              {user.unpaidFines > 0 && ` · ${user.unpaidFines} denda belum lunas`}
            </p>
          </div>
          {user.blockedAt && (
            <p className="break-words text-xs text-danger">
              Diblokir {formatDateTime(user.blockedAt)}. Alasan: {user.blockedReason}
            </p>
          )}
          <Actions user={user} onDone={reload} />
        </Card>
      ))}
      <Pagination current={result.meta.current_page} last={result.meta.last_page} onChange={setPage} />
    </>
  );
}

/** Daftar mahasiswa untuk admin: cari, blokir, dan buka blokir. */
export default function UserList() {
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [onlyBlocked, setOnlyBlocked] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(input.trim()), 300);
    return () => clearTimeout(timer);
  }, [input]);

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex-1">
          <SearchInput
            value={input}
            onChange={setInput}
            aria-label="Cari pengguna"
            placeholder="Cari nama, email, atau NIM"
            maxLength={100}
            shortcut=""
          />
        </div>
        <label className="inline-flex cursor-pointer select-none items-center gap-2 text-xs font-medium text-ink">
          <input
            type="checkbox"
            checked={onlyBlocked}
            onChange={(e) => setOnlyBlocked(e.target.checked)}
            className="h-4 w-4 rounded border-hairline accent-ink"
          />
          <span>Hanya yang diblokir</span>
        </label>
      </div>
      {/* Pencarian baru mulai lagi dari halaman pertama. */}
      <Results key={`${onlyBlocked}|${query}`} query={query} onlyBlocked={onlyBlocked} />
    </>
  );
}
