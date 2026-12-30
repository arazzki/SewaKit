import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import AmbientBackdrop from "@/components/AmbientBackdrop";
import ConfirmDialog from "@/components/ConfirmDialog";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { RentalSessionProvider } from "@/context/RentalSessionContext";
import { Toaster } from "sonner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SewaKit - Sewa Alat Praktikum & Kegiatan Kampus Tel-U",
  description:
    "Platform sewa-menyewa peralatan praktikum, perangkat IoT, kamera multimedia, dan perlengkapan kepanitiaan antar mahasiswa Telkom University.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="id"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} h-full`}
    >
      <body className="relative min-h-full flex flex-col bg-canvas text-ink antialiased">
        <AmbientBackdrop />
        <div className="relative z-10 flex min-h-full flex-1 flex-col">
          <RentalSessionProvider>
            {/* Navbar dan Footer membaca URL, yang belum diketahui saat prerender rute dinamis. */}
            <Suspense fallback={<div className="h-[92px]" />}>
              <Navbar />
            </Suspense>
            <div className="flex-1 flex flex-col">{children}</div>
            <Suspense>
              <Footer />
            </Suspense>
          </RentalSessionProvider>
        </div>
        <ConfirmDialog />
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
