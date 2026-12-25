"use client";

import { useState } from "react";
import { Camera, X } from "lucide-react";
import { toast } from "sonner";
import Button from "@/components/ui/button";
import type { AdminCategory } from "@/lib/admin";
import { toApiError } from "@/lib/api";
import { ITEM_COD_LOCATIONS } from "@/lib/catalog";
import { ITEM_CONDITIONS, MAX_ITEM_PHOTO_BYTES, saveItem, type OwnerItem } from "@/lib/owner";

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

const FIELD =
  "h-10 w-full rounded-xl border border-hairline bg-surface-subtle px-3.5 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none";
const LABEL = "mb-1.5 block text-xs font-medium text-ink-muted";

export default function ItemForm({
  item,
  categories,
  onSaved,
  onCancel,
}: {
  /** Null saat menambah barang baru. */
  item: OwnerItem | null;
  categories: AdminCategory[];
  onSaved: (item: OwnerItem) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState({
    name: item?.name ?? "",
    categoryId: item ? String(item.categoryId) : "",
    price: item ? String(item.pricePerDay) : "",
    deposit: item ? String(item.deposit) : "",
    units: item ? String(item.unitsAvailable) : "1",
    codLocation: item?.codLocation ?? ITEM_COD_LOCATIONS[0],
    condition: item?.condition ?? "Baik",
    description: item?.description ?? "",
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const bind = (key: keyof typeof draft) => ({
    id: `item-${key}`,
    value: draft[key],
    required: true,
    onChange: (
      e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
    ) => setDraft((prev) => ({ ...prev, [key]: e.target.value })),
  });

  // Titik COD lama yang tidak ada di daftar tetap bisa dipertahankan.
  const locations = [...new Set([...ITEM_COD_LOCATIONS, draft.codLocation])];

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
          deposit: Number(draft.deposit),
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
    <form onSubmit={handleSubmit} className="rounded-2xl border border-ink bg-surface p-6 shadow-sm">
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
            placeholder="Contoh: Logic Analyzer 8-Channel 24MHz + Klip Uji"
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
          <label htmlFor="item-deposit" className={LABEL}>
            Deposit (Rp)
          </label>
          <input {...bind("deposit")} type="number" min={0} max={100_000_000} placeholder="100000" className={`${FIELD} font-mono`} />
        </div>
        <div>
          <label htmlFor="item-units" className={LABEL}>
            Jumlah unit
          </label>
          <input {...bind("units")} type="number" min={0} max={999} className={`${FIELD} font-mono`} />
        </div>
        <div className="md:col-span-2">
          <label htmlFor="item-codLocation" className={LABEL}>
            Titik COD
          </label>
          <select {...bind("codLocation")} className={FIELD}>
            {locations.map((location) => (
              <option key={location}>{location}</option>
            ))}
          </select>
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
