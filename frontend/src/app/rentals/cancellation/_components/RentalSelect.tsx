import { formatDateTime, type Rental } from "@/lib/rentals";

export default function RentalSelect({
  id,
  label,
  rentals,
  value,
  onChange,
}: {
  id: string;
  label: string;
  rentals: Rental[];
  value: number;
  onChange: (id: number) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-ink-muted">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full rounded-xl border border-hairline bg-surface-subtle px-4 py-3 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
      >
        {rentals.map((rental) => (
          <option key={rental.id} value={rental.id}>
            #{rental.id} {rental.itemName} - {rental.viewerRole === "OWNER" ? "barang saya" : "saya sewa"}, COD{" "}
            {formatDateTime(rental.codAt)}
          </option>
        ))}
      </select>
    </div>
  );
}
