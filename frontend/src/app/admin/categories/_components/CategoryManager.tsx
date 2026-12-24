"use client";

import { useEffect, useState } from "react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { RentalError, RentalLoading } from "@/components/rentals/RentalNotice";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import DataTable, { type DataTableColumn } from "@/components/ui/data-table";
import Input from "@/components/ui/input";
import {
  createCategory,
  deleteCategory,
  fetchCategories,
  renameCategory,
  type AdminCategory,
} from "@/lib/admin";
import { toApiError, type ApiError } from "@/lib/api";

const NAME_MAX = 100;

const byName = (a: AdminCategory, b: AdminCategory) => a.name.localeCompare(b.name, "id");

export default function CategoryManager() {
  const [categories, setCategories] = useState<AdminCategory[] | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    let isStale = false;
    fetchCategories()
      .then((result) => {
        if (isStale) return;
        setCategories(result);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!isStale) setError(toApiError(e));
      });
    return () => {
      isStale = true;
    };
  }, [reloadKey]);

  /** Jalankan satu perubahan; daftar hanya berubah setelah server menerima. */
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

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    void run(async () => {
      const created = await createCategory(name);
      setCategories((prev) => [...(prev ?? []), created].sort(byName));
      setNewName("");
    }, "Kategori ditambahkan.");
  };

  const handleRename = (category: AdminCategory) => {
    const name = editing?.name.trim();
    if (!name) return;
    void run(async () => {
      const updated = await renameCategory(category.slug, name);
      setCategories((prev) =>
        (prev ?? []).map((c) => (c.id === updated.id ? updated : c)).sort(byName),
      );
      setEditing(null);
    }, "Nama kategori diperbarui.");
  };

  const handleDelete = (category: AdminCategory) =>
    void run(async () => {
      await deleteCategory(category.slug);
      setCategories((prev) => (prev ?? []).filter((c) => c.id !== category.id));
      setConfirmingId(null);
    }, "Kategori dihapus.");

  if (error) {
    return (
      <RentalError
        error={error}
        redirect="/admin/categories"
        onRetry={() => setReloadKey((key) => key + 1)}
      />
    );
  }
  if (!categories) return <RentalLoading />;

  const columns: DataTableColumn<AdminCategory>[] = [
    {
      key: "name",
      header: "Nama Kategori",
      render: (cat) =>
        editing?.id === cat.id ? (
          <Input
            autoFocus
            aria-label={`Nama baru untuk ${cat.name}`}
            maxLength={NAME_MAX}
            value={editing.name}
            onChange={(e) => setEditing({ id: cat.id, name: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !isBusy) handleRename(cat);
              if (e.key === "Escape") setEditing(null);
            }}
            className="min-w-56"
          />
        ) : (
          <span className="text-sm font-bold text-ink">{cat.name}</span>
        ),
    },
    {
      key: "slug",
      header: "Slug",
      render: (cat) => (
        <span className="rounded-md bg-surface-muted px-2.5 py-1 font-mono text-ink-muted">
          /{cat.slug}
        </span>
      ),
    },
    {
      key: "items",
      header: "Barang Terdaftar",
      render: (cat) => (
        <span className="font-mono font-semibold">{cat.items_count} barang</span>
      ),
    },
    {
      key: "actions",
      header: "Tindakan",
      align: "right",
      render: (cat) => {
        if (editing?.id === cat.id) {
          return (
            <div className="flex justify-end gap-2">
              <Button size="xs" disabled={isBusy || !editing.name.trim()} onClick={() => handleRename(cat)}>
                <Check className="size-3.5" />
                Simpan
              </Button>
              <Button size="xs" variant="outline" disabled={isBusy} onClick={() => setEditing(null)}>
                <X className="size-3.5" />
                Batal
              </Button>
            </div>
          );
        }
        if (confirmingId === cat.id) {
          return (
            <div className="flex justify-end gap-2">
              <Button size="xs" variant="danger-solid" disabled={isBusy} onClick={() => handleDelete(cat)}>
                Ya, hapus
              </Button>
              <Button size="xs" variant="outline" disabled={isBusy} onClick={() => setConfirmingId(null)}>
                Batal
              </Button>
            </div>
          );
        }
        return (
          <div className="flex justify-end gap-2">
            <Button
              size="xs"
              variant="outline"
              disabled={isBusy}
              onClick={() => {
                setConfirmingId(null);
                setEditing({ id: cat.id, name: cat.name });
              }}
            >
              <Pencil className="size-3.5" />
              Ubah
            </Button>
            <Button
              size="xs"
              variant="danger"
              disabled={isBusy || cat.items_count > 0}
              onClick={() => {
                setEditing(null);
                setConfirmingId(cat.id);
              }}
            >
              <Trash2 className="size-3.5" />
              Hapus
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <>
      <Card className="p-5">
        <form onSubmit={handleAdd} className="flex flex-col gap-3 sm:flex-row">
          <Input
            required
            aria-label="Nama kategori baru"
            maxLength={NAME_MAX}
            placeholder="Nama kategori baru, contoh: Instrumen Jaringan"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="flex-1 bg-canvas focus:bg-surface"
          />
          <Button type="submit" disabled={isBusy} className="shrink-0">
            <Plus className="size-4" />
            Tambah Kategori
          </Button>
        </form>
      </Card>

      <DataTable
        columns={columns}
        data={categories}
        rowKey={(cat) => cat.id}
        emptyTitle="Belum ada kategori"
        emptyDescription="Tambahkan kategori pertama lewat form di atas."
        footer="Kategori yang masih punya barang tidak bisa dihapus."
      />
    </>
  );
}
