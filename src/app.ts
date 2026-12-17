import express from "express";

// Entry yang dideteksi Vercel sebagai Express. Aplikasi asli (realApp.ts)
// dimuat dinamis agar kegagalan saat boot (env belum diisi, modul hilang, dll.)
// tetap menghasilkan respons JSON yang jelas, bukan 500 tanpa keterangan.
const app = express();

let realApp: express.Express | null = null;
let bootError: unknown = null;

const loading = import("./realApp.js")
  .then((mod) => {
    realApp = mod.default;
  })
  .catch((error) => {
    bootError = error;
    const message = error instanceof Error ? error.message : String(error);
    console.error("BOOT_ERROR:", message);
  });

app.use(async (req, res, next) => {
  await loading;

  if (!realApp) {
    const message =
      bootError instanceof Error
        ? bootError.message
        : "Aplikasi gagal dimuat karena kesalahan konfigurasi.";
    res.status(500).json({
      success: false,
      error: { code: "BOOT_ERROR", message },
      requestId: req.get("x-request-id") ?? null,
    });
    return;
  }

  realApp(req, res, next);
});

export default app;
