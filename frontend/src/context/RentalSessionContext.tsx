"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { toast } from "sonner";
import { api, clearToken, getToken, setToken } from "@/lib/api";
import { restoreSession } from "@/lib/session";

export type UserRole = "guest" | "mahasiswa" | "moderator";

export interface SessionUser {
  id?: number;
  role: UserRole;
  name: string;
  nim?: string;
  prodi?: string;
  email?: string;
  phone?: string;
  /** Terisi kalau email kampusnya sudah terverifikasi. */
  campusEmail?: string;
}

interface BackendUser {
  id: number;
  name: string;
  nim?: string | null;
  prodi?: string | null;
  email: string;
  phone?: string | null;
  campus_email?: string | null;
  role: "mahasiswa" | "admin";
}

interface AuthResponse {
  message: string;
  user: BackendUser;
  token: string;
}

interface RegisterPayload {
  name: string;
  nim: string;
  email: string;
  phone: string;
  password: string;
  password_confirmation: string;
}

/** Jeda antar percobaan saat server gagal menjawab. */
const RETRY_DELAY_MS = 2000;

const GUEST_SESSION: SessionUser = {
  role: "guest",
  name: "Tamu",
};

export const DEMO_STUDENT_SESSION: SessionUser = {
  role: "mahasiswa",
  name: "Muhammad Ariq Azzaki",
  nim: "103032400138",
  prodi: "S1 Teknologi Informasi",
  email: "ariq@student.telkomuniversity.ac.id",
  phone: "0812-9988-1122",
};

export const DEMO_MODERATOR_SESSION: SessionUser = {
  role: "moderator",
  name: "Moderator Kampus",
  email: "admin.sewakit@telkomuniversity.ac.id",
};

function mapBackendUser(user: BackendUser): SessionUser {
  return {
    id: user.id,
    role: user.role === "admin" ? "moderator" : "mahasiswa",
    name: user.name,
    nim: user.nim ?? undefined,
    prodi: user.prodi ?? undefined,
    email: user.email,
    phone: user.phone ?? undefined,
    campusEmail: user.campus_email ?? undefined,
  };
}

interface RentalSessionContextValue {
  session: SessionUser;
  isHydrating: boolean;
  /** Null: kata sandinya benar, tetapi akun admin masih butuh kode dari email. */
  loginWithApi: (login: string, password: string, otp?: string) => Promise<SessionUser | null>;
  registerWithApi: (payload: RegisterPayload) => Promise<SessionUser>;
  loginAsStudent: (identifier?: string) => void;
  loginAsModerator: (username?: string) => void;
  /** Samakan sesi dengan profil yang baru disimpan. */
  updateSession: (patch: Partial<SessionUser>) => void;
  logout: () => Promise<void>;
}

const RentalSessionContext = createContext<RentalSessionContextValue | null>(
  null,
);

export function RentalSessionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, setSession] = useState<SessionUser>(GUEST_SESSION);
  const [isHydrating, setIsHydrating] = useState<boolean>(true);

  // Restore sesi dari token Sanctum saat browser di-refresh
  useEffect(() => {
    const token = getToken();
    if (!token) {
      queueMicrotask(() => setIsHydrating(false));
      return;
    }

    let isStale = false;
    restoreSession(
      () => api<{ user: BackendUser }>("/auth/me"),
      () => new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS)),
    ).then((result) => {
      if (isStale) return;
      setIsHydrating(false);
      // Pengguna bisa saja masuk atau keluar selagi menunggu; jangan ditimpa.
      if (getToken() !== token) return;
      if (result.kind === "ok") {
        setSession(mapBackendUser(result.user.user));
      } else if (result.kind === "unauthorized") {
        clearToken();
      } else {
        toast.error(
          "Server belum bisa dihubungi. Sesi Anda tetap tersimpan, coba muat ulang nanti.",
        );
      }
    });

    return () => {
      isStale = true;
    };
  }, []);

  const updateSession = (patch: Partial<SessionUser>) =>
    setSession((prev) => ({ ...prev, ...patch }));

  const loginWithApi = async (
    login: string,
    password: string,
    otp?: string,
  ): Promise<SessionUser | null> => {
    const res = await api<AuthResponse | { otpRequired: true }>("/auth/login", {
      method: "POST",
      body: { login, password, otp },
    });
    if ("otpRequired" in res) return null;
    setToken(res.token);
    const mapped = mapBackendUser(res.user);
    setIsHydrating(false);
    setSession(mapped);
    return mapped;
  };

  const registerWithApi = async (
    payload: RegisterPayload,
  ): Promise<SessionUser> => {
    const res = await api<AuthResponse>("/auth/register", {
      method: "POST",
      body: payload,
    });
    setToken(res.token);
    const mapped = mapBackendUser(res.user);
    setIsHydrating(false);
    setSession(mapped);
    return mapped;
  };

  const loginAsStudent = (identifier?: string) => {
    const trimmed = identifier?.trim();
    setSession({
      ...DEMO_STUDENT_SESSION,
      email:
        trimmed && trimmed.includes("@")
          ? trimmed
          : DEMO_STUDENT_SESSION.email,
      nim:
        trimmed && /^\d+$/.test(trimmed)
          ? trimmed
          : DEMO_STUDENT_SESSION.nim,
    });
  };

  const loginAsModerator = (username?: string) => {
    setSession({
      ...DEMO_MODERATOR_SESSION,
      name: username?.trim()
        ? `Moderator (${username.trim()})`
        : "Moderator Kampus",
    });
  };

  const logout = async () => {
    const token = getToken();
    if (token) {
      try {
        await api("/auth/logout", { method: "POST" });
      } catch {
        // Tetap hapus sesi lokal meski token sudah tidak valid
      }
      clearToken();
    }
    setSession(GUEST_SESSION);
    setIsHydrating(false);
  };

  return (
    <RentalSessionContext.Provider
      value={{
        session,
        isHydrating,
        loginWithApi,
        registerWithApi,
        loginAsStudent,
        loginAsModerator,
        updateSession,
        logout,
      }}
    >
      {children}
    </RentalSessionContext.Provider>
  );
}

const subscribeNever = () => () => {};

export function useRentalSession(): RentalSessionContextValue {
  const ctx = useContext(RentalSessionContext);
  // Komponen di dalam <Suspense> (mis. Navbar) bisa di-hydrate setelah sesi terisi.
  // Render pertamanya harus tetap sebagai tamu, sama dengan HTML dari server.
  const isHydrated = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
  if (!ctx) {
    throw new Error(
      "useRentalSession harus digunakan di dalam RentalSessionProvider",
    );
  }
  return isHydrated
    ? ctx
    : { ...ctx, session: GUEST_SESSION, isHydrating: true };
}
