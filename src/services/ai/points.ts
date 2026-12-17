import type { CV, PointSection, Poin, RewriteTarget } from "../../types/cv.js";
import { ApiError } from "../../utils/ApiError.js";

export type PointRef = {
  section: PointSection;
  entryId: string;
  pointId: string;
  text: string;
  label: string;
};

export function findPointInCv(
  cv: CV,
  section: PointSection,
  entryId: string,
  pointId: string,
): Poin | undefined {
  const entries =
    section === "pendidikan"
      ? cv.pendidikan
      : section === "pengalamanKerja"
        ? cv.pengalamanKerja
        : cv.pengalamanOrganisasi;

  return entries
    .find((entry) => entry.id === entryId)
    ?.poin.find((point) => point.id === pointId);
}

export function collectPointRefs(cv: CV): PointRef[] {
  const refs: PointRef[] = [];

  for (const entry of cv.pendidikan) {
    for (const point of entry.poin) {
      refs.push({
        section: "pendidikan",
        entryId: entry.id,
        pointId: point.id,
        text: point.teksAsli,
        label: `${entry.gelar} ${entry.tahun}`.trim(),
      });
    }
  }

  for (const entry of cv.pengalamanKerja) {
    for (const point of entry.poin) {
      refs.push({
        section: "pengalamanKerja",
        entryId: entry.id,
        pointId: point.id,
        text: point.teksAsli,
        label: `${entry.jabatan} ${entry.perusahaan}`.trim(),
      });
    }
  }

  for (const entry of cv.pengalamanOrganisasi) {
    for (const point of entry.poin) {
      refs.push({
        section: "pengalamanOrganisasi",
        entryId: entry.id,
        pointId: point.id,
        text: point.teksAsli,
        label: `${entry.peran} ${entry.organisasi}`.trim(),
      });
    }
  }

  return refs;
}

export function findTargetText(cv: CV, target: RewriteTarget) {
  if (target.kind === "profile") {
    return { text: cv.profil, label: "Profil" };
  }

  if (target.section === "pendidikan") {
    const entry = cv.pendidikan.find((item) => item.id === target.entryId);
    const point = entry?.poin.find((item) => item.id === target.pointId);
    if (!entry || !point) {
      throw new ApiError(404, "POINT_NOT_FOUND", "Poin CV tidak ditemukan.");
    }
    return {
      text: point.teksAsli,
      label: `${entry.gelar} ${entry.tahun}`.trim(),
    };
  }

  if (target.section === "pengalamanKerja") {
    const entry = cv.pengalamanKerja.find((item) => item.id === target.entryId);
    const point = entry?.poin.find((item) => item.id === target.pointId);
    if (!entry || !point) {
      throw new ApiError(404, "POINT_NOT_FOUND", "Poin CV tidak ditemukan.");
    }
    return {
      text: point.teksAsli,
      label: `${entry.jabatan} ${entry.perusahaan}`.trim(),
    };
  }

  const entry = cv.pengalamanOrganisasi.find(
    (item) => item.id === target.entryId,
  );
  const point = entry?.poin.find((item) => item.id === target.pointId);
  if (!entry || !point) {
    throw new ApiError(404, "POINT_NOT_FOUND", "Poin CV tidak ditemukan.");
  }
  return {
    text: point.teksAsli,
    label: `${entry.peran} ${entry.organisasi}`.trim(),
  };
}
