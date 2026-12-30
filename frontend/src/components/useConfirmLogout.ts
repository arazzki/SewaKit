"use client";

import { useRouter } from "next/navigation";
import { confirmAction } from "@/components/ConfirmDialog";
import { useRentalSession } from "@/context/RentalSessionContext";

/** Keluar akun dari menu atau Profil: tanya dulu, lalu kembali ke beranda. Berisi `false` kalau batal. */
export function useConfirmLogout() {
  const router = useRouter();
  const { logout } = useRentalSession();

  return async (): Promise<boolean> => {
    const isConfirmed = await confirmAction({
      title: "Keluar dari akun?",
      description: "Anda perlu masuk lagi untuk menyewa atau mengelola barang.",
      confirmLabel: "Ya, keluar",
      variant: "danger-solid",
    });
    if (!isConfirmed) return false;

    // Pindah dulu: halaman yang wajib login mengalihkan tamu ke halaman login.
    router.push("/");
    await logout();
    return true;
  };
}
