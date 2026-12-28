import Button from "@/components/ui/button";

/** Tombol pindah halaman. Tidak tampil kalau hanya ada satu halaman. */
export default function Pagination({
  current,
  last,
  onChange,
}: {
  current: number;
  last: number;
  onChange: (page: number) => void;
}) {
  if (last <= 1) return null;

  return (
    <div className="flex items-center justify-center gap-3 text-xs text-ink-muted">
      <Button variant="outline" size="sm" disabled={current <= 1} onClick={() => onChange(current - 1)}>
        Sebelumnya
      </Button>
      <span>
        Halaman {current} dari {last}
      </span>
      <Button variant="outline" size="sm" disabled={current >= last} onClick={() => onChange(current + 1)}>
        Berikutnya
      </Button>
    </div>
  );
}
