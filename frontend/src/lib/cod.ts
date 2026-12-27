/** Titik COD di kampus. `label` disimpan ke database, `short` untuk tampilan ringkas. */
export const COD_POINTS = [
  { short: "Lobi TULT", label: "Lobi Gedung TULT (Telkom University Landmark Tower)" },
  { short: "Open Library", label: "Perpustakaan Open Library (Gedung Manterawu Lt. 5)" },
  { short: "Selasar GKU", label: "Selasar Gedung Kuliah Umum (GKU / Tokong Nanas)" },
  { short: "Student Center", label: "Student Center / Area Sekre UKM" },
];

export const COD_LABELS = COD_POINTS.map((point) => point.label);
