import React from "react";
import { cx } from "@/utils/cx";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: "left" | "right" | "center";
  className?: string;
  render: (row: T, index: number) => React.ReactNode;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  rowKey: (row: T, index: number) => string | number;
  emptyTitle?: string;
  emptyDescription?: string;
  toolbar?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  emptyTitle = "Tidak ada data yang cocok",
  emptyDescription = "Ubah kata kunci pencarian atau filter yang aktif.",
  toolbar,
  footer,
  className,
}: DataTableProps<T>) {
  return (
    <div
      className={cx(
        "glass-panel overflow-hidden rounded-2xl border",
        className,
      )}
    >
      {toolbar && (
        <div className="border-b border-ink/8 px-5 py-4">{toolbar}</div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-ink/8 bg-white/35 text-xs font-semibold text-ink-subtle backdrop-blur-md">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cx(
                    "px-5 py-3 font-semibold whitespace-nowrap",
                    col.align === "right" && "text-right",
                    col.align === "center" && "text-center",
                    col.className,
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-ink/8">
            {data.length > 0 ? (
              data.map((row, index) => (
                <tr
                  key={rowKey(row, index)}
                  className="transition-colors hover:bg-white/40"
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cx(
                        "px-5 py-3.5 align-middle text-xs text-ink",
                        col.align === "right" && "text-right",
                        col.align === "center" && "text-center",
                        col.className,
                      )}
                    >
                      {col.render(row, index)}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-5 py-12 text-center"
                >
                  <p className="text-sm font-semibold text-ink">
                    {emptyTitle}
                  </p>
                  <p className="mt-1 text-xs text-ink-subtle">
                    {emptyDescription}
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {footer && (
        <div className="border-t border-ink/8 bg-white/30 px-5 py-3 text-xs text-ink-subtle">
          {footer}
        </div>
      )}
    </div>
  );
}

export default DataTable;
