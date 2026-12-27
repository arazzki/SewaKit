import { Camera, Cpu, FlaskConical, Package, Radio, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  "iot-elektronika": Cpu,
  "komputer-multimedia": Camera,
  akademik: FlaskConical,
  "acara-kegiatan": Radio,
};

/** Kategori yang ditambah admin belum punya ikon sendiri, jadi memakai ikon umum. */
export function categoryIcon(slug: string): LucideIcon {
  return ICONS[slug] ?? Package;
}
