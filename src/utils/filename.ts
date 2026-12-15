function slugPart(value: string, fallback: string) {
  const cleaned = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s._-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return cleaned || fallback;
}

export function buildFileName(
  nama: string,
  bidang: string,
  ext: "pdf" | "docx",
) {
  return `CV_${slugPart(nama, "Tanpa-Nama")}_${slugPart(bidang, "Umum")}.${ext}`;
}
