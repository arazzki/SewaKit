import { formatRupiah } from "@/lib/format";
import type { DailyIncome } from "@/lib/owner";

export default function WeeklyIncome({ week }: { week: DailyIncome[] }) {
  const highest = Math.max(...week.map((day) => day.amount));
  const total = week.reduce((sum, day) => sum + day.amount, 0);

  return (
    <aside className="rounded-2xl border border-hairline bg-surface p-6 lg:col-span-5">
      <h2 className="text-base font-bold text-ink">Pendapatan 7 Hari Terakhir</h2>
      <p className="mt-0.5 font-mono text-sm font-semibold text-forest">{formatRupiah(total)}</p>

      <ul className="mt-6 flex h-44 items-end justify-between gap-2">
        {week.map((day) => (
          <li
            key={day.date}
            title={`${day.label}: ${formatRupiah(day.amount)}`}
            className="flex h-full flex-1 flex-col items-center justify-end gap-1.5 font-mono text-xs text-ink-subtle"
          >
            {day.amount > 0 && <span>{Math.round(day.amount / 1000)}rb</span>}
            <div
              style={{ height: day.amount > 0 ? `${Math.max(6, (day.amount / highest) * 70)}%` : 2 }}
              className={`w-full max-w-[28px] rounded-t-md ${day.amount > 0 ? "bg-ink" : "bg-surface-strong"}`}
            />
            <span>{day.label}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
