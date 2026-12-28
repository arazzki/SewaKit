import type { ChecklistRecord, ItemCondition, RentalComponent } from "@/data/dummyHandovers";
import { ConditionBadge } from "./Badges";

const SEVERITY: Record<ItemCondition, number> = { BAIK: 0, RUSAK: 1, HILANG: 2 };

/**
 * Tabel kondisi setiap komponen saat diambil dan (jika ada) saat dikembalikan.
 * Baris yang kondisinya memburuk ditandai, karena itulah dasar perhitungan denda.
 */
export default function ChecklistComparison({
  components,
  pickup,
  returned,
}: {
  components: RentalComponent[];
  pickup?: Pick<ChecklistRecord, "entries">;
  returned?: Pick<ChecklistRecord, "entries">;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-hairline bg-surface">
      <table className="w-full text-left text-sm">
        <thead className="bg-canvas text-xs text-ink-muted">
          <tr>
            <th className="px-4 py-2.5 font-medium">Komponen</th>
            <th className="px-4 py-2.5 font-medium">Saat diambil</th>
            {returned && <th className="px-4 py-2.5 font-medium">Saat dikembalikan</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-muted">
          {components.map((component) => {
            const before = pickup?.entries.find((entry) => entry.componentId === component.id);
            const after = returned?.entries.find((entry) => entry.componentId === component.id);
            const worsened =
              before !== undefined && after !== undefined && SEVERITY[after.condition] > SEVERITY[before.condition];

            return (
              <tr key={component.id} className={worsened ? "bg-danger-subtle" : undefined}>
                <td className="px-4 py-3 align-top font-medium text-ink">
                  {component.name}
                  {worsened && <span className="mt-1 block text-xs font-semibold text-danger">Kondisi berubah</span>}
                </td>
                <td className="px-4 py-3 align-top">
                  {before ? (
                    <>
                      <ConditionBadge condition={before.condition} />
                      {before.note && <p className="mt-1 text-xs text-ink-muted">{before.note}</p>}
                    </>
                  ) : (
                    <span className="text-xs text-ink-subtle">Belum diisi</span>
                  )}
                </td>
                {returned && (
                  <td className="px-4 py-3 align-top">
                    {after ? (
                      <>
                        <ConditionBadge condition={after.condition} />
                        {after.note && <p className="mt-1 text-xs text-ink-muted">{after.note}</p>}
                      </>
                    ) : (
                      <span className="text-xs text-ink-subtle">Belum diisi</span>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Jumlah komponen yang kondisinya memburuk antara pengambilan dan pengembalian. */
export function countWorsened(pickup?: ChecklistRecord, returned?: ChecklistRecord): number {
  if (!pickup || !returned) return 0;
  return returned.entries.filter((after) => {
    const before = pickup.entries.find((entry) => entry.componentId === after.componentId);
    return before !== undefined && SEVERITY[after.condition] > SEVERITY[before.condition];
  }).length;
}
