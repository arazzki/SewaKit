import { DUMMY_ITEMS } from "@/data/dummyItems";
import { api } from "@/lib/api";

export type RentalStatus =
  | "MENUNGGU_PERSETUJUAN"
  | "DISETUJUI_MENUNGGU_BAYAR"
  | "SIAP_COD"
  | "DITOLAK"
  | "DISEWA"
  | "MENUNGGU_KONFIRMASI_PENGEMBALIAN"
  | "SELESAI"
  | "SENGKETA"
  | "DIBATALKAN_MANUAL"
  | "BATAL_OTOMATIS_SISTEM"
  | "BATAL_NO_SHOW";

export type RentalParty = "RENTER" | "OWNER";

interface RentalContact {
  name: string;
  email: string;
  /** Kosong sampai data akun (fitur 1) menyimpan nomor telepon. */
  phone: string | null;
}

export interface Rental {
  id: number;
  itemId: number;
  itemName: string;
  ownerName: string;
  renterName: string;
  viewerRole: RentalParty;
  startDate: string;
  endDate: string;
  totalDays: number;
  rentalCost: number;
  depositAmount: number;
  codLocation: string;
  codAt: string;
  purposeNote: string;
  status: RentalStatus;
  holdExpiresAt: string;
  paymentExpiresAt: string | null;
  paidAt: string | null;
  rejectReason: string | null;
  cancelledBy: RentalParty | "SYSTEM" | null;
  cancelReason: string | null;
  noShowParty: RentalParty | null;
  refundAmount: number | null;
  ownerCompensation: number | null;
  createdAt: string;
  contact: { owner: RentalContact; renter: RentalContact } | null;
}

export interface RentalPage {
  data: Rental[];
  meta: { current_page: number; last_page: number; total: number };
}

export interface BookedSlot {
  startDate: string;
  endDate: string;
  status: RentalStatus;
}

export interface Settlement {
  refundAmount: number;
  ownerCompensation: number;
}

export interface NewRental {
  item_id: number;
  start_date: string;
  end_date: string;
  cod_time: string;
  cod_location: string;
  purpose_note: string;
}

/**
 * SEMENTARA: barang masih data contoh. ID-nya mengikuti urutan DUMMY_ITEMS dan harus sama
 * dengan DummyItemDirectory di backend. Ganti dengan API barang (fitur 3).
 */
export const RENTABLE_ITEMS = DUMMY_ITEMS.map((item, index) => ({
  ...item,
  slug: item.id,
  id: index + 1,
}));

export const COD_LOCATIONS = [
  "Lobi Gedung TULT (Telkom University Landmark Tower)",
  "Perpustakaan Open Library (Gedung Manterawu Lt. 5)",
  "Selasar Gedung Kuliah Umum (GKU / Tokong Nanas)",
  "Student Center / Area Sekre UKM",
];

/** Lama menunggu di titik COD sebelum boleh melapor. Batas sebenarnya dicek server. */
export const NO_SHOW_WAIT_MINUTES = 30;

export function fetchRentals(
  role: RentalParty,
  statuses: readonly RentalStatus[] = [],
  page = 1,
): Promise<RentalPage> {
  const query = new URLSearchParams({
    role: role.toLowerCase(),
    page: String(page),
  });
  statuses.forEach((status) => query.append("status[]", status));
  return api<RentalPage>(`/rentals?${query}`);
}

export async function fetchRental(id: string): Promise<Rental> {
  return (await api<{ data: Rental }>(`/rentals/${encodeURIComponent(id)}`)).data;
}

export async function fetchBookedSlots(itemId: number): Promise<BookedSlot[]> {
  return (
    await api<{ data: BookedSlot[] }>(`/rentals/availability?item_id=${itemId}`)
  ).data;
}

export async function fetchCancellationPreview(id: number): Promise<Settlement> {
  return (
    await api<{ data: Settlement }>(`/rentals/${id}/cancellation-preview`)
  ).data;
}

async function post(path: string, body?: FormData | object): Promise<Rental> {
  return (await api<{ data: Rental }>(path, { method: "POST", body })).data;
}

export const createRental = (rental: NewRental) => post("/rentals", rental);
export const approveRental = (id: number) => post(`/rentals/${id}/approve`);
export const rejectRental = (id: number, reason: string) =>
  post(`/rentals/${id}/reject`, { reason });
export const cancelRental = (id: number, reason: string) =>
  post(`/rentals/${id}/cancel`, { reason });

export function reportNoShow(id: number, photo: File, notes: string) {
  const body = new FormData();
  body.set("photo", photo);
  body.set("notes", notes);
  return post(`/rentals/${id}/no-show`, body);
}

/** Batas waktu yang sedang berjalan untuk sewa ini, kalau ada. */
export function activeDeadline(rental: Rental): string | null {
  if (rental.status === "MENUNGGU_PERSETUJUAN") return rental.holdExpiresAt;
  if (rental.status === "DISETUJUI_MENUNGGU_BAYAR") return rental.paymentExpiresAt;
  return null;
}

const JAKARTA_DATE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const JAKARTA_DATE_TIME = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Tanggal kampus (WIB) dalam format YYYY-MM-DD, digeser sekian hari dari sekarang. */
export function jakartaDate(offsetDays = 0): string {
  return JAKARTA_DATE.format(new Date(Date.now() + offsetDays * 86_400_000));
}

export function formatDateTime(iso: string): string {
  return `${JAKARTA_DATE_TIME.format(new Date(iso))} WIB`;
}
