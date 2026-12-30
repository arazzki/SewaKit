"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Layers, Package, Plus } from "lucide-react";
import { toast } from "sonner";
import ItemThumbnail from "@/app/catalog/_components/ItemThumbnail";
import { confirmAction } from "@/components/ConfirmDialog";
import { RentalError, RentalLoading } from "@/components/rentals/RentalNotice";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import DataTable, { type DataTableColumn } from "@/components/ui/data-table";
import SearchInput from "@/components/ui/search-input";
import { fetchCategories, type AdminCategory } from "@/lib/admin";
import { toApiError, type ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import { deleteItem, fetchOwnerItems, setItemActive, type OwnerItem } from "@/lib/owner";
import ItemForm from "./ItemForm";

function catalogStatus(item: OwnerItem) {
  if (!item.isActive) return "Nonaktif";
  return item.unitsAvailable > 0 ? "Tayang Aktif" : "Stok 0";
}

export default function ItemManager() {
  const [items, setItems] = useState<OwnerItem[] | null>(null);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [error, setError] = useState<ApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState("");
  /** "new" = form tambah barang. */
  const [editing, setEditing] = useState<OwnerItem | "new" | null>(null);
  const isFormEdited = useRef(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    let isStale = false;
    Promise.all([fetchOwnerItems(), fetchCategories()])
      .then(([ownItems, allCategories]) => {
        if (isStale) return;
        setItems(ownItems);
        setCategories(allCategories);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!isStale) setError(toApiError(e));
      });
    return () => {
      isStale = true;
    };
  }, [reloadKey]);

  if (error) {
    return (
      <RentalError
        error={error}
        redirect="/owner/items"
        onRetry={() => setReloadKey((key) => key + 1)}
      />
    );
  }
  if (!items) return <RentalLoading />;

  const replace = (saved: OwnerItem) =>
    setItems((prev) => (prev ?? []).map((item) => (item.id === saved.id ? saved : item)));

  const showForm = (target: OwnerItem | "new" | null) => {
    isFormEdited.current = false;
    setEditing(target);
  };

  /** Tutup atau ganti isi form. Isian yang belum disimpan ditanyakan dulu. */
  const switchForm = async (target: OwnerItem | null) => {
    const isSameItem = target !== null && editing !== "new" && editing?.id === target.id;
    if (
      !isSameItem &&
      isFormEdited.current &&
      !(await confirmAction({
        title: "Buang isian ini?",
        description: "Perubahan di form barang belum disimpan dan akan hilang.",
        confirmLabel: "Ya, buang",
        cancelLabel: "Lanjut isi",
        variant: "danger-solid",
      }))
    ) {
      return;
    }
    if (!isSameItem) showForm(target);
    if (target) window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaved = (saved: OwnerItem) => {
    if (editing === "new") setItems((prev) => [saved, ...(prev ?? [])]);
    else replace(saved);
    showForm(null);
  };

  /** Daftar hanya berubah setelah server menerima. */
  const run = async (action: () => Promise<void>, message: string) => {
    setIsBusy(true);
    try {
      await action();
      toast.success(message);
    } catch (e) {
      toast.error(toApiError(e).message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleToggle = (item: OwnerItem) =>
    void run(
      async () => replace(await setItemActive(item.id, !item.isActive)),
      item.isActive ? "Barang disembunyikan dari katalog." : "Barang tampil di katalog.",
    );

  const handleDelete = (item: OwnerItem) =>
    void run(async () => {
      setConfirmingId(null);
      await deleteItem(item.id);
      setItems((prev) => (prev ?? []).filter((other) => other.id !== item.id));
      if (editing !== "new" && editing?.id === item.id) showForm(null);
    }, "Barang dihapus.");

  const keyword = query.trim().toLowerCase();
  const visible = items.filter(
    (item) =>
      [item.name, item.sku, item.description].some((text) => text.toLowerCase().includes(keyword)) &&
      (categoryId === "" || item.categoryId === Number(categoryId)),
  );

  const stats = [
    { label: "Jenis barang", value: items.length, icon: Layers },
    {
      label: "Total unit",
      value: items.reduce((total, item) => total + item.unitsAvailable, 0),
      icon: Package,
    },
    {
      label: "Tayang di katalog",
      value: items.filter((item) => item.isActive && item.unitsAvailable > 0).length,
      icon: CheckCircle2,
    },
  ];

  const columns: DataTableColumn<OwnerItem>[] = [
    {
      key: "item",
      header: "Barang & SKU",
      render: (item) => (
        <div className="flex min-w-[210px] items-center gap-3">
          <ItemThumbnail
            key={item.imageUrl}
            name={item.name}
            category={item.category}
            imageUrl={item.imageUrl ?? undefined}
            size="sm"
            className="shrink-0 border border-hairline"
          />
          <div className="min-w-0">
            <span className="font-mono text-xs font-semibold text-ink-subtle">{item.sku}</span>
            <p className="text-xs font-bold text-ink">{item.name}</p>
          </div>
        </div>
      ),
    },
    {
      key: "category",
      header: "Kategori",
      render: (item) => <Badge variant="neutral">{item.categoryName}</Badge>,
    },
    {
      key: "price",
      header: "Tarif / Hari",
      align: "right",
      render: (item) => (
        <span className="font-mono font-bold text-ink">{formatRupiah(item.pricePerDay)}</span>
      ),
    },
    {
      key: "deposit",
      header: "Deposit",
      align: "right",
      render: (item) => (
        <span className="font-mono text-ink-muted">
          {item.deposit > 0 ? formatRupiah(item.deposit) : "Tanpa"}
        </span>
      ),
    },
    {
      key: "units",
      header: "Unit",
      align: "center",
      render: (item) => <span className="font-mono font-bold">{item.unitsAvailable}</span>,
    },
    {
      key: "status",
      header: "Status Katalog",
      render: (item) => (
        <Badge variant={item.isActive && item.unitsAvailable > 0 ? "available" : "rented"} dot>
          {catalogStatus(item)}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Tindakan",
      align: "right",
      render: (item) =>
        confirmingId === item.id ? (
          <div className="flex justify-end gap-2">
            <Button size="xs" variant="danger-solid" disabled={isBusy} onClick={() => handleDelete(item)}>
              Ya, hapus
            </Button>
            <Button size="xs" variant="outline" disabled={isBusy} onClick={() => setConfirmingId(null)}>
              Batal
            </Button>
          </div>
        ) : (
          <div className="flex justify-end gap-2">
            <Button size="xs" variant="outline" disabled={isBusy} onClick={() => handleToggle(item)}>
              {item.isActive ? "Nonaktifkan" : "Aktifkan"}
            </Button>
            <Button
              size="xs"
              variant="outline"
              disabled={isBusy}
              onClick={() => void switchForm(item)}
            >
              Ubah
            </Button>
            <Button size="xs" variant="danger" disabled={isBusy} onClick={() => setConfirmingId(item.id)}>
              Hapus
            </Button>
          </div>
        ),
    },
  ];

  return (
    <>
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {stats.map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="flex items-center justify-between gap-3 rounded-2xl border border-hairline bg-surface p-5"
          >
            <div>
              <span className="text-sm font-semibold text-ink-subtle">{label}</span>
              <p className="mt-1 font-mono text-4xl font-bold text-ink">{value}</p>
            </div>
            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-surface-muted bg-canvas text-ink">
              <Icon className="size-5.5" />
            </div>
          </div>
        ))}
      </section>

      {editing ? (
        <ItemForm
          key={editing === "new" ? "new" : editing.id}
          item={editing === "new" ? null : editing}
          categories={categories}
          onSaved={handleSaved}
          onEdited={() => {
            isFormEdited.current = true;
          }}
          onCancel={() => void switchForm(null)}
        />
      ) : (
        <Button onClick={() => showForm("new")}>
          <Plus className="size-4" />
          Tambah Barang
        </Button>
      )}

      <DataTable
        columns={columns}
        data={visible}
        rowKey={(item) => item.id}
        emptyTitle={items.length === 0 ? "Belum ada barang" : undefined}
        emptyDescription={
          items.length === 0 ? "Tambahkan barang pertama Anda untuk mulai menyewakan." : undefined
        }
        toolbar={
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="md:col-span-8">
              <SearchInput
                value={query}
                onChange={setQuery}
                placeholder="Cari SKU, nama, deskripsi"
              />
            </div>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              aria-label="Filter kategori barang"
              className="h-11 w-full rounded-xl border border-hairline bg-surface px-3.5 text-xs font-medium text-ink focus:border-ink focus:outline-none md:col-span-4"
            >
              <option value="">Semua kategori</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
        }
        footer={`Menampilkan ${visible.length} dari ${items.length} barang milik Anda.`}
      />
    </>
  );
}
