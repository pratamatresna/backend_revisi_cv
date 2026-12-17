import { deflateSync, inflateSync } from "node:zlib";
import mammoth from "mammoth";
import { logWarn } from "../../utils/logger.js";

const MAX_PHOTO_BYTES = 1_400_000;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer: Buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, "latin1");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

/** Encoder PNG minimal tanpa dependensi untuk piksel RGB/gray mentah dari PDF. */
export function encodePng(
  pixels: Buffer,
  width: number,
  height: number,
  channels: 1 | 3,
): Buffer {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = channels === 3 ? 2 : 0; // color type: truecolor / grayscale
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * channels;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter none
    pixels.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(raw, { level: 6 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

type PdfImage = {
  order: number;
  width: number;
  height: number;
  dataUrl: string;
  hasSmask: boolean;
};

function readDict(bin: string, start: number) {
  let depth = 0;
  let index = start;
  while (index < bin.length - 1) {
    if (bin.startsWith("<<", index)) {
      depth += 1;
      index += 2;
    } else if (bin.startsWith(">>", index)) {
      depth -= 1;
      index += 2;
      if (depth === 0) return { text: bin.slice(start, index), end: index };
    } else {
      index += 1;
    }
  }
  return null;
}

function numberField(dict: string, name: string) {
  const match = new RegExp(`/${name}\\s+(\\d+)`).exec(dict);
  return match ? Number(match[1]) : null;
}

function readStreamData(bin: string, buffer: Buffer, dict: string, dictEnd: number) {
  const streamIndex = bin.indexOf("stream", dictEnd);
  if (streamIndex < 0) return null;
  let dataStart = streamIndex + 6;
  if (bin[dataStart] === "\r") dataStart += 1;
  if (bin[dataStart] === "\n") dataStart += 1;

  const lengthMatch = /\/Length\s+(\d+)(\s+\d+\s+R)?/.exec(dict);
  if (lengthMatch && !lengthMatch[2]) {
    const length = Number(lengthMatch[1]);
    if (length > 0 && dataStart + length <= buffer.length) {
      return buffer.subarray(dataStart, dataStart + length);
    }
  }

  const endIndex = bin.indexOf("endstream", dataStart);
  if (endIndex < 0) return null;
  let dataEnd = endIndex;
  if (bin[dataEnd - 1] === "\n") dataEnd -= 1;
  if (bin[dataEnd - 1] === "\r") dataEnd -= 1;
  return buffer.subarray(dataStart, dataEnd);
}

function decodeImage(
  buffer: Buffer,
  bin: string,
  dict: string,
  dictEnd: number,
  width: number,
  height: number,
): string | null {
  if (/\/ImageMask\s+true/i.test(dict)) return null;
  if (/\/BitsPerComponent\s+(?!8\b)\d+/.test(dict)) return null;

  const isJpeg = /\/DCTDecode\b/.test(dict);
  const isFlate = /\/FlateDecode\b/.test(dict);

  // Filter campuran (mis. [/FlateDecode /DCTDecode]) jarang untuk foto CV.
  if (isJpeg && isFlate) return null;

  const data = readStreamData(bin, buffer, dict, dictEnd);
  if (!data || data.length === 0) return null;

  if (isJpeg) {
    if (data.length > MAX_PHOTO_BYTES) return null;
    if (data[0] !== 0xff || data[1] !== 0xd8) return null;
    return `data:image/jpeg;base64,${data.toString("base64")}`;
  }

  if (!isFlate) return null;

  let raw: Buffer;
  try {
    raw = inflateSync(data);
  } catch {
    return null;
  }

  const pixels = width * height;
  let channels: 1 | 3 | null = null;
  if (raw.length === pixels * 3) channels = 3;
  else if (raw.length === pixels) channels = 1;
  else if (raw.length === pixels * 4) {
    // RGBA atau CMYK; asumsikan RGBA dan buang alpha.
    const rgb = Buffer.alloc(pixels * 3);
    for (let i = 0; i < pixels; i += 1) {
      rgb[i * 3] = raw[i * 4];
      rgb[i * 3 + 1] = raw[i * 4 + 1];
      rgb[i * 3 + 2] = raw[i * 4 + 2];
    }
    raw = rgb;
    channels = 3;
  }
  if (!channels) return null;

  const png = encodePng(raw, width, height, channels);
  if (png.length > MAX_PHOTO_BYTES) return null;
  return `data:image/png;base64,${png.toString("base64")}`;
}

export function extractPhotoFromPdf(buffer: Buffer): string | undefined {
  try {
    const bin = buffer.toString("latin1");
    const pattern = /\/Subtype\s*\/Image/g;
    const candidates: PdfImage[] = [];
    let match: RegExpExecArray | null;
    let order = 0;

    while ((match = pattern.exec(bin)) !== null) {
      order += 1;
      const dictStart = bin.lastIndexOf("<<", match.index);
      if (dictStart < 0) continue;
      const dict = readDict(bin, dictStart);
      if (!dict) continue;

      const width = numberField(dict.text, "Width");
      const height = numberField(dict.text, "Height");
      if (!width || !height || width < 60 || height < 60) continue;
      if (width > 2000 || height > 2000) continue;

      let dataUrl: string | null = null;
      try {
        dataUrl = decodeImage(
          buffer,
          bin,
          dict.text,
          dict.end,
          width,
          height,
        );
      } catch (error) {
        logWarn("Gagal mendekode gambar PDF", {
          reason: error instanceof Error ? error.message : "unknown",
        });
      }
      if (!dataUrl) continue;

      candidates.push({
        order,
        width,
        height,
        dataUrl,
        hasSmask: /\/SMask\s+\d+\s+\d+\s+R/.test(dict.text),
      });
    }

    if (candidates.length === 0) return undefined;

    // Foto profil CV umumnya gambar pertama di halaman pertama dan berorientasi
    // potret. Utamakan kandidat potret pertama agar screenshot/ikon diabaikan.
    const portrait = candidates.find((item) => {
      const ratio = item.height / item.width;
      return (
        !item.hasSmask &&
        ratio >= 1.05 &&
        ratio <= 2.2 &&
        item.width >= 100 &&
        item.height >= 120
      );
    });
    if (portrait) return portrait.dataUrl;

    const reasonable = candidates.find(
      (item) => !item.hasSmask && item.width * item.height >= 12_000,
    );
    return (reasonable ?? candidates[0]).dataUrl;
  } catch (error) {
    logWarn("Ekstraksi foto PDF dilewati", {
      reason: error instanceof Error ? error.message : "unknown",
    });
    return undefined;
  }
}

export async function extractPhotoFromDocx(
  buffer: Buffer,
): Promise<string | undefined> {
  try {
    const images: { dataUrl: string; bytes: number; type: string }[] = [];

    await mammoth.convertToHtml(
      { buffer },
      {
        convertImage: mammoth.images.imgElement(async (image) => {
          const base64 = await image.read("base64");
          const bytes = Math.floor((base64.length * 3) / 4);
          const dataUrl = `data:${image.contentType};base64,${base64}`;
          images.push({ dataUrl, bytes, type: image.contentType });
          return { src: dataUrl };
        }),
      },
    );

    const supported = images.filter(
      (item) =>
        /^image\/(jpeg|png|gif|bmp)$/i.test(item.type) &&
        item.bytes >= 2_000 &&
        item.bytes <= MAX_PHOTO_BYTES,
    );
    if (supported.length === 0) return undefined;

    // Biasanya foto profil adalah gambar pertama di dokumen.
    return supported[0].dataUrl;
  } catch (error) {
    logWarn("Ekstraksi foto DOCX dilewati", {
      reason: error instanceof Error ? error.message : "unknown",
    });
    return undefined;
  }
}
