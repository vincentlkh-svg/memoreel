/**
 * Lightweight zero-dependency EXIF DateTimeOriginal parser for JPEG files.
 * Falls back gracefully to File.lastModified if EXIF is absent or file is PNG/WebP/Video.
 */

function readAscii(view: DataView, start: number, length: number): string {
  let out = '';
  const end = Math.min(view.byteLength, start + length);
  for (let i = start; i < end; i++) {
    const code = view.getUint8(i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out;
}

function parseExifDateString(raw: string): number | undefined {
  // Format: "YYYY:MM:DD HH:MM:SS"
  const m = raw.trim().match(/^(\d{4}):(\d{2}):(\d{2})\s+(\d{2}):(\d{2}):(\d{2})/);
  if (!m) return undefined;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  const hour = Number(m[4]);
  const min = Number(m[5]);
  const sec = Number(m[6]);
  if (year < 1970 || year > 2100) return undefined;
  const ts = new Date(year, month, day, hour, min, sec).getTime();
  return Number.isNaN(ts) ? undefined : ts;
}

export async function extractTakenTimestamp(file: File | Blob): Promise<number | undefined> {
  const fallback = file instanceof File && file.lastModified ? file.lastModified : undefined;

  try {
    // Only need the first 128 KB to read JPEG EXIF APP1 header
    const slice = file.slice(0, 131072);
    const buffer = await slice.arrayBuffer();
    const view = new DataView(buffer);

    if (view.byteLength < 12) return fallback;
    // Check JPEG SOI marker 0xFFD8
    if (view.getUint16(0, false) !== 0xffd8) return fallback;

    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset, false);
      offset += 2;

      // APP1 marker (EXIF)
      if (marker === 0xffe1) {
        const segmentLength = view.getUint16(offset, false);
        const exifHeader = readAscii(view, offset + 2, 6);
        if (exifHeader === 'Exif') {
          const tiffStart = offset + 8;
          if (tiffStart + 8 > view.byteLength) return fallback;
          const byteOrder = view.getUint16(tiffStart, false);
          const littleEndian = byteOrder === 0x4949;
          if (!littleEndian && byteOrder !== 0x4d4d) return fallback;

          const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
          const ifd0Pos = tiffStart + firstIfdOffset;

          const readIfdDate = (ifdPos: number, targetTag: number): string | undefined => {
            if (ifdPos + 2 > view.byteLength) return undefined;
            const entries = view.getUint16(ifdPos, littleEndian);
            for (let i = 0; i < entries; i++) {
              const entryPos = ifdPos + 2 + i * 12;
              if (entryPos + 12 > view.byteLength) break;
              const tag = view.getUint16(entryPos, littleEndian);
              if (tag === targetTag) {
                const count = view.getUint32(entryPos + 4, littleEndian);
                const valOffset = view.getUint32(entryPos + 8, littleEndian);
                const strPos = count > 4 ? tiffStart + valOffset : entryPos + 8;
                return readAscii(view, strPos, count);
              }
            }
            return undefined;
          };

          const findExifSubIfd = (ifdPos: number): number | undefined => {
            if (ifdPos + 2 > view.byteLength) return undefined;
            const entries = view.getUint16(ifdPos, littleEndian);
            for (let i = 0; i < entries; i++) {
              const entryPos = ifdPos + 2 + i * 12;
              if (entryPos + 12 > view.byteLength) break;
              const tag = view.getUint16(entryPos, littleEndian);
              if (tag === 0x8769) {
                return tiffStart + view.getUint32(entryPos + 8, littleEndian);
              }
            }
            return undefined;
          };

          const exifSubIfd = findExifSubIfd(ifd0Pos);
          if (exifSubIfd) {
            // 0x9003 = DateTimeOriginal, 0x9004 = DateTimeDigitized
            const rawOrig =
              readIfdDate(exifSubIfd, 0x9003) ?? readIfdDate(exifSubIfd, 0x9004);
            if (rawOrig) {
              const parsed = parseExifDateString(rawOrig);
              if (parsed) return parsed;
            }
          }

          // Fallback to IFD0 DateTime (0x0132)
          const rawDate = readIfdDate(ifd0Pos, 0x0132);
          if (rawDate) {
            const parsed = parseExifDateString(rawDate);
            if (parsed) return parsed;
          }
        }
        offset += segmentLength;
      } else if ((marker & 0xff00) !== 0xff00) {
        break;
      } else if (marker === 0xffda || marker === 0xffd9) {
        break;
      } else {
        const size = view.getUint16(offset, false);
        offset += size;
      }
    }
  } catch {
    // Ignore malformed headers and use fallback
  }

  return fallback;
}
