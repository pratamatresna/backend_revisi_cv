import { describe, expect, it } from "vitest";
import { buildMockAnalysis } from "../services/ai/mock.js";
import { checkGuardrail } from "../services/ai/guardrail.service.js";
import { normalizeSectionOrder } from "../services/document/exportCv.js";
import { buildFileName } from "../utils/filename.js";
import { FIELD_SEED } from "../seed/fields.seed.js";
import { SAMPLE_CV } from "../seed/sample-cv.js";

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
