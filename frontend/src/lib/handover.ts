/**
 * Akses API serah terima (Fitur 6: Serah Terima dan Pengembalian).
 * Endpoint ada di backend/routes/api.php, prefix /handovers. Semuanya butuh login.
 */
import { api, getToken, ApiError } from "@/lib/api";
import type {
  ChecklistEntry,
  ChecklistRecord,
  HandoverRental,
  HandoverStatus,
  ItemCondition,
} from "@/data/dummyHandovers";

const BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api"
).replace(/\/$/, "");

type ApiChecklist = {
  filledBy: "PENYEWA" | "PEMILIK";
  entries: { componentId: string; condition: ItemCondition; note: string }[];
  generalNote: string;
  photos: { id: number; name: string; url: string }[];
  filledAt: string | null;
};

export type ApiHandover = {
  id: number;
  rentalId: number;
  itemId: string | null;
  itemName: string;
  myRole: "PENYEWA" | "PEMILIK";
  renterName: string;
  renterNim: string | null;
  ownerName: string;
  ownerNim: string | null;
  startDate: string;
  endDate: string;
  codLocation: string;
  codTime: string | null;
  depositAmount: number;
  handoverCode: string | null;
  components: { id: string; name: string }[];
  status: HandoverStatus;
  pickupChecklist: ApiChecklist | null;
  returnChecklist: ApiChecklist | null;
  returnLateDays: number | null;
  fineAmount: number | null;
  fineBill: HandoverRental["fineBill"];
  disputeReason: string | null;
  hasActiveReturnClaim: boolean;
  returnClaimedAt: string | null;
  returnClaimDeniedAt: string | null;
  confirmDeadlineAt: string | null;
};

/** Checklist yang dikirim dari form: kondisi tiap komponen + file foto asli. */
export type ChecklistSubmission = {
  entries: ChecklistEntry[];
  generalNote: string;
  photos: File[];
};

function toChecklist(
  checklist: ApiChecklist | null,
): ChecklistRecord | undefined {
  if (!checklist) return undefined;
  return {
    filledBy: checklist.filledBy,
    entries: checklist.entries,
    generalNote: checklist.generalNote,
    photos: checklist.photos.map(({ id, name }) => ({ id, name })),
  };
}

/** Ubah data API ke bentuk yang dipakai komponen halaman /handover. */
export function toHandoverRental(handover: ApiHandover): HandoverRental {
  return {
    id: `REQ-${handover.rentalId}`,
    rentalId: handover.rentalId,
    handoverId: handover.id,
    myRole: handover.myRole,
    itemName: handover.itemName,
    renterName: handover.renterName,
    renterNim: handover.renterNim ?? "",
    ownerName: handover.ownerName,
    ownerNim: handover.ownerNim ?? "",
    startDate: handover.startDate,
    endDate: handover.endDate,
    codLocation: handover.codLocation,
    codTime: handover.codTime,
    depositAmount: handover.depositAmount,
    handoverCode: handover.handoverCode,
    components: handover.components,
    status: handover.status,
    pickupChecklist: toChecklist(handover.pickupChecklist),
    returnChecklist: toChecklist(handover.returnChecklist),
    returnLateDays: handover.returnLateDays,
    fineAmount: handover.fineAmount,
    fineBill: handover.fineBill,
    disputeReason: handover.disputeReason,
    hasActiveReturnClaim: handover.hasActiveReturnClaim,
    returnClaimedAt: handover.returnClaimedAt,
    returnClaimDeniedAt: handover.returnClaimDeniedAt,
    confirmDeadlineAt: handover.confirmDeadlineAt,
  };
}

export async function listHandovers(): Promise<HandoverRental[]> {
  const result = await api<{ data: ApiHandover[] }>("/handovers");
  return result.data.map(toHandoverRental);
}

function checklistForm(submission: ChecklistSubmission): FormData {
  const form = new FormData();
  submission.entries.forEach((entry, index) => {
    form.append(`entries[${index}][component_id]`, entry.componentId);
    form.append(`entries[${index}][condition]`, entry.condition);
    form.append(`entries[${index}][note]`, entry.note);
  });
  if (submission.generalNote)
    form.append("general_note", submission.generalNote);
  submission.photos.forEach((photo) => form.append("photos[]", photo));
  return form;
}

async function act(
  handoverId: number,
  path: string,
  body?: FormData | object,
): Promise<HandoverRental> {
  const result = await api<{ data: ApiHandover }>(
    `/handovers/${handoverId}${path}`,
    {
      method: "POST",
      body,
    },
  );
  return toHandoverRental(result.data);
}

export const handoverApi = {
  submitPickupChecklist: (id: number, submission: ChecklistSubmission) =>
    act(id, "/pickup/checklist", checklistForm(submission)),
  confirmPickup: (id: number, code: string) =>
    act(id, "/pickup/confirm", { code }),
  submitReturnChecklist: (id: number, submission: ChecklistSubmission) =>
    act(id, "/return/checklist", checklistForm(submission)),
  claimReturn: (id: number) => act(id, "/return/claim"),
  denyReturn: (id: number) => act(id, "/return/deny"),
  confirmReturn: (id: number) => act(id, "/return/confirm"),
  dispute: (id: number, reason: string) =>
    act(id, "/return/dispute", { reason }),
};

/**
 * Foto serah terima bersifat privat (butuh token), jadi tidak bisa dipasang
 * langsung di <img src>. Ambil sebagai blob, lalu tampilkan lewat object URL.
 */
export async function fetchHandoverPhoto(
  handoverId: number,
  photoId: number,
): Promise<Blob> {
  const token = getToken();
  const response = await fetch(
    `${BASE_URL}/handovers/${handoverId}/photos/${photoId}`,
    {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    },
  ).catch(() => {
    throw new ApiError("Server tidak bisa dihubungi.", 0);
  });
  if (!response.ok)
    throw new ApiError("Foto tidak bisa dimuat.", response.status);
  return response.blob();
}

/** Tanggal hari ini (zona waktu browser) dalam format YYYY-MM-DD. */
export function todayKey(now: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
