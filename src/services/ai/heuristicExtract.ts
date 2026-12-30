import type {
  CV,
  Pendidikan,
  PengalamanKerja,
  PengalamanOrganisasi,
  Poin,
  SectionKey,
} from "../../types/cv.js";
import { detectLanguage } from "../../utils/language.js";

const SECTION_ALIASES: Record<SectionKey, string[]> = {
  profil: [
    "profil",
    "profile",
    "profil singkat",
    "ringkasan",
    "ringkasan singkat",
    "ringkasan profil",
    "summary",
    "tentang saya",
    "about me",
    "deskripsi diri",
  ],
  pendidikan: [
    "pendidikan",
    "education",
    "riwayat pendidikan",
    "educational background",
    "pendidikan formal",
  ],
  pengalamanKerja: [
    "pengalaman kerja",
    "pengalaman bekerja",
    "work experience",
    "experience",
    "employment history",
    "riwayat pekerjaan",
    "pengalaman profesional",
    "professional experience",
  ],
  pengalamanOrganisasi: [
    "pengalaman organisasi",
    "organisasi",
    "organization",
    "organisational experience",
    "organizational experience",
    "pengalaman berorganisasi",
    "kegiatan organisasi",
  ],
  keahlian: [
    "keahlian",
    "skills",
    "skill",
    "kemampuan",
    "kompetensi",
    "technical skills",
    "hard skills",
    "soft skills",
  ],
};

const MONTH =
  "(?:januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|jan|feb|mar|apr|jun|jul|agu|ags|aug|sep|okt|oct|nov|des|dec)";
const PERIOD_PATTERN = new RegExp(
  `((?:${MONTH}\\s*)?\\d{4}|sekarang|present|now|current)\\s*(?:–|—|-|to|s\\/d|hingga|sampai)\\s*((?:${MONTH}\\s*)?\\d{4}|sekarang|present|now|current)`,
  "i",
);
const SINGLE_PERIOD = new RegExp(
  `^(?:${MONTH}\\s*)?(?:19|20)\\d{2}$|^(sekarang|present|now|current)$`,
  "i",
);

const INSTITUTION_PATTERN =
  /\b(universitas|university|institut|institute|politeknik|polytechnic|sekolah|school|akademi|academy|smk|sma|smp|pesantren|college)\b/i;
const DEGREE_PATTERN =
  /\b(sarjana|magister|doktor|diploma|bachelor|master|phd|s\.?kom|s\.?t|m\.?kom|m\.?t|d3|d4|s1|s2|s3)\b/i;
const LOCATION_PATTERN =
  /^(jakarta|bandung|surabaya|yogyakarta|jogja|medan|semarang|makassar|denpasar|tangerang|bekasi|depok|bogor|malang|palembang|padang|banda aceh|balikpapan|samarinda|pontianak|manado|batam|pekanbaru|remote|hybrid|on ?site)\b/i;

const COMPANY_MARKER =
  /\s+(PT\.?|CV\.?|UD\.?|PD\.?|Pemerintah|Universitas|Institut|Bank|Yayasan|Koperasi|Perusahaan)\s+/i;

type EntryKind = "pendidikan" | "kerja" | "organisasi";

type CurrentEntry = { kind: EntryKind; index: number };

function normalizeLines(text: string) {
  return text
    .replace(/\r/g, "")
    .replace(/\u00a0/g, " ")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim());
}

function isBullet(line: string) {
  return /^[•●▪◦‣·\-–—*]\s*/.test(line);
}

function stripBullet(line: string) {
  return line.replace(/^[•●▪◦‣·\-–—*]\s*/, "").trim();
}

function sectionKeyOf(line: string): SectionKey | null {
  const normalized = line
    .replace(/[：:]\s*$/, "")
    .replace(/^[#*\s]+/, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

  if (!normalized) return null;

  for (const [key, aliases] of Object.entries(SECTION_ALIASES) as [
    SectionKey,
    string[],
  ][]) {
    if (aliases.includes(normalized)) return key;
  }

  return null;
}

function looksLikePersonName(line: string) {
  const clean = line.replace(/[,.;]+$/g, "").trim();
  if (clean.length < 3 || clean.length > 60) return false;
  if (/[|:@/\d]/.test(clean)) return false;
  if (
    /(curriculum|vitae|resume|daftar riwayat|profil|profile|pengalaman|pendidikan|keahlian|skill|kontak|email|linkedin|portofolio|domisili|jakarta|bandung|surabaya|yogyakarta|medan|semarang|makassar|tangerang|bekasi|depok|bogor)/i.test(
      clean,
    )
  ) {
    return false;
  }

  const words = clean.split(/\s+/);
  if (words.length < 2 || words.length > 6) return false;

  return words.every(
    (word) =>
      /^[A-ZÀ-Ý][a-zà-ÿ'’.-]+$/.test(word) ||
      /^[A-ZÀ-Ý]{2,}$/.test(word) ||
      /^(bin|binti|van|de|da|al|el)$/i.test(word),
  );
}

function nameFromFilename(filename?: string) {
  if (!filename) return "";
  const base = filename.replace(/\.[a-z0-9]+$/i, "");
  const segments = base
    .split(/[_-]+/)
    .map((segment) =>
      segment
        .replace(/^(cv|curriculum vitae|resume)\b/i, "")
        .replace(/\b(cv|resume|final|fix|edit|baru|new)\b/gi, "")
        .trim(),
    )
    .filter(Boolean);

  // Coba gabungan segmen dari kanan (nama biasanya di akhir nama file).
  for (let start = segments.length - 1; start >= 0; start -= 1) {
    const candidate = segments.slice(start).join(" ").trim();
    if (looksLikePersonName(candidate)) return candidate;
  }

  const candidates = segments.filter(looksLikePersonName);
  candidates.sort(
    (a, b) => b.split(/\s+/).length - a.split(/\s+/).length,
  );

  return candidates[0] ?? "";
}

function cleanName(value: string) {
  return value.replace(/\s+/g, " ").replace(/[,.;:]+$/g, "").trim();
}

function isPeriodLine(line: string) {
  return PERIOD_PATTERN.test(line) || SINGLE_PERIOD.test(line.trim());
}

function isEntryHeader(content: string, nextLine: string, hadBullet: boolean) {
  if (hadBullet) return false;
  if (content.split("|").length >= 2) return true;
  // Header tanpa pemisah "|" harus pendek, kapital di awal, dan diikuti baris periode.
  if (
    content.length > 90 ||
    !/^[A-Z0-9]/.test(content) ||
    /[.,;:]$/.test(content)
  ) {
    return false;
  }
  return isPeriodLine(nextLine) && !isPeriodLine(content);
}

function parsePeriod(line: string) {
  const match = PERIOD_PATTERN.exec(line);
  if (match) {
    return {
      mulai: match[1].trim(),
      selesai: match[2].trim(),
      matched: match[0],
    };
  }

  const single = line.trim();
  if (SINGLE_PERIOD.test(single)) {
    return { mulai: single, selesai: "", matched: single };
  }

  return { mulai: "", selesai: "", matched: "" };
}

function splitCompany(value: string) {
  const match = COMPANY_MARKER.exec(value);
  if (!match || match.index <= 0) {
    return { title: value.trim(), company: "" };
  }

  return {
    title: value.slice(0, match.index).trim(),
    company: value.slice(match.index).trim(),
  };
}

function parseJobParts(parts: string[]) {
  if (parts.length >= 3) {
    return {
      jabatan: parts[0],
      perusahaan: parts[1],
      lokasi: parts.slice(2).join(", "),
    };
  }

  if (parts.length === 2) {
    const [first, second] = parts;
    const { title, company } = splitCompany(first);

    if (company) {
      return { jabatan: title, perusahaan: company, lokasi: second };
    }
    if (LOCATION_PATTERN.test(second)) {
      return { jabatan: first, perusahaan: "", lokasi: second };
    }
    return { jabatan: first, perusahaan: second, lokasi: "" };
  }

  const { title, company } = splitCompany(parts[0] ?? "");
  return { jabatan: title, perusahaan: company, lokasi: "" };
}

function splitSentences(text: string) {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function chunkText(text: string, maxLength = 300) {
  const sentences = splitSentences(text);
  const chunks: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    if (!current) {
      current = sentence;
      continue;
    }
    if (current.length + sentence.length + 1 <= maxLength) {
      current = `${current} ${sentence}`;
    } else {
      chunks.push(current);
      current = sentence;
    }
  }

  if (current) chunks.push(current);
  return chunks.length > 0 ? chunks : [text];
}

function makePoint(id: string, text: string): Poin {
  return { id, teksAsli: text, keputusan: "belum" };
}

function addPoint(
  entry: { id: string; poin: Poin[] },
  text: string,
  bulletMode: boolean,
  hadBullet: boolean,
) {
  const clean = text.trim();
  if (!clean) return;

  if (!hadBullet && bulletMode && entry.poin.length > 0) {
    const last = entry.poin[entry.poin.length - 1];
    const isContinuation =
      !/[.!?]$/.test(last.teksAsli) || /^[a-z]/.test(clean);
    if (isContinuation) {
      last.teksAsli = `${last.teksAsli} ${clean}`
        .replace(/\s+/g, " ")
        .trim();
      return;
    }
  }

  const chunks = clean.length > 320 ? chunkText(clean) : [clean];
  for (const chunk of chunks) {
    entry.poin.push(
      makePoint(`${entry.id}-p${entry.poin.length + 1}`, chunk),
    );
  }
}

function parseHeader(lines: string[], filename?: string) {
  const header = {
    nama: "",
    kontak: "",
    email: "",
    linkedin: "",
    portofolio: "",
    domisili: "",
  };

  const labels: Record<string, keyof typeof header> = {
    kontak: "kontak",
    contact: "kontak",
    phone: "kontak",
    telepon: "kontak",
    telp: "kontak",
    hp: "kontak",
    whatsapp: "kontak",
    email: "email",
    "e-mail": "email",
    linkedin: "linkedin",
    portofolio: "portofolio",
    portfolio: "portofolio",
    website: "portofolio",
    domisili: "domisili",
    alamat: "domisili",
    address: "domisili",
    lokasi: "domisili",
  };

  for (const line of lines) {
    const match = line.match(/^([A-Za-z][A-Za-z .-]{1,20})\s*[:：]\s*(.+)$/);
    if (!match) continue;
    const key = labels[match[1].trim().toLowerCase()];
    if (key) header[key] = match[2].trim();
  }

  const joined = lines.join(" ");

  if (!header.email) {
    header.email =
      joined.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0]?.replace(/[.,;]+$/, "") ??
      "";
  }
  if (!header.kontak) {
    header.kontak =
      joined.match(/(?:\+62|62|0)8[\d\s().-]{7,}\d/)?.[0]?.trim() ?? "";
  }
  if (!header.linkedin) {
    header.linkedin =
      joined.match(/https?:\/\/(?:www\.)?linkedin\.com\/[^\s)]+/i)?.[0] ?? "";
  }
  if (!header.portofolio) {
    header.portofolio =
      joined
        .match(/https?:\/\/[^\s)]+/gi)
        ?.find((url) => !/linkedin\.com/i.test(url)) ?? "";
  }

  const nameLine = lines.find(looksLikePersonName);
  header.nama = cleanName(nameLine ?? nameFromFilename(filename) ?? "");

  return header;
}

function parseSkillLine(line: string, cv: CV) {
  const match = line.match(
    /^(bahasa|language|languages|software|perangkat lunak|tools?|portofolio|portfolio|link|lainnya|other|others|keahlian|skills?)\s*[:\-]\s*(.+)$/i,
  );

  const pushUnique = (target: string[], values: string[]) => {
    for (const value of values) {
      const clean = value.trim().replace(/[.;]+$/, "");
      if (!clean) continue;
      if (
        !target.some((item) => item.toLowerCase() === clean.toLowerCase())
      ) {
        target.push(clean);
      }
    }
  };

  if (!match) {
    pushUnique(
      cv.keahlian.lainnya,
      line.split(/[|,]/).map((item) => item.trim()),
    );
    return;
  }

  const label = match[1].toLowerCase();
  const value = match[2].trim();

  if (label.startsWith("bahasa") || label.startsWith("language")) {
    pushUnique(cv.keahlian.bahasa, value.split(","));
    return;
  }
  if (
    label.startsWith("software") ||
    label.startsWith("perangkat") ||
    label.startsWith("tool")
  ) {
    pushUnique(cv.keahlian.software, value.split(","));
    return;
  }
  if (
    label.startsWith("portofolio") ||
    label.startsWith("portfolio") ||
    label === "link"
  ) {
    cv.keahlian.portofolio = value;
    if (!cv.header.portofolio) cv.header.portofolio = value;
    return;
  }

  pushUnique(
    cv.keahlian.lainnya,
    value.split("|").map((item) => item.trim()),
  );
}

export function heuristicExtract(input: {
  text: string;
  filename?: string;
  photo?: string;
}): CV {
  const lines = normalizeLines(input.text);
  const bulletMode = lines.some((line) => /^[•●▪◦‣·]/.test(line));

  const cv: CV = {
    bahasa: detectLanguage(input.text),
    header: {
      nama: "",
      kontak: "",
      email: "",
      domisili: "",
    },
    profil: "",
    profilKeputusan: "belum",
    pendidikan: [],
    pengalamanKerja: [],
    pengalamanOrganisasi: [],
    keahlian: {
      bahasa: [],
      software: [],
      lainnya: [],
    },
  };

  const headerLines: string[] = [];
  const profileLines: string[] = [];
  let section: SectionKey | null = null;
  let current: CurrentEntry | null = null;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!line) continue;

    const heading = sectionKeyOf(line);
    if (heading) {
      section = heading;
      current = null;
      continue;
    }

    if (!section) {
      headerLines.push(line);
      continue;
    }

    if (section === "profil") {
      profileLines.push(stripBullet(line));
      continue;
    }

    if (section === "keahlian") {
      parseSkillLine(line, cv);
      continue;
    }

    const nextLine = lines[index + 1] ?? "";
    const hadBullet = isBullet(line);
    const content = hadBullet ? stripBullet(line) : line;

    if (section === "pendidikan") {
      const parts = content.split("|").map((part) => part.trim());
      const looksLikeEntry =
        parts.length >= 2 &&
        (parts.some((part) => /^(19|20)\d{2}$/.test(part)) ||
          DEGREE_PATTERN.test(parts[0] ?? ""));
      const fallbackEntry =
        !current && DEGREE_PATTERN.test(content) && content.length < 90;

      if (looksLikeEntry || fallbackEntry) {
        const tahun =
          parts.find((part) => /^(19|20)\d{2}$/.test(part)) ??
          content.match(/\b(19|20)\d{2}\b/)?.[0] ??
          "";
        const institusi =
          parts.find(
            (part) =>
              part !== parts[0] &&
              INSTITUTION_PATTERN.test(part) &&
              part !== tahun,
          ) ?? "";
        const gelar = (parts[0] ?? content)
          .replace(/\b(19|20)\d{2}\b/, "")
          .replace(/\|\s*$/, "")
          .trim();

        cv.pendidikan.push({
          id: `pendidikan-${cv.pendidikan.length + 1}`,
          gelar,
          tahun,
          institusi: institusi || undefined,
          poin: [],
        });
        current = { kind: "pendidikan", index: cv.pendidikan.length - 1 };
        continue;
      }

      if (!current) continue;
      const entry = cv.pendidikan[current.index];

      const bidangMatch = content.match(/^bidang\s*[|:]\s*(.+)$/i);
      if (bidangMatch) {
        entry.bidang = bidangMatch[1].trim();
        continue;
      }

      const labelMatch = content.match(
        /^(ipk|gpa|prestasi|achievement|penghargaan|award)\s*:\s*(.+)$/i,
      );
      if (labelMatch) {
        addPoint(
          entry,
          `${labelMatch[1]} : ${labelMatch[2]}`,
          false,
          true,
        );
        continue;
      }

      if (
        !entry.institusi &&
        INSTITUTION_PATTERN.test(content) &&
        content.length < 90
      ) {
        entry.institusi = content;
        continue;
      }

      addPoint(entry, content, bulletMode, hadBullet);
      continue;
    }

    if (section === "pengalamanKerja") {
      const parts = content.split("|").map((part) => part.trim());
      const looksLikeEntry = isEntryHeader(content, nextLine, hadBullet);

      if (looksLikeEntry) {
        const parsed = parseJobParts(parts);
        const period = parsePeriod(content);
        cv.pengalamanKerja.push({
          id: `kerja-${cv.pengalamanKerja.length + 1}`,
          jabatan: parsed.jabatan,
          perusahaan: parsed.perusahaan,
          lokasi: parsed.lokasi,
          mulai: period.mulai,
          selesai: period.selesai,
          poin: [],
        });
        current = { kind: "kerja", index: cv.pengalamanKerja.length - 1 };
        continue;
      }

      if (!current) continue;
      const entry = cv.pengalamanKerja[current.index];

      if (isPeriodLine(content) && !entry.mulai && !entry.selesai) {
        const period = parsePeriod(content);
        entry.mulai = period.mulai;
        entry.selesai = period.selesai;
        continue;
      }

      addPoint(entry, content, bulletMode, hadBullet);
      continue;
    }

    if (section === "pengalamanOrganisasi") {
      const parts = content.split("|").map((part) => part.trim());
      const looksLikeEntry = isEntryHeader(content, nextLine, hadBullet);

      if (looksLikeEntry) {
        const peran = parts[0] ?? content;
        let rest = parts.slice(1).join(" | ").trim();
        let period = parsePeriod(rest);
        if (period.matched) rest = rest.replace(period.matched, "").trim();

        cv.pengalamanOrganisasi.push({
          id: `organisasi-${cv.pengalamanOrganisasi.length + 1}`,
          peran: peran.replace(/\s+/g, " ").trim(),
          organisasi: rest,
          mulai: period.mulai,
          selesai: period.selesai,
          poin: [],
        });
        current = {
          kind: "organisasi",
          index: cv.pengalamanOrganisasi.length - 1,
        };
        continue;
      }

      if (!current) continue;
      const entry = cv.pengalamanOrganisasi[current.index];

      if (isPeriodLine(content) && !entry.mulai && !entry.selesai) {
        const period = parsePeriod(content);
        entry.mulai = period.mulai;
        entry.selesai = period.selesai;
        continue;
      }

      if (!entry.deskripsi && content.length > 140) {
        entry.deskripsi = content;
      }

      addPoint(entry, content, bulletMode, hadBullet);
      continue;
    }
  }

  cv.header = {
    ...cv.header,
    ...parseHeader(headerLines, input.filename),
  };
  cv.profil = profileLines
    .join(" ")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,])/g, "$1")
    .trim();

  if (input.photo) cv.header.foto = input.photo;

  // Format yang tidak dikenali tetap diberi ringkasan agar bisa diedit.
  if (
    !cv.profil &&
    cv.pendidikan.length === 0 &&
    cv.pengalamanKerja.length === 0 &&
    cv.pengalamanOrganisasi.length === 0
  ) {
    cv.profil = lines
      .filter((line) => !headerLines.includes(line))
      .join(" ")
      .slice(0, 1200);
  }

  return cv;
}
