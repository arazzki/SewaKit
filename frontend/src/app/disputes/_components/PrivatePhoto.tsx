"use client";

import { useEffect, useState } from "react";
import { getToken } from "@/lib/api";

/** Foto yang hanya bisa dibuka dengan token, jadi tidak bisa langsung dipasang di src. */
export default function PrivatePhoto({ url, name }: { url: string; name: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [isFailed, setIsFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | null = null;

    fetch(url, {
      headers: { Authorization: `Bearer ${getToken() ?? ""}` },
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.blob();
      })
      .then((blob) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => {
        if (!controller.signal.aborted) setIsFailed(true);
      });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);

  if (!src) {
    return (
      <div className="flex size-24 items-center justify-center rounded-xl border border-hairline bg-canvas p-2 text-center text-xs text-ink-subtle">
        {isFailed ? "Foto gagal dimuat" : "Memuat..."}
      </div>
    );
  }

  return (
    <a href={src} target="_blank" rel="noreferrer">
      {/* eslint-disable-next-line @next/next/no-img-element -- alamat blob tidak bisa dioptimalkan next/image */}
      <img src={src} alt={name} className="size-24 rounded-xl border border-hairline object-cover" />
    </a>
  );
}
