"use client";

import { useEffect, useState } from "react";

/** Waktu sekarang yang diperbarui berkala, supaya batas waktu di layar ikut berjalan. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);

  return now;
}

export default function Countdown({ until }: { until: string }) {
  const seconds = Math.floor((new Date(until).getTime() - useNow()) / 1000);

  if (seconds <= 0) return <span>waktu habis</span>;

  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  return (
    <span className="font-mono">
      {parts.map((part) => String(part).padStart(2, "0")).join(":")}
    </span>
  );
}
