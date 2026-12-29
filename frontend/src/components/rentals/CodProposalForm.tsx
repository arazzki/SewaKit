"use client";

import { useState } from "react";
import { toast } from "sonner";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { toApiError } from "@/lib/api";
import { formatTime, proposeCod, type Rental } from "@/lib/rentals";
import CodLocationField from "./CodLocationField";

/** Mengusulkan titik dan jam COD lain. Tanggalnya tetap tanggal mulai sewa. */
export default function CodProposalForm({
  rental,
  onDone,
  onCancel,
}: {
  rental: Rental;
  /** Juga dipanggil setelah gagal, karena status sewanya mungkin sudah berubah. */
  onDone: (isSent: boolean) => void;
  onCancel: () => void;
}) {
  const [location, setLocation] = useState(rental.codLocation);
  const [time, setTime] = useState(() => formatTime(rental.codAt));
  const [note, setNote] = useState("");
  const [isSending, setIsSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSending(true);
    let isSent = false;
    try {
      await proposeCod(rental.id, { cod_location: location, cod_time: time, note });
      toast.success("Usulan terkirim. Titik COD lama berlaku sampai disetujui.");
      isSent = true;
    } catch (error) {
      toast.error(toApiError(error).message);
    }
    setIsSending(false);
    onDone(isSent);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-xl border border-hairline bg-surface-subtle p-3.5"
    >
      <CodLocationField
        id={`cod-proposal-${rental.id}`}
        label="Titik COD yang diusulkan"
        value={location}
        onChange={setLocation}
        suggested={rental.codLocation}
      />
      <div>
        <label htmlFor={`cod-time-${rental.id}`} className="mb-1.5 block text-xs font-medium text-ink">
          Jam (WIB), tanggal {rental.startDate}
        </label>
        <Input
          id={`cod-time-${rental.id}`}
          type="time"
          required
          value={time}
          onChange={(e) => setTime(e.target.value)}
          className="font-mono"
        />
      </div>
      <div>
        <label htmlFor={`cod-note-${rental.id}`} className="mb-1.5 block text-xs font-medium text-ink">
          Pesan (opsional)
        </label>
        <Input
          id={`cod-note-${rental.id}`}
          type="text"
          maxLength={300}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Contoh: Saya ada kelas sampai jam 3"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={isSending}>
          {isSending ? "Mengirim..." : "Kirim Usulan"}
        </Button>
        <Button variant="outline" size="sm" disabled={isSending} onClick={onCancel}>
          Batal
        </Button>
      </div>
    </form>
  );
}
