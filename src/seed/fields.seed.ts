import type { TargetField } from "../types/cv.js";

const defaultOrder = [
  "profil",
  "pengalamanKerja",
  "keahlian",
  "pendidikan",
  "pengalamanOrganisasi",
];

const templateOrder = [
  "profil",
  "pendidikan",
  "pengalamanKerja",
  "pengalamanOrganisasi",
  "keahlian",
];

export const FIELD_SEED: TargetField[] = [
  {
    slug: "umum",
    nama: "Umum / Fresh Graduate",
    kataKunci: [
      "komunikasi",
      "kerja sama tim",
      "disiplin",
      "tanggung jawab",
      "kemauan belajar",
      "adaptif",
      "administrasi",
      "Microsoft Office",
    ],
    bagianUtama: ["profil", "keahlian"],
    // Mengikuti urutan bagian Template_cv.pdf.
    urutanBagian: templateOrder,
    gaya:
      "ringkas dan jujur; tonjolkan sikap kerja, kemauan belajar, dan kontribusi. Susunan mengikuti template CV umum: Profil, Pendidikan, Pengalaman Kerja, Pengalaman Organisasi, Keahlian",
    isActive: true,
  },
  {
    slug: "ui-ux",
    nama: "UI/UX Designer",
    kataKunci: [
      "wireframe",
      "prototype",
      "usability testing",
      "Figma",
      "user research",
      "design system",
      "user flow",
    ],
    bagianUtama: ["pengalamanKerja", "keahlian"],
    urutanBagian: defaultOrder,
    gaya:
      "hasil dan dampak terukur, fokus proses desain, riset pengguna, dan kolaborasi produk",
    isActive: true,
  },
  {
    slug: "it-support",
    nama: "IT Support",
    kataKunci: [
      "IT support",
      "troubleshooting",
      "hardware",
      "software",
      "maintenance",
      "jaringan",
      "helpdesk",
    ],
    bagianUtama: ["pengalamanKerja", "keahlian"],
    urutanBagian: defaultOrder,
    gaya:
      "fokus pada keandalan operasional, penyelesaian masalah teknis, dan respons cepat",
    isActive: true,
  },
  {
    slug: "web-developer",
    nama: "Web Developer",
    kataKunci: [
      "React",
      "JavaScript",
      "TypeScript",
      "Node.js",
      "HTML",
      "CSS",
      "API",
      "frontend",
    ],
    bagianUtama: ["pengalamanKerja", "keahlian"],
    urutanBagian: defaultOrder,
    gaya:
      "fokus pada implementasi teknis, kualitas kode, performa, dan pengalaman pengguna",
    isActive: true,
  },
  {
    slug: "data-ai",
    nama: "Data / AI-ML",
    kataKunci: [
      "Python",
      "machine learning",
      "deep learning",
      "TensorFlow",
      "PyTorch",
      "data science",
      "SQL",
    ],
    bagianUtama: ["pengalamanKerja", "keahlian"],
    urutanBagian: defaultOrder,
    gaya:
      "fokus pada analisis data, eksperimen model, metrik, dan dampak bisnis",
    isActive: true,
  },
  {
    slug: "cybersecurity",
    nama: "Cybersecurity",
    kataKunci: [
      "security audit",
      "vulnerability",
      "penetration testing",
      "network security",
      "security scanning",
      "risk assessment",
    ],
    bagianUtama: ["pengalamanKerja", "keahlian"],
    urutanBagian: defaultOrder,
    gaya:
      "fokus pada identifikasi risiko, mitigasi, dan dokumentasi temuan keamanan",
    isActive: true,
  },
  {
    slug: "pengajar",
    nama: "Pengajar / Tutor Pemrograman",
    kataKunci: [
      "mengajar",
      "tutor",
      "kurikulum",
      "materi",
      "mentoring",
      "Python",
      "evaluasi",
    ],
    bagianUtama: ["pengalamanKerja", "keahlian"],
    urutanBagian: defaultOrder,
    gaya:
      "fokus pada penyampaian materi, pendampingan siswa, dan hasil belajar",
    isActive: true,
  },
  {
    slug: "admin-logistik",
    nama: "Admin / Logistik / Warehouse",
    kataKunci: [
      "inventaris",
      "logistik",
      "gudang",
      "stok",
      "laporan",
      "administrasi",
      "pengiriman",
    ],
    bagianUtama: ["pengalamanKerja", "keahlian"],
    urutanBagian: defaultOrder,
    gaya:
      "fokus pada ketelitian administrasi, akurasi stok, dan efisiensi operasional",
    isActive: true,
  },
  {
    slug: "it-planning",
    nama: "IT Planning / Konsultan",
    kataKunci: [
      "IT master plan",
      "roadmap",
      "stakeholder",
      "infrastruktur",
      "strategi",
      "analisis kebutuhan",
    ],
    bagianUtama: ["pengalamanKerja", "keahlian"],
    urutanBagian: defaultOrder,
    gaya:
      "fokus pada perencanaan strategis, pemetaan kebutuhan, dan rekomendasi solusi",
    isActive: true,
  },
];
