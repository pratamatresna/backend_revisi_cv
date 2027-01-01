import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildMockAnalysis } from "../services/ai/mock.js";
import {
  buildFallbackCv,
  groundGenerated,
  normalizeGeneratedCv,
} from "../services/ai/generate.service.js";
import { heuristicExtract } from "../services/ai/heuristicExtract.js";
import { mockRewriteText } from "../services/ai/heuristic.js";
import { checkGuardrail } from "../services/ai/guardrail.service.js";
import { toFirstPersonProfile } from "../utils/language.js";
import {
  applyDecisions,
  normalizeSectionOrder,
} from "../services/document/exportCv.js";
import { encodePng } from "../services/document/photo.service.js";
import { buildFileName } from "../utils/filename.js";
import { FIELD_SEED } from "../seed/fields.seed.js";
import { rewriteSchema } from "../validators/cv.validator.js";
import { SAMPLE_CV } from "../seed/sample-cv.js";
import type { CV } from "../types/cv.js";

describe("guardrail", () => {
  it("menolak angka yang tidak ada di teks asli", () => {
    const result = checkGuardrail(
      "Mengelola 3 proyek",
      "Mengelola 5 proyek",
    );
    expect(result.ok).toBe(false);
    expect(result.violations.join(" ")).toContain("5");
  });

  it("menerima revisi yang mempertahankan fakta", () => {
    const result = checkGuardrail(
      "Mengelola 3 proyek",
      "Mengelola 3 proyek lintas fungsi secara terukur.",
    );
    expect(result.ok).toBe(true);
  });

  it("menolak hasil kosong", () => {
    expect(checkGuardrail("Teks asli", "   ").ok).toBe(false);
  });
});

describe("normalizeSectionOrder", () => {
  it("membuang bagian tidak dikenal dan menambahkan yang hilang", () => {
    const order = normalizeSectionOrder(["keahlian", "profil", "unknown"]);
    expect(order[0]).toBe("keahlian");
    expect(order[1]).toBe("profil");
    expect(order).toContain("pengalamanKerja");
    expect(order).toContain("pendidikan");
    expect(order).toContain("pengalamanOrganisasi");
    expect(order).not.toContain("unknown");
  });
});

describe("buildMockAnalysis", () => {
  it("memberi skor untuk setiap poin CV", () => {
    const field = FIELD_SEED.find((item) => item.slug === "ui-ux");
    expect(field).toBeDefined();

    const analysis = buildMockAnalysis(SAMPLE_CV, field!);
    const totalPoints = [
      ...SAMPLE_CV.pendidikan,
      ...SAMPLE_CV.pengalamanKerja,
      ...SAMPLE_CV.pengalamanOrganisasi,
    ].reduce((total, entry) => total + entry.poin.length, 0);

    expect(analysis.poin).toHaveLength(totalPoints);
    expect(analysis.profil.skor).toBeGreaterThan(0);
    expect(analysis.keahlian.urutan.length).toBeGreaterThan(0);
  });
});

describe("buildFileName", () => {
  it("membuat nama file aman", () => {
    expect(buildFileName("Raka Pratama", "UI/UX Designer", "pdf")).toBe(
      "CV_Raka-Pratama_UIUX-Designer.pdf",
    );
  });
});

describe("heuristicExtract", () => {
  const text = `Muhammad Agung Pratama Tresna
Kontak : (+62) 822 9987 0842
Email : pratama.tresna08@gmail.com
LinkedIn : https://www.linkedin.com/in/muhammad-agung-pratama-tresna/
Portofolio : https://pratamatresna.github.io/portfolio-tailwindcss/
Domisili : Jakarta Selatan

PROFIL
Lulusan Teknik Komputer dari Universitas Syiah Kuala.

PENDIDIKAN
Sarjana Teknik Komputer | 2023
• IPK : 3.56/ 4.00
Bidang | Teknologi Multimedia

PENGALAMAN KERJA
Elite Educator PT Alhazen academy | Jakarta selatan
Juli 2025 – Sekarang
• Mengajar konsep dasar pemrograman dan membimbing penyelesaian masalah IT.
• Memberikan instruksi berbagai bahasa pemrograman.

UI/UX Design PT Sofco Graha | Jakarta pusat
Februari 2025 - Juli 2025
• Melakukan riset pengguna dan pengujian kegunaan aplikasi.

PENGALAMAN ORGANISASI
Anggota | HIMATEKKOM April 2021 – April 2023
Sebagai anggota aktif HIMATEKKOM, saya bertanggung jawab atas desain feed Instagram resmi.

KEAHLIAN
Bahasa : Indonesia, English
Software : Microsoft Office, Figma
Portofolio : https://pratamatresna.github.io/portfolio-tailwindcss/
Lainnya : Data Science | Problem-Solving`;

  it("mengambil nama asli, kontak, dan periode dengan benar", () => {
    const cv = heuristicExtract({ text, filename: "CV_Lain.pdf" });
    expect(cv.header.nama).toBe("Muhammad Agung Pratama Tresna");
    expect(cv.header.nama).not.toBe("Raka Pratama");
    expect(cv.header.email).toBe("pratama.tresna08@gmail.com");
    expect(cv.header.domisili).toBe("Jakarta Selatan");
    expect(cv.profil).toContain("Universitas Syiah Kuala");
    expect(cv.pendidikan[0].bidang).toBe("Teknologi Multimedia");
    expect(cv.pengalamanKerja[0]).toMatchObject({
      jabatan: "Elite Educator",
      perusahaan: "PT Alhazen academy",
      mulai: "Juli 2025",
      selesai: "Sekarang",
    });
    expect(cv.pengalamanKerja[1]).toMatchObject({
      jabatan: "UI/UX Design",
      perusahaan: "PT Sofco Graha",
      mulai: "Februari 2025",
      selesai: "Juli 2025",
    });
    expect(cv.pengalamanOrganisasi).toHaveLength(1);
    expect(cv.pengalamanOrganisasi[0].organisasi).toBe("HIMATEKKOM");
    expect(cv.keahlian.software).toContain("Figma");
  });

  it("menyimpan foto yang diberikan ke header tanpa ditimpa", () => {
    const photo = "data:image/png;base64,AAAA";
    const cv = heuristicExtract({ text, photo });
    expect(cv.header.foto).toBe(photo);
  });

  it("memakai nama dari nama file bila badan teks tidak memuat nama", () => {
    const cv = heuristicExtract({
      text: "PROFIL\nHanya ringkasan tanpa nama.\n",
      filename: "CV_Budi_Santoso.pdf",
    });
    expect(cv.header.nama).toBe("Budi Santoso");
  });
});

describe("applyDecisions", () => {
  function baseCv(): CV {
    return {
      header: {
        nama: "Muhammad Agung Pratama Tresna",
        kontak: "08",
        email: "a@b.c",
        domisili: "Jakarta",
      },
      profil: "Profil asli",
      profilKeputusan: "pakai-asli",
      pendidikan: [
        {
          id: "p1",
          gelar: "Sarjana",
          tahun: "2023",
          poin: [{ id: "pt1", teksAsli: "IPK 3.56", keputusan: "buang" }],
        },
      ],
      pengalamanKerja: [
        {
          id: "k1",
          jabatan: "Admin",
          perusahaan: "PT A",
          lokasi: "Jakarta",
          mulai: "2023",
          selesai: "2024",
          poin: [
            { id: "kp1", teksAsli: "Poin tidak relevan", keputusan: "buang" },
          ],
        },
        {
          id: "k2",
          jabatan: "Guru",
          perusahaan: "PT B",
          lokasi: "Jakarta",
          mulai: "2024",
          selesai: "2025",
          poin: [
            {
              id: "kp2",
              teksAsli: "Mengajar",
              teksRevisi: "Mengajar pemrograman dasar",
              keputusan: "terima-revisi",
            },
            { id: "kp3", teksAsli: "Buang", keputusan: "buang" },
          ],
        },
      ],
      pengalamanOrganisasi: [
        {
          id: "o1",
          peran: "Anggota",
          organisasi: "Himatekkom",
          mulai: "2021",
          selesai: "2023",
          poin: [{ id: "op1", teksAsli: "Konten", keputusan: "buang" }],
        },
        {
          id: "o2",
          peran: "Anggota",
          organisasi: "Seulanga",
          mulai: "2021",
          selesai: "2023",
          deskripsi: "Paragraf organisasi.",
          poin: [{ id: "op2", teksAsli: "Konten", keputusan: "buang" }],
        },
      ],
      keahlian: { bahasa: [], software: [], lainnya: [] },
    };
  }

  it("membuang poin dan menyembunyikan entri kerja yang kosong", () => {
    const result = applyDecisions(baseCv(), []);
    expect(result.cv.pengalamanKerja).toHaveLength(1);
    expect(result.cv.pengalamanKerja[0].id).toBe("k2");
    expect(result.cv.pengalamanKerja[0].poin).toHaveLength(1);
    expect(result.cv.pengalamanKerja[0].poin[0].teksAsli).toBe(
      "Mengajar pemrograman dasar",
    );
    // Pendidikan tetap ada meski poinnya dibuang.
    expect(result.cv.pendidikan).toHaveLength(1);
    expect(result.cv.pendidikan[0].poin).toHaveLength(0);
  });

  it("mempertahankan organisasi yang masih punya deskripsi", () => {
    const result = applyDecisions(baseCv(), []);
    expect(result.cv.pengalamanOrganisasi).toHaveLength(1);
    expect(result.cv.pengalamanOrganisasi[0].id).toBe("o2");
  });
});

describe("generate CV dari deskripsi", () => {
  const description = `SHEILLA CUT AGUSTINA

PROFIL SINGKAT

Saya merupakan lulusan SMA yang memiliki semangat kerja tinggi, disiplin, jujur, dan bertanggung jawab. Memiliki kemauan kuat untuk belajar hal baru, mengembangkan kemampuan diri, serta beradaptasi dengan lingkungan kerja. Mampu bekerja secara individu maupun dalam tim, mudah menerima arahan, dan memiliki komitmen untuk menyelesaikan pekerjaan dengan baik. Saya siap bekerja keras, menerima tantangan, serta memberikan kontribusi dan kinerja terbaik bagi perusahaan.`;

  it("menyusun CV fallback sesuai deskripsi pengguna", () => {
    const cv = buildFallbackCv(description);
    expect(cv.header.nama).toBe("SHEILLA CUT AGUSTINA");
    expect(cv.header.nama).not.toBe("Raka Pratama");
    expect(cv.profil).toContain("lulusan SMA");
    expect(cv.pendidikan[0]).toMatchObject({ gelar: "SMA", poin: [] });
    expect(cv.keahlian.lainnya).toEqual(
      expect.arrayContaining([
        "Disiplin",
        "Jujur",
        "Tanggung Jawab",
        "Kerja Sama Tim",
        "Adaptif",
        "Kemauan Belajar",
      ]),
    );
    expect(cv.header.foto).toBeUndefined();
    // Deskripsi singkat dilengkapi pengalaman & organisasi yang bisa dihapus.
    expect(cv.pengalamanKerja).toHaveLength(1);
    expect(cv.pengalamanKerja[0].poin.length).toBeGreaterThan(0);
    expect(cv.pengalamanOrganisasi).toHaveLength(1);
    expect(cv.profil.length).toBeGreaterThan(450);
  });

  it("menghasilkan CV berbahasa Inggris bila deskripsinya Inggris", () => {
    const cv = buildFallbackCv(
      "JOHN DOE\n\nPROFILE\n\nI am a high school graduate with a strong work ethic. I am disciplined, honest, and responsible, and I work independently and in a team.",
    );
    expect(cv.bahasa).toBe("en");
    expect(cv.header.nama).toBe("JOHN DOE");
    expect(cv.profil).toMatch(/strong work ethic|disciplined/i);
    expect(cv.profil.length).toBeGreaterThan(400);
    expect(cv.profil).not.toMatch(/\bSaya\b/);
    expect(cv.pendidikan[0]?.gelar).toBe("High School");
    expect(cv.pengalamanKerja[0]?.jabatan).toBe("Administrative Staff");
    expect(cv.pengalamanKerja[0]?.poin[0]?.teksAsli).toMatch(
      /Organized documents/,
    );
    expect(cv.pengalamanOrganisasi[0]?.peran).toBe("Active Member");
    expect(cv.keahlian.lainnya).toEqual(
      expect.arrayContaining(["Strong Work Ethic", "Discipline", "Honest"]),
    );
  });

  it("memasang foto hanya bila pengguna memberikannya", () => {
    const photo = "data:image/png;base64,AAAA";
    const cv = buildFallbackCv(description, photo);
    expect(cv.header.foto).toBe(photo);
  });

  it("tetap membaca nama dan profil tanpa judul bagian", () => {
    const cv = buildFallbackCv(
      "Sheilla Cut Agustina\nSaya lulusan SMA yang disiplin dan siap bekerja keras.",
    );
    expect(cv.header.nama).toBe("Sheilla Cut Agustina");
    expect(cv.profil).toContain("disiplin");
    expect(cv.pendidikan[0]?.gelar).toBe("SMA");
  });

  it("menormalkan JSON keluaran LLM yang tidak lengkap", () => {
    const cv = normalizeGeneratedCv({
      header: { nama: "Sheilla Cut Agustina" },
      profil: "Profil singkat.",
      keahlian: { lainnya: "Disiplin, Jujur" },
    });
    expect(cv.header.nama).toBe("Sheilla Cut Agustina");
    expect(cv.profil).toBe("Profil singkat.");
    expect(cv.keahlian.lainnya).toEqual(["Disiplin", "Jujur"]);
    expect(cv.pendidikan).toEqual([]);
    expect(cv.pengalamanKerja).toEqual([]);
  });

  it("membuang nama, kontak, gelar, dan software karangan tetapi mempertahankan pengalaman tambahan AI", () => {
    const fallback = buildFallbackCv(description);
    const parsed = normalizeGeneratedCv({
      header: { nama: "Raka Pratama", kontak: "08123456789" },
      profil:
        "Profesional berpengalaman di bidang keuangan dengan banyak prestasi.",
      pendidikan: [
        { gelar: "S2 Manajemen", institusi: "Universitas Palsu" },
      ],
      pengalamanKerja: [
        {
          jabatan: "Manager",
          perusahaan: "PT Palsu",
          poin: [{ teksAsli: "Memimpin tim" }],
        },
      ],
      keahlian: {
        software: ["Microsoft Excel"],
        lainnya: ["Disiplin", "Komunikasi"],
      },
    });

    const cv = groundGenerated(parsed, fallback, description);
    expect(cv.header.nama).toBe("SHEILLA CUT AGUSTINA");
    expect(cv.header.kontak).toBe("");
    expect(cv.profil).toBe(fallback.profil);
    expect(cv.pendidikan[0]?.gelar).toBe("SMA");
    expect(cv.pengalamanKerja[0]?.jabatan).toBe("Manager");
    expect(cv.pengalamanKerja[0]?.poin[0]?.teksAsli).toBe("Memimpin tim");
    expect(cv.pengalamanOrganisasi[0]?.peran).toBe("Anggota Aktif");
    expect(cv.keahlian.software).toEqual([]);
    expect(cv.keahlian.lainnya).toContain("Disiplin");
    expect(cv.header.foto).toBeUndefined();
  });

  it("mempertahankan kapitalisasi nama persis seperti input pengguna", () => {
    const fallback = buildFallbackCv(description);
    const parsed = normalizeGeneratedCv({
      header: { nama: "Sheilla Cut Agustina" },
      profil: fallback.profil,
    });
    const cv = groundGenerated(parsed, fallback, description);
    expect(cv.header.nama).toBe("SHEILLA CUT AGUSTINA");
  });

  it("memaksa bahasa Inggris untuk deskripsi berbahasa Inggris", () => {
    const english =
      "JOHN DOE\n\nPROFILE\n\nI am a high school graduate with a strong work ethic. I am disciplined, honest, and responsible, and I work independently and in a team.";
    const fallback = buildFallbackCv(english);
    const parsed = normalizeGeneratedCv({
      bahasa: "id",
      header: { nama: "John Doe" },
      profil: "Lulusan SMA yang disiplin.",
      keahlian: { lainnya: ["Discipline"] },
    });
    const cv = groundGenerated(parsed, fallback, english);
    expect(cv.bahasa).toBe("en");
    expect(cv.pendidikan[0]?.gelar).toBe("High School");
    expect(cv.pengalamanKerja[0]?.jabatan).toBe("Administrative Staff");
  });

  it("menulis ulang poin CV Inggris dalam bahasa Inggris", () => {
    const english =
      "JOHN DOE\n\nPROFILE\n\nI am a high school graduate with a strong work ethic. I am disciplined, honest, and responsible, and I work independently and in a team.";
    const cv = buildFallbackCv(english);
    const umum = FIELD_SEED.find((field) => field.slug === "umum")!;
    const revised = mockRewriteText(cv, umum, {
      kind: "point",
      section: "pengalamanKerja",
      entryId: "kerja-1",
      pointId: "kerja-1-p1",
    });
    expect(revised).toMatch(/to support the requirements/);
    expect(revised).not.toMatch(/untuk mendukung/);
  });

  it("menyediakan bidang umum dengan urutan template CV", () => {
    const umum = FIELD_SEED.find((field) => field.slug === "umum");
    expect(umum).toBeDefined();
    expect(umum?.urutanBagian).toEqual([
      "profil",
      "pendidikan",
      "pengalamanKerja",
      "pengalamanOrganisasi",
      "keahlian",
    ]);
  });
});

describe("encodePng", () => {
  it("menghasilkan signature PNG dan IHDR yang benar", () => {
    const png = encodePng(Buffer.alloc(4 * 4 * 3, 255), 4, 4, 3);
    expect([...png.subarray(0, 8)]).toEqual([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    expect(png.subarray(12, 16).toString("latin1")).toBe("IHDR");
    expect(png.readUInt32BE(16)).toBe(4);
    expect(png.readUInt32BE(20)).toBe(4);
  });
});

describe("ekstraksi foto PDF nyata", () => {
  const pdfPath =
    "/Users/zyrant/Downloads/CV_Muhammad Agung Pratama Tresna.pdf";

  it.skipIf(!existsSync(pdfPath))(
    "mengambil foto profil dari CV PDF pengguna",
    async () => {
      const { extractPhotoFromPdf } = await import(
        "../services/document/photo.service.js"
      );
      const photo = extractPhotoFromPdf(readFileSync(pdfPath));
      expect(photo).toBeDefined();
      expect(photo).toMatch(/^data:image\/(png|jpeg);base64,/);
      expect(photo!.length).toBeGreaterThan(5_000);
    },
  );
});

describe("mode bahasa dan permintaan revisi", () => {
  it("mode bahasa Inggris memaksa template pengalaman berbahasa Inggris", () => {
    const cv = buildFallbackCv(
      "SHEILLA CUT AGUSTINA\n\nPROFIL SINGKAT\n\nSaya lulusan SMA yang disiplin, jujur, dan bertanggung jawab.",
      undefined,
      "en",
    );
    expect(cv.bahasa).toBe("en");
    expect(cv.pengalamanKerja[0]?.jabatan).toBe("Administrative Staff");
    expect(cv.pengalamanOrganisasi[0]?.peran).toBe("Active Member");
    expect(cv.keahlian.lainnya).toContain("Discipline");
  });

  it("mode bahasa Indonesia memahami jenjang pendidikan dari deskripsi Inggris", () => {
    const cv = buildFallbackCv(
      "JOHN DOE\n\nI am a high school graduate with a strong work ethic.",
      undefined,
      "id",
    );
    expect(cv.bahasa).toBe("id");
    expect(cv.pendidikan[0]?.gelar).toBe("SMA");
    expect(cv.pengalamanKerja[0]?.jabatan).toBe("Staf Administrasi");
  });

  it("menerima permintaan revisi pengguna pada schema rewrite", () => {
    const parsed = rewriteSchema.safeParse({
      cv: SAMPLE_CV,
      fieldId: "umum",
      jobDescription: "",
      target: { kind: "profile" },
      instruction: "Buat lebih formal dan tekankan pelayanan pelanggan",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.instruction).toContain("lebih formal");
    }
  });

  it("guardrail berbahasa Inggris untuk CV Inggris", () => {
    const result = checkGuardrail(
      "Managed 3 projects",
      "Managed 5 projects",
      "en",
    );
    expect(result.ok).toBe(false);
    expect(result.violations.join(" ")).toContain("not in the original");
  });
});

describe("urutan bagian CV sesuai keinginan pengguna", () => {
  it("mempertahankan urutan bagian kustom saat ekspor", () => {
    const customOrder = [
      "pendidikan",
      "keahlian",
      "profil",
      "pengalamanKerja",
      "pengalamanOrganisasi",
    ] as const;
    const cv = { ...structuredClone(SAMPLE_CV), urutanBagian: [...customOrder] };
    const result = applyDecisions(cv, []);
    expect(result.order).toEqual([...customOrder]);
    expect(result.cv.urutanBagian).toEqual([...customOrder]);
  });

  it("memakai urutan eksplisit versi lebih dulu", () => {
    const cv = { ...structuredClone(SAMPLE_CV), urutanBagian: ["keahlian"] };
    const result = applyDecisions(cv as CV, ["pendidikan", "profil"]);
    expect(result.order.slice(0, 2)).toEqual(["pendidikan", "profil"]);
  });
});

describe("profil sudut pandang orang pertama", () => {
  it("mengubah dia/ia/nama menjadi saya dalam bahasa Indonesia", () => {
    const result = toFirstPersonProfile(
      "Dia adalah lulusan SMA yang disiplin. Ia mampu bekerja dalam tim. Budi juga cepat belajar.",
      "id",
      "Budi",
    );
    expect(result.startsWith("Saya")).toBe(true);
    expect(result).not.toMatch(/\b(dia|ia|beliau|budi)\b/i);
    expect(result).toContain("Saya mampu");
    expect(result).toContain("Saya juga cepat belajar");
  });

  it("mengubah he/she/his/her menjadi I/my dalam bahasa Inggris", () => {
    const result = toFirstPersonProfile(
      "She is a disciplined graduate. Her strengths are honesty and teamwork.",
      "en",
      "Jane Doe",
    );
    expect(result).toContain("I am a disciplined graduate.");
    expect(result).toContain("My strengths");
    expect(result).not.toMatch(/\b(she|her|he|his)\b/i);
  });

  it("memaksa profil yang belum orang pertama menjadi I am / Saya", () => {
    expect(toFirstPersonProfile("Disciplined and honest.", "en")).toBe(
      "I am disciplined and honest.",
    );
    expect(toFirstPersonProfile("Disiplin dan jujur.", "id")).toBe(
      "Saya disiplin dan jujur.",
    );
  });
});
