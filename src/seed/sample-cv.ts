import type { CV, Poin } from "../types/cv.js";

const p = (id: string, teksAsli: string): Poin => ({
  id,
  teksAsli,
  keputusan: "belum",
});

export const SAMPLE_CV: CV = {
  header: {
    nama: "Raka Pratama",
    kontak: "(+62) 812 0000 0000",
    email: "raka.pratama@example.com",
    linkedin: "https://www.linkedin.com/in/raka-pratama",
    portofolio: "https://rakapratama.example.com",
    domisili: "Jakarta Selatan",
  },
  profil:
    "Lulusan Teknik Komputer dengan minat kuat pada pengembangan produk digital, riset pengguna, dan implementasi teknis. Berpengalaman mengerjakan riset pengguna, merancang wireframe, membangun prototipe, serta mengajar pemrograman. Terbiasa berkolaborasi lintas fungsi dan menggunakan data untuk mengambil keputusan desain maupun teknis.",
  profilKeputusan: "belum",
  pendidikan: [
    {
      id: "edu-1",
      gelar: "Sarjana Teknik Komputer",
      tahun: "2023",
      institusi: "Universitas Nusantara",
      bidang: "Teknologi Multimedia",
      poin: [
        p("edu-1-p1", "IPK 3.56 / 4.00"),
        p("edu-1-p2", "Finalis PPK ORMAWA 2022"),
      ],
    },
  ],
  pengalamanKerja: [
    {
      id: "exp-uiux",
      jabatan: "UI/UX Design Intern",
      perusahaan: "PT Sofco Digital",
      lokasi: "Jakarta Pusat",
      mulai: "Februari 2025",
      selesai: "Juli 2025",
      poin: [
        p(
          "exp-uiux-p1",
          "Melakukan riset pengguna dan usability testing untuk memetakan kebutuhan pengguna.",
        ),
        p(
          "exp-uiux-p2",
          "Merancang wireframe, prototipe, dan antarmuka intuitif untuk alur kerja SDM.",
        ),
        p(
          "exp-uiux-p3",
          "Mengoptimalkan pengalaman pengguna melalui desain responsif dan mudah diakses.",
        ),
      ],
    },
    {
      id: "exp-teach",
      jabatan: "Elite Educator",
      perusahaan: "PT Alhazen Academy",
      lokasi: "Jakarta Selatan",
      mulai: "Juli 2025",
      selesai: "Sekarang",
      poin: [
        p(
          "exp-teach-p1",
          "Mengajar konsep dasar pemrograman dan membimbing penyelesaian masalah IT.",
        ),
        p(
          "exp-teach-p2",
          "Memberikan instruksi Python dan React JS melalui materi terstruktur dan proyek praktis.",
        ),
        p(
          "exp-teach-p3",
          "Mentoring siswa dalam menerapkan kode pada kasus nyata.",
        ),
      ],
    },
    {
      id: "exp-warehouse",
      jabatan: "Admin Warehouse",
      perusahaan: "PT Sena May Sejahtera",
      lokasi: "Tangerang",
      mulai: "November 2023",
      selesai: "Desember 2024",
      poin: [
        p(
          "exp-warehouse-p1",
          "Mengelola inventaris serta mencatat arus barang masuk dan keluar.",
        ),
        p(
          "exp-warehouse-p2",
          "Mengawasi stok, pengiriman, dan penerimaan barang bersama tim logistik dan produksi.",
        ),
        p(
          "exp-warehouse-p3",
          "Menyusun laporan gudang harian, mingguan, dan bulanan.",
        ),
      ],
    },
    {
      id: "exp-itplan",
      jabatan: "IT Master Plan Drafting Team",
      perusahaan: "Universitas Nusantara",
      lokasi: "Banda Aceh",
      mulai: "September 2024",
      selesai: "Oktober 2024",
      poin: [
        p(
          "exp-itplan-p1",
          "Menyusun strategi IT jangka panjang dan peta jalan teknologi.",
        ),
        p(
          "exp-itplan-p2",
          "Berkolaborasi dengan pemangku kepentingan untuk analisis kebutuhan dan pemetaan infrastruktur.",
        ),
        p(
          "exp-itplan-p3",
          "Mengevaluasi teknologi dan mengusulkan solusi untuk optimalisasi operasional.",
        ),
      ],
    },
    {
      id: "exp-lab",
      jabatan: "Asisten Laboratorium",
      perusahaan: "Universitas Nusantara",
      lokasi: "Banda Aceh",
      mulai: "Agustus 2021",
      selesai: "Agustus 2023",
      poin: [
        p(
          "exp-lab-p1",
          "Membantu pengajaran Python Dasar untuk mahasiswa.",
        ),
        p(
          "exp-lab-p2",
          "Membimbing mahasiswa memahami konsep dasar pemrograman melalui latihan praktis.",
        ),
      ],
    },
    {
      id: "exp-itsupport",
      jabatan: "IT Support Intern",
      perusahaan: "PT Buana Tunas Sejahtera",
      lokasi: "Kapuas Hulu, Kalimantan Barat",
      mulai: "Agustus 2022",
      selesai: "Desember 2022",
      poin: [
        p(
          "exp-itsupport-p1",
          "Mengelola pemeliharaan perangkat keras dan lunak.",
        ),
        p(
          "exp-itsupport-p2",
          "Melakukan pemantauan, perawatan rutin, dan troubleshooting perangkat.",
        ),
        p(
          "exp-itsupport-p3",
          "Memberikan dukungan teknis responsif kepada pengguna.",
        ),
      ],
    },
    {
      id: "exp-mta",
      jabatan: "Microcredential Teaching Assistant",
      perusahaan: "Universitas Nusantara",
      lokasi: "Banda Aceh",
      mulai: "November 2021",
      selesai: "Desember 2021",
      poin: [
        p(
          "exp-mta-p1",
          "Menyusun dan mengajarkan materi deep learning menggunakan TensorFlow, Keras, dan PyTorch.",
        ),
        p(
          "exp-mta-p2",
          "Membuat contoh kode, latihan, serta umpan balik untuk mahasiswa.",
        ),
        p(
          "exp-mta-p3",
          "Membantu penilaian dan konsultasi mahasiswa.",
        ),
      ],
    },
  ],
  pengalamanOrganisasi: [
    {
      id: "org-himatekkom",
      peran: "Anggota",
      organisasi: "HIMATEKKOM",
      mulai: "April 2021",
      selesai: "April 2023",
      poin: [
        p(
          "org-himatekkom-p1",
          "Merancang konten feed Instagram resmi organisasi.",
        ),
        p(
          "org-himatekkom-p2",
          "Meningkatkan interaksi audiens melalui konten visual yang informatif.",
        ),
      ],
    },
    {
      id: "org-seulanga",
      peran: "Anggota",
      organisasi: "SEULANGA",
      mulai: "April 2021",
      selesai: "April 2023",
      poin: [
        p(
          "org-seulanga-p1",
          "Berpartisipasi dalam proyek audit keamanan kampus.",
        ),
        p(
          "org-seulanga-p2",
          "Melakukan security scanning dan analisis kerentanan situs kampus.",
        ),
      ],
    },
  ],
  keahlian: {
    bahasa: ["Bahasa Indonesia (Native)", "English (Intermediate)"],
    software: [
      "Microsoft Office",
      "Microsoft Excel",
      "Google Suite",
      "Arduino IDE",
      "GitHub",
      "Visual Studio Code",
      "Figma",
      "Canva",
    ],
    portofolio: "https://rakapratama.example.com",
    lainnya: [
      "HTML",
      "CSS",
      "JavaScript",
      "ReactJS",
      "NodeJS",
      "PostgreSQL",
      "MySQL",
      "Data Science",
      "UI/UX Design",
      "Machine Learning",
      "Deep Learning",
      "Problem-Solving",
      "Pemeograman PLC",
    ],
  },
};
