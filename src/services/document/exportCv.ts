import type { CV, SectionKey } from "../../types/cv.js";

export const DEFAULT_SECTION_ORDER: SectionKey[] = [
  "profil",
  "pengalamanKerja",
  "keahlian",
  "pendidikan",
  "pengalamanOrganisasi",
];

export function normalizeSectionOrder(order: string[]): SectionKey[] {
  const valid = new Set<string>(DEFAULT_SECTION_ORDER);
  const normalized: SectionKey[] = [];

  for (const section of order) {
    if (valid.has(section) && !normalized.includes(section as SectionKey)) {
      normalized.push(section as SectionKey);
    }
  }

  for (const section of DEFAULT_SECTION_ORDER) {
    if (!normalized.includes(section)) normalized.push(section);
  }

  return normalized;
}

function resolvedText(point: {
  teksAsli: string;
  teksRevisi?: string;
  keputusan: string;
}) {
  if (point.keputusan === "terima-revisi" && point.teksRevisi) {
    return point.teksRevisi;
  }
  return point.teksAsli;
}

export function applyDecisions(cv: CV, order: string[]) {
  const cloned = structuredClone(cv);

  cloned.profil =
    cloned.profilKeputusan === "terima-revisi" && cloned.profilRevisi
      ? cloned.profilRevisi
      : cloned.profilKeputusan === "buang"
        ? ""
        : cloned.profil;

  const cleanPoints = (points: CV["pendidikan"][number]["poin"]) =>
    points
      .filter(
        (point) => point.keputusan !== "buang" && resolvedText(point).trim(),
      )
      .map((point) => ({
        ...point,
        teksAsli: resolvedText(point),
      }));

  // Pendidikan tetap ditampilkan walau poinnya habis dibuang.
  cloned.pendidikan = cloned.pendidikan.map((entry) => ({
    ...entry,
    poin: cleanPoints(entry.poin),
  }));

  cloned.pengalamanKerja = cloned.pengalamanKerja
    .map((entry) => ({
      ...entry,
      poin: cleanPoints(entry.poin),
    }))
    .filter((entry, index) => {
      const original = cv.pengalamanKerja[index];
      // Sembunyikan entri yang seluruh poinnya dibuang.
      return entry.poin.length > 0 || original.poin.length === 0;
    });

  cloned.pengalamanOrganisasi = cloned.pengalamanOrganisasi
    .map((entry) => ({
      ...entry,
      poin: cleanPoints(entry.poin),
    }))
    .filter((entry, index) => {
      const original = cv.pengalamanOrganisasi[index];
      if (entry.poin.length > 0) return true;
      if (entry.deskripsi?.trim()) return true;
      return original.poin.length === 0;
    });

  return {
    cv: cloned,
    order: normalizeSectionOrder(
      order.length > 0 ? order : (cv.urutanBagian ?? []),
    ),
  };
}
