"use client";

import React, { createContext, useContext, useState } from "react";

export type UserRole = "guest" | "mahasiswa" | "moderator";

export interface SessionUser {
  role: UserRole;
  name: string;
  nim?: string;
  prodi?: string;
  email?: string;
  phone?: string;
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

interface RentalSessionContextValue {
  session: SessionUser;
  loginAsStudent: (identifier?: string) => void;
  loginAsModerator: (username?: string) => void;
  logout: () => void;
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
      name: username?.trim() ? `Moderator (${username.trim()})` : "Moderator Kampus",
    });
  };

  const logout = () => {
    setSession(GUEST_SESSION);
  };

  return (
    <RentalSessionContext.Provider
      value={{
        session,
        loginAsStudent,
        loginAsModerator,
        logout,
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
