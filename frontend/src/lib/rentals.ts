import type { Reputation } from "@/components/UserRating";
import { api, BASE_URL } from "@/lib/api";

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
  | "BATAL_NO_SHOW"
  | "LAPORAN_NO_SHOW";

export type RentalParty = "RENTER" | "OWNER";

interface RentalContact {
  name: string;
  email: string;
  /** Null kalau pengguna belum mengisi nomor. */
  phone: string | null;
}

export interface CodProposal {
  by: RentalParty;
  location: string;
  codAt: string;
  note: string | null;
}

export interface Rental {
  id: number;
  itemId: number;
  itemName: string;
  ownerId: number;
  ownerName: string;
  ownerRating: Reputation;
  renterId: number;
  renterName: string;
  renterRating: Reputation;
  viewerRole: RentalParty;
  startDate: string;
  endDate: string;
  totalDays: number;
  rentalCost: number;
  depositAmount: number;
  /** Denda terbesar untuk sewa ini. */
  fineLimit: number;
  codLocation: string;
  codAt: string;
  /** Usulan titik COD yang belum dijawab. */
  codProposal: CodProposal | null;
  /** Sewa sudah lunas dan titik COD-nya masih bisa diubah. */
  canChangeCod: boolean;
  purposeNote: string;
  status: RentalStatus;
  holdExpiresAt: string;
  paymentExpiresAt: string | null;
  paidAt: string | null;
  rejectReason: string | null;
  cancelledBy: RentalParty | "SYSTEM" | null;
  cancelReason: string | null;
  noShowParty: RentalParty | null;
  /** Batas membantah laporan tidak hadir. */
  noShowDeadlineAt: string | null;
  /** Terisi berarti Admin yang memutuskan. */
  noShowDisputedAt: string | null;
  noShowObjection: string | null;
  noShowResolutionNote: string | null;
  hasNoShowPhoto: boolean;
  refundAmount: number | null;
  ownerCompensation: number | null;
  createdAt: string;
  contact: { owner: RentalContact; renter: RentalContact } | null;
}

export interface RentalPage {
  data: Rental[];
  meta: { current_page: number; last_page: number; total: number };
}

/** Rentang tanggal yang semua unitnya terpakai. */
export interface BookedSlot {
  startDate: string;
  endDate: string;
  status: "booked" | "hold";
}

/** Bagian dari API katalog (fitur 5) yang dipakai form sewa. `id` adalah slug. */
export interface RentableItem {
  id: string;
  sku: string;
  name: string;
  pricePerDay: number;
  deposit: number;
  /** Batas denda. Hanya ada kalau barangnya tanpa deposit. */
  itemValue: number | null;
  ownerName: string;
  ownerProdi: string | null;
  codLocation: string;
  unitsAvailable: number;
}

export interface Settlement {
  refundAmount: number;
  ownerCompensation: number;
}

export interface NewRental {
  /** Slug barang. */
  item: string;
  start_date: string;
  end_date: string;
  cod_time: string;
  cod_location: string;
  purpose_note: string;
  /** Batas denda yang disetujui penyewa. Hanya untuk barang tanpa deposit. */
  agreed_fine_limit: number | null;
}

/** Batas lama sewa. Batas sebenarnya dicek server. */
export const MAX_RENTAL_DAYS = 14;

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

export async function fetchRentableItems(): Promise<RentableItem[]> {
  const items: RentableItem[] = [];
  let page = 1;
  let lastPage = 1;
  do {
    const result = await api<{ data: RentableItem[]; meta: { last_page: number } }>(
      `/catalog/items?sort=name&per_page=48&page=${page}`,
    );
    items.push(...result.data);
    lastPage = result.meta.last_page;
    page += 1;
  } while (page <= lastPage);
  return items;
}

export async function fetchBookedSlots(itemId: string): Promise<BookedSlot[]> {
  return (
    await api<{ data: BookedSlot[] }>(`/rentals/availability?item=${encodeURIComponent(itemId)}`)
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

export const proposeCod = (
  id: number,
  proposal: { cod_location: string; cod_time: string; note: string },
) => post(`/rentals/${id}/cod-proposal`, proposal);

/** Usulan yang dibaca ikut dikirim, supaya server menolak kalau usulannya sudah diganti. */
const answerCod = (answer: "accept" | "decline") => (id: number, seen: CodProposal) =>
  post(`/rentals/${id}/cod-proposal/${answer}`, { cod_location: seen.location, cod_at: seen.codAt });

export const acceptCod = answerCod("accept");
export const declineCod = answerCod("decline");

export function reportNoShow(id: number, photo: File, notes: string) {
  const body = new FormData();
  body.set("photo", photo);
  body.set("notes", notes);
  return post(`/rentals/${id}/no-show`, body);
}

export const objectNoShow = (id: number, reason: string) =>
  post(`/rentals/${id}/no-show/objection`, { reason });

/** Foto privat; tampilkan lewat PrivatePhoto. */
export const noShowPhotoUrl = (id: number) => `${BASE_URL}/rentals/${id}/no-show/photo`;

/** Batas waktu yang sedang berjalan untuk sewa ini, kalau ada. */
export function activeDeadline(rental: Rental): string | null {
  if (rental.status === "MENUNGGU_PERSETUJUAN") return rental.holdExpiresAt;
  if (rental.status === "DISETUJUI_MENUNGGU_BAYAR") return rental.paymentExpiresAt;
  if (rental.status === "LAPORAN_NO_SHOW" && !rental.noShowDisputedAt) return rental.noShowDeadlineAt;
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

const JAKARTA_TIME = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
});

/** Jam kampus (WIB) dalam format JJ:MM, untuk input jam. */
export const formatTime = (iso: string) => JAKARTA_TIME.format(new Date(iso));

/** Tanggal kampus (WIB) dalam format YYYY-MM-DD, digeser sekian hari dari sekarang. */
export function jakartaDate(offsetDays = 0): string {
  return JAKARTA_DATE.format(new Date(Date.now() + offsetDays * 86_400_000));
}

export function formatDateTime(iso: string): string {
  return `${JAKARTA_DATE_TIME.format(new Date(iso))} WIB`;
}
