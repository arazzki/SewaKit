import { api } from "@/lib/api";

/** Dikirim halaman notifikasi supaya titik merah di navbar ikut berubah tanpa memuat ulang. */
export const UNREAD_CHANGED = "sewakit:unread-changed";

export async function fetchUnreadCount(): Promise<number> {
  const result = await api<{ unreadCount: number }>("/notifications/unread-count");
  return result.unreadCount;
}

export function announceUnread(count: number): void {
  window.dispatchEvent(new CustomEvent<number>(UNREAD_CHANGED, { detail: count }));
}
