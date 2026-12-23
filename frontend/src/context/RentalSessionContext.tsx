"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  INITIAL_REQUESTS,
  type RentalRequest,
} from "@/data/dummyRequests";
import {
  apiFetch,
  clearAuthToken,
  getAuthToken,
  setAuthToken,
} from "@/lib/api";

export type UserRole = "guest" | "mahasiswa" | "moderator";

export interface SessionUser {
  id?: number;
  role: UserRole;
  name: string;
  nim?: string;
  prodi?: string;
  email?: string;
  phone?: string;
}

interface BackendUser {
  id: number;
  name: string;
  nim?: string | null;
  email: string;
  phone?: string | null;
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
    email: user.email,
    phone: user.phone ?? undefined,
    prodi: "S1 Teknologi Informasi",
  };
}

interface RentalSessionContextValue {
  session: SessionUser;
  isHydrating: boolean;
  loginWithApi: (login: string, password: string) => Promise<SessionUser>;
  registerWithApi: (payload: RegisterPayload) => Promise<SessionUser>;
  loginAsStudent: (identifier?: string) => void;
  loginAsModerator: (username?: string) => void;
  logout: () => Promise<void>;
  requests: RentalRequest[];
  createRequest: (
    payload: Omit<
      RentalRequest,
      "id" | "status" | "holdExpiresIn" | "createdAt"
    >,
  ) => RentalRequest;
  approveRequest: (id: string) => void;
  rejectRequest: (id: string, reason: string) => void;
  markPaid: (id: string) => void;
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
  const [requests, setRequests] = useState<RentalRequest[]>(INITIAL_REQUESTS);
  const [seq, setSeq] = useState<number>(90);

  // Restore sesi dari token Sanctum saat browser di-refresh
  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setIsHydrating(false);
      return;
    }

    apiFetch<{ user: BackendUser }>("/auth/me")
      .then((res) => {
        setSession(mapBackendUser(res.user));
      })
      .catch(() => {
        clearAuthToken();
        setSession(GUEST_SESSION);
      })
      .finally(() => {
        setIsHydrating(false);
      });
  }, []);

  const loginWithApi = async (
    login: string,
    password: string,
  ): Promise<SessionUser> => {
    const res = await apiFetch<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ login, password }),
    });
    setAuthToken(res.token);
    const mapped = mapBackendUser(res.user);
    setSession(mapped);
    return mapped;
  };

  const registerWithApi = async (
    payload: RegisterPayload,
  ): Promise<SessionUser> => {
    const res = await apiFetch<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    const mapped = mapBackendUser(res.user);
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
    const token = getAuthToken();
    if (token) {
      try {
        await apiFetch("/auth/logout", { method: "POST" });
      } catch {
        // Tetap hapus sesi lokal meski token sudah expired
      }
      clearAuthToken();
    }
    setSession(GUEST_SESSION);
  };

  const createRequest: RentalSessionContextValue["createRequest"] = (
    payload,
  ) => {
    const id = `REQ-2026-0${seq}`;
    setSeq((n) => n + 1);
    const created: RentalRequest = {
      ...payload,
      id,
      status: "MENUNGGU_PERSETUJUAN",
      holdExpiresIn: "23:59:59",
      createdAt: "Baru saja",
    };
    setRequests((prev) => [created, ...prev]);
    return created;
  };

  const approveRequest = (id: string) => {
    setRequests((prev) =>
      prev.map((req) =>
        req.id === id
          ? {
              ...req,
              status: "DISETUJUI_MENUNGGU_BAYAR",
              holdExpiresIn: "Disetujui pemilik",
              paymentExpiresIn: "02:00:00",
            }
          : req,
      ),
    );
  };

  const rejectRequest = (id: string, reason: string) => {
    setRequests((prev) =>
      prev.map((req) =>
        req.id === id
          ? {
              ...req,
              status: "DITOLAK",
              holdExpiresIn: "Jadwal dibuka kembali",
              rejectReason: reason.trim() || "Jadwal pemilik berhalangan.",
            }
          : req,
      ),
    );
  };

  const markPaid = (id: string) => {
    setRequests((prev) =>
      prev.map((req) =>
        req.id === id
          ? {
              ...req,
              status: "SIAP_COD",
              holdExpiresIn: "Lunas rekber",
              paymentExpiresIn: undefined,
            }
          : req,
      ),
    );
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
        logout,
        requests,
        createRequest,
        approveRequest,
        rejectRequest,
        markPaid,
      }}
    >
      {children}
    </RentalSessionContext.Provider>
  );
}

export function useRentalSession() {
  const ctx = useContext(RentalSessionContext);
  if (!ctx) {
    throw new Error(
      "useRentalSession harus digunakan di dalam RentalSessionProvider",
    );
  }
  return ctx;
}