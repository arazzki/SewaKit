"use client";

import { useEffect, useState } from "react";
import { ImageIcon, ImageOff } from "lucide-react";
import type { ChecklistRecord } from "@/data/dummyHandovers";
import { fetchHandoverPhoto } from "@/lib/handover";

/** Thumbnail foto privat: diambil lewat API dengan token, lalu dibuka sebagai object URL. */
function PrivatePhoto({
  handoverId,
  photoId,
  name,
}: {
  handoverId: number;
  photoId: number;
  name: string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    fetchHandoverPhoto(handoverId, photoId)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [handoverId, photoId]);

  if (failed) {
    return (
      <div
        className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-xl border border-hairline bg-canvas text-ink-subtle"
        title={name}
      >
        <ImageOff className="size-4" />
        <span className="text-[10px]">Gagal dimuat</span>
      </div>
    );
  }

  if (!url) {
    return (
      <div className="h-20 w-20 animate-pulse rounded-xl border border-hairline bg-surface-subtle" />
    );
  }

  return (
    <a href={url} target="_blank" rel="noreferrer" title={`Buka ${name}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- object URL lokal, tidak bisa dioptimasi next/image */}
      <img
        src={url}
        alt={name}
        className="h-20 w-20 rounded-xl border border-hairline object-cover transition hover:opacity-90"
      />
    </a>
  );
}

/** Foto bukti kondisi dari satu checklist. */
export default function ChecklistPhotos({
  label,
  checklist,
  handoverId,
}: {
  label: string;
  checklist?: ChecklistRecord;
  handoverId?: number;
}) {
  if (!checklist || checklist.photos.length === 0) return null;

  return (
    <div className="rounded-xl border border-hairline bg-surface-subtle p-3.5">
      <p className="text-xs font-semibold text-ink-subtle">
        {label} ({checklist.photos.length})
      </p>
      <div className="mt-2.5 flex flex-wrap gap-2.5">
        {checklist.photos.map((photo, index) =>
          handoverId !== undefined && photo.id !== undefined ? (
            <PrivatePhoto
              key={photo.id}
              handoverId={handoverId}
              photoId={photo.id}
              name={photo.name}
            />
          ) : (
            <span
              key={`${photo.name}-${index}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-2.5 py-1.5 text-xs text-ink-muted"
            >
              <ImageIcon className="size-3.5" />
              {photo.name}
            </span>
          ),
        )}
      </div>
    </div>
  );
}
