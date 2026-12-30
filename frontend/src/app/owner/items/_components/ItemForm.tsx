"use client";

import { useState } from "react";
import { Camera, X } from "lucide-react";
import { toast } from "sonner";
import Button from "@/components/ui/button";
import type { AdminCategory } from "@/lib/admin";
import CodLocationField from "@/components/rentals/CodLocationField";
import { toApiError } from "@/lib/api";
import { COD_LABELS } from "@/lib/cod";
import { CHEAP_ITEM, depositPercent, maxDeposit } from "@/lib/fines";
import { formatRupiah } from "@/lib/format";
import { ITEM_CONDITIONS, MAX_ITEM_PHOTO_BYTES, saveItem, type OwnerItem } from "@/lib/owner";

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

const FIELD =
  "h-10 w-full rounded-xl border border-hairline bg-surface-subtle px-3.5 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none";
const LABEL = "mb-1.5 block text-xs font-medium text-ink-muted";

export default function ItemForm({
  item,
  categories,
  onEdited,
  onSaved,
  onCancel,
}: {
  /** Null saat menambah barang baru. */
  item: OwnerItem | null;
  categories: AdminCategory[];
  /** Dipanggil setiap isiannya berubah. */
  onEdited: () => void;
  onSaved: (item: OwnerItem) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState({
    name: item?.name ?? "",
    categoryId: item ? String(item.categoryId) : "",
    price: item ? String(item.pricePerDay) : "",
    // Null selama belum diisi sendiri: barang murah bawaannya tanpa deposit.
    deposit: item ? String(item.deposit) : null,
    itemValue: item?.itemValue ? String(item.itemValue) : "",
    units: item ? String(item.unitsAvailable) : "1",
    codLocation: item?.codLocation ?? COD_LABELS[0],
    condition: item?.condition ?? "Baik",
    description: item?.description ?? "",
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const itemValue = Number(draft.itemValue);
  const deposit = draft.deposit ?? (itemValue > 0 && itemValue <= CHEAP_ITEM ? "0" : "");
  const highestDeposit = maxDeposit(itemValue);

  const bind = (key: Exclude<keyof typeof draft, "deposit">) => ({
    id: `item-${key}`,
    value: draft[key],
    required: true,
    onChange: (
      e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
    ) => setDraft((prev) => ({ ...prev, [key]: e.target.value })),
  });

  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) {
      toast.error("Foto harus berupa JPG, PNG, atau WebP.");
    } else if (file.size > MAX_ITEM_PHOTO_BYTES) {
      toast.error("Ukuran foto maksimal 2 MB.");
    } else {
      setPhoto(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const saved = await saveItem(
        {
          category_id: Number(draft.categoryId),
          name: draft.name,
          description: draft.description,
          price_per_day: Number(draft.price),
          deposit: Number(deposit),
          item_value: itemValue,
          cod_location: draft.codLocation,
          condition: draft.condition,
          units_available: Number(draft.units),
        },
        photo,
        item?.id,
      );
      toast.success(item ? "Perubahan disimpan." : "Barang tampil di katalog.");
      onSaved(saved);
    } catch (error) {
      toast.error(toApiError(error).message);
      setIsSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      onChange={onEdited}
      className="rounded-2xl border border-ink bg-surface p-6 shadow-sm"
    >
      <div className="mb-5 flex items-center justify-between border-b border-surface-muted pb-3.5">
        <h2 className="text-base font-bold text-ink">{item ? "Ubah Barang" : "Tambah Barang"}</h2>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Tutup form"
          className="rounded-lg p-1.5 text-ink-subtle hover:bg-canvas hover:text-ink"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="md:col-span-2">
          <label htmlFor="item-name" className={LABEL}>
            Nama barang atau paket
          </label>
          <input
            {...bind("name")}
            maxLength={150}
            placeholder="Contoh: Logic Analyzer 8 Channel"
            className={FIELD}
          />
        </div>
        <div>
          <label htmlFor="item-categoryId" className={LABEL}>
            Kategori
          </label>
          <select {...bind("categoryId")} className={FIELD}>
            <option value="">Pilih kategori</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="item-price" className={LABEL}>
            Harga sewa per hari (Rp)
          </label>
          <input {...bind("price")} type="number" min={1000} max={10_000_000} placeholder="25000" className={`${FIELD} font-mono`} />
        </div>
        <div>
          <label htmlFor="item-itemValue" className={LABEL}>
            Perkiraan nilai barang (Rp)
          </label>
          <input {...bind("itemValue")} type="number" min={1000} max={100_000_000} placeholder="250000" className={`${FIELD} font-mono`} />
        </div>
        <div>
          <label htmlFor="item-deposit" className={LABEL}>
            Deposit (Rp)
          </label>
          <input
            id="item-deposit"
            type="number"
            required
            min={0}
            max={itemValue > 0 ? highestDeposit : undefined}
            value={deposit}
            onChange={(e) => setDraft((prev) => ({ ...prev, deposit: e.target.value }))}
            aria-describedby="item-deposit-hint"
            className={`${FIELD} font-mono`}
          />
        </div>
        <p id="item-deposit-hint" className="text-xs text-ink-muted md:col-span-3">
          {itemValue > 0 &&
            `Deposit maksimal ${formatRupiah(highestDeposit)}, yaitu ${depositPercent(itemValue)}% dari nilai barang. `}
          Tanpa deposit, denda telat, rusak, atau hilang ditagih ke penyewa setelah sewa selesai,
          maksimal sebesar nilai barang. Kalau tidak pernah dibayar, kerugiannya Anda tanggung.
        </p>
        <div>
          <label htmlFor="item-units" className={LABEL}>
            Jumlah unit
          </label>
          <input {...bind("units")} type="number" min={0} max={999} className={`${FIELD} font-mono`} />
        </div>
        <div className="md:col-span-2">
          <CodLocationField
            id="item-codLocation"
            label="Titik COD"
            value={draft.codLocation}
            onChange={(codLocation) => setDraft((prev) => ({ ...prev, codLocation }))}
            suggested={item?.codLocation}
            labelClassName={LABEL}
          />
        </div>
        <div>
          <label htmlFor="item-condition" className={LABEL}>
            Kondisi
          </label>
          <select {...bind("condition")} className={FIELD}>
            {ITEM_CONDITIONS.map((condition) => (
              <option key={condition}>{condition}</option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <label htmlFor="item-description" className={LABEL}>
            Spesifikasi dan kelengkapan
          </label>
          <textarea
            {...bind("description")}
            rows={3}
            maxLength={5000}
            placeholder="Contoh: 4 channel, termasuk 4 probe dan tas."
            className="w-full rounded-xl border border-hairline bg-surface-subtle px-3.5 py-2.5 text-xs text-ink focus:border-ink focus:bg-surface focus:outline-none"
          />
        </div>
        <div>
          <span className={LABEL}>Foto (opsional, maksimal 2 MB)</span>
          <label className="flex h-[68px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-hairline bg-surface-subtle px-3 text-xs font-medium text-ink-muted transition focus-within:border-ink hover:border-ink hover:text-ink">
            <Camera className="size-4 shrink-0 text-accent" />
            <span className="truncate">
              {photo?.name ?? (item?.imageUrl ? "Ganti foto" : "Unggah foto")}
            </span>
            <input type="file" accept={PHOTO_TYPES.join(",")} onChange={handlePhoto} className="sr-only" />
          </label>
        </div>
      </div>

      <div className="mt-5 flex items-center gap-2.5 border-t border-surface-muted pt-4">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Menyimpan..." : item ? "Simpan Perubahan" : "Simpan Barang"}
        </Button>
        <Button variant="outline" disabled={isSaving} onClick={onCancel}>
          Batal
        </Button>
      </div>
    </form>
  );
}
