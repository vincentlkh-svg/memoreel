import type { GpsCoords } from '../types';

/**
 * Lightweight zero-dependency EXIF parser for JPEG files.
 * Extracts both DateTimeOriginal (0x9003/0x9004/0x0132) and GPS coordinates (GPS IFD 0x8825).
 */

export interface ExifMetadata {
  takenAt?: number;
  gps?: GpsCoords;
}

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

function readRational(view: DataView, pos: number, littleEndian: boolean): number {
  if (pos + 8 > view.byteLength) return 0;
  const num = view.getUint32(pos, littleEndian);
  const den = view.getUint32(pos + 4, littleEndian);
  return den === 0 ? 0 : num / den;
}

function parseGpsIfd(
  view: DataView,
  tiffStart: number,
  gpsIfdPos: number,
  littleEndian: boolean
): GpsCoords | undefined {
  if (gpsIfdPos + 2 > view.byteLength) return undefined;
  const entries = view.getUint16(gpsIfdPos, littleEndian);

  let latRef = 'N';
  let lngRef = 'E';
  let latDms: [number, number, number] | null = null;
  let lngDms: [number, number, number] | null = null;

  for (let i = 0; i < entries; i++) {
    const entryPos = gpsIfdPos + 2 + i * 12;
    if (entryPos + 12 > view.byteLength) break;
    const tag = view.getUint16(entryPos, littleEndian);
    const count = view.getUint32(entryPos + 4, littleEndian);
    const valOffset = view.getUint32(entryPos + 8, littleEndian);

    if (tag === 0x0001) {
      // GPSLatitudeRef
      const refPos = count > 4 ? tiffStart + valOffset : entryPos + 8;
      latRef = readAscii(view, refPos, count).trim().toUpperCase() || 'N';
    } else if (tag === 0x0002 && count >= 3) {
      // GPSLatitude (3 RATIONALs = 24 bytes)
      const dataPos = tiffStart + valOffset;
      latDms = [
        readRational(view, dataPos, littleEndian),
        readRational(view, dataPos + 8, littleEndian),
        readRational(view, dataPos + 16, littleEndian),
      ];
    } else if (tag === 0x0003) {
      // GPSLongitudeRef
      const refPos = count > 4 ? tiffStart + valOffset : entryPos + 8;
      lngRef = readAscii(view, refPos, count).trim().toUpperCase() || 'E';
    } else if (tag === 0x0004 && count >= 3) {
      // GPSLongitude (3 RATIONALs = 24 bytes)
      const dataPos = tiffStart + valOffset;
      lngDms = [
        readRational(view, dataPos, littleEndian),
        readRational(view, dataPos + 8, littleEndian),
        readRational(view, dataPos + 16, littleEndian),
      ];
    }
  }

  if (!latDms || !lngDms) return undefined;

  let lat = latDms[0] + latDms[1] / 60 + latDms[2] / 3600;
  let lng = lngDms[0] + lngDms[1] / 60 + lngDms[2] / 3600;
  if (latRef === 'S') lat = -lat;
  if (lngRef === 'W') lng = -lng;

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return undefined;
  if (lat === 0 && lng === 0) return undefined;

  return {
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
  };
}

export async function extractExifMetadata(file: File | Blob): Promise<ExifMetadata> {
  const fallbackTakenAt = file instanceof File && file.lastModified ? file.lastModified : undefined;
  let takenAt: number | undefined;
  let gps: GpsCoords | undefined;

  try {
    // First 256 KB covers JPEG APP1 EXIF + GPS headers
    const slice = file.slice(0, 262144);
    const buffer = await slice.arrayBuffer();
    const view = new DataView(buffer);

    if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
      return { takenAt: fallbackTakenAt };
    }

    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset, false);
      offset += 2;

      if (marker === 0xffe1) {
        const segmentLength = view.getUint16(offset, false);
        const exifHeader = readAscii(view, offset + 2, 6);
        if (exifHeader === 'Exif') {
          const tiffStart = offset + 8;
          if (tiffStart + 8 > view.byteLength) break;
          const byteOrder = view.getUint16(tiffStart, false);
          const littleEndian = byteOrder === 0x4949;
          if (!littleEndian && byteOrder !== 0x4d4d) break;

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

          const findSubIfd = (ifdPos: number, pointerTag: number): number | undefined => {
            if (ifdPos + 2 > view.byteLength) return undefined;
            const entries = view.getUint16(ifdPos, littleEndian);
            for (let i = 0; i < entries; i++) {
              const entryPos = ifdPos + 2 + i * 12;
              if (entryPos + 12 > view.byteLength) break;
              const tag = view.getUint16(entryPos, littleEndian);
              if (tag === pointerTag) {
                return tiffStart + view.getUint32(entryPos + 8, littleEndian);
              }
            }
            return undefined;
          };

          const exifSubIfd = findSubIfd(ifd0Pos, 0x8769);
          if (exifSubIfd) {
            const rawOrig =
              readIfdDate(exifSubIfd, 0x9003) ?? readIfdDate(exifSubIfd, 0x9004);
            if (rawOrig) takenAt = parseExifDateString(rawOrig);
          }

          if (!takenAt) {
            const rawDate = readIfdDate(ifd0Pos, 0x0132);
            if (rawDate) takenAt = parseExifDateString(rawDate);
          }

          // GPS Sub-IFD pointer (0x8825)
          const gpsSubIfd = findSubIfd(ifd0Pos, 0x8825);
          if (gpsSubIfd) {
            gps = parseGpsIfd(view, tiffStart, gpsSubIfd, littleEndian);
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
    // Ignore malformed EXIF headers
  }

  return {
    takenAt: takenAt ?? fallbackTakenAt,
    gps,
  };
}

export async function extractTakenTimestamp(file: File | Blob): Promise<number | undefined> {
  const meta = await extractExifMetadata(file);
  return meta.takenAt;
}
