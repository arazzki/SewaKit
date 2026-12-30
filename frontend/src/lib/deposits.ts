import type { HandoverStatus, ItemCondition } from "@/data/dummyHandovers";
import { api } from "@/lib/api";
import type { FineBillStatus } from "@/lib/fines";

interface Checklist {
  entries: { componentId: string; condition: ItemCondition; note: string }[];
  generalNote: string;
  /** Foto bukti bersifat privat; ambil lewat komponen PrivatePhoto. */
  photos: { id: number; name: string; url: string }[];
}

/** Serah terima (fitur 6) beserta denda dan depositnya (fitur 10). */
export interface Handover {
  id: number;
  rentalId: number;
  itemName: string;
  /** Null untuk Admin. */
  myRole: "PENYEWA" | "PEMILIK" | null;
  renterName: string;
  ownerName: string;
  startDate: string;
  endDate: string;
  depositAmount: number;
  /** Denda terbesar untuk sewa ini. */
  fineLimit: number;
  components: { id: string; name: string }[];
  status: HandoverStatus;
  pickupChecklist: Checklist | null;
  returnChecklist: Checklist | null;
  returnLateDays: number | null;
  /** Denda hitungan sistem, sebelum dibatasi fineLimit. Null sebelum barang dikembalikan. */
  lateFine: number | null;
  damageFine: number | null;
  /** Denda yang berlaku: hitungan sistem, atau keputusan Admin setelah sengketa. */
  fineAmount: number | null;
  depositRefund: number | null;
  /** Hanya ada untuk sewa tanpa deposit yang berakhir dengan denda. */
  fineBill: { id: number; amount: number; status: FineBillStatus; waiveReason: string | null } | null;
  disputeReason: string | null;
  returnClaimedAt: string | null;
  returnClaimDeniedAt: string | null;
  confirmDeadlineAt: string | null;
  resolutionNote: string | null;
}

export interface DisputePage {
  data: Handover[];
  meta: { current_page: number; last_page: number };
}

export async function fetchHandovers(): Promise<Handover[]> {
  return (await api<{ data: Handover[] }>("/handovers")).data;
}

export const fetchDisputes = (page = 1) =>
  api<DisputePage>(`/admin/disputes?page=${page}`);

async function post(path: string, body?: object): Promise<Handover> {
  return (await api<{ data: Handover }>(path, { method: "POST", body })).data;
}

export const confirmReturn = (id: number) => post(`/handovers/${id}/return/confirm`);
export const disputeReturn = (id: number, reason: string) =>
  post(`/handovers/${id}/return/dispute`, { reason });
export const resolveDispute = (id: number, fineAmount: number, note: string) =>
  post(`/admin/disputes/${id}/resolve`, { fine_amount: fineAmount, note });
