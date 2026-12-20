#!/usr/bin/env node
/**
 * Clasificador Inteligente por Año y Curso · Licenciatura 8° Básico (2026)
 * Escuela Roberto Ojeda Torres
 *
 * Toma todas las fotos y videos que dejes en:
 *   contenido/fotos-por-ordenar/
 * y los MUEVE automáticamente a su carpeta de año/curso (2017 Pre-Kínder -> 2026 8° Básico),
 * ordenándolos cronológicamente (YYYY-MM-DD_...) dentro de cada año.
 *
 * Cascada de detección de fecha:
 *   1. Metadatos reales de cámara: EXIF DateTimeOriginal (JPG/WebP) y átomo mvhd (MP4/MOV)
 *   2. Patrones de fecha en el nombre (WhatsApp, celular, Pixel, Samsung, Facebook)
 *   3. Fecha del archivo en Windows (con filtro anti-error para descargas/reenvíos recientes)
 *
 * Las fotos sin fecha confiable o reenviadas recientemente por WhatsApp sin EXIF se mueven
 * a contenido/por-revisar/ para evitar que fotos antiguas se mezclen en 8° Básico (2026).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const INBOX_DIR = path.join(ROOT, 'contenido/fotos-por-ordenar');
const REVIEW_DIR = path.join(ROOT, 'contenido/por-revisar');

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.svg']);
const VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov', '.m4v']);
const MEDIA_EXTS = new Set([...IMAGE_EXTS, ...VIDEO_EXTS]);

export const YEAR_MAP = {
  2017: { carpeta: 'contenido/2017-2018-prekinder-y-kinder', curso: 'Pre-Kínder y Kínder' },
  2018: { carpeta: 'contenido/2017-2018-prekinder-y-kinder', curso: 'Pre-Kínder y Kínder' },
  2019: { carpeta: 'contenido/2019-2020-1-y-2-basico', curso: '1° y 2° Básico' },
  2020: { carpeta: 'contenido/2019-2020-1-y-2-basico', curso: '1° y 2° Básico' },
  2021: { carpeta: 'contenido/2021-2022-3-y-4-basico', curso: '3° y 4° Básico' },
  2022: { carpeta: 'contenido/2021-2022-3-y-4-basico', curso: '3° y 4° Básico' },
  2023: { carpeta: 'contenido/2023-5-basico', curso: '5° Básico' },
  2024: { carpeta: 'contenido/2024-6-basico', curso: '6° Básico' },
  2025: { carpeta: 'contenido/2025-7-basico', curso: '7° Básico' },
  2026: { carpeta: 'contenido/2026-8-basico', curso: '8° Básico' },
};

const RECENT_DAYS_GUARD = 21;
const MIN_PLAUSIBLE_YEAR = 2012;
const MAX_PLAUSIBLE_YEAR = 2026;

function isValidYMD(year, month, day) {
  if (year < MIN_PLAUSIBLE_YEAR || year > MAX_PLAUSIBLE_YEAR) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  return true;
}

function formatYMD(y, m, d) {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function isWithinRecentGuard(y, m, d) {
  const dt = new Date(y, m - 1, d).getTime();
  const now = Date.now();
  const diffDays = (now - dt) / (1000 * 60 * 60 * 24);
  return diffDays >= -2 && diffDays <= RECENT_DAYS_GUARD;
}

function parseExifDateString(str) {
  if (!str) return null;
  const m = /(\d{4})[:\-](\d{2})[:\-](\d{2})/.exec(str);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (!isValidYMD(year, month, day)) return null;
  return { year, month, day };
}

/**
 * Parser TIFF/EXIF en Node puro (soporta Little Endian II y Big Endian MM)
 */
function parseTiffForDate(buf, tiffStart) {
  if (tiffStart + 8 > buf.length) return null;
  const endianTag = buf.toString('ascii', tiffStart, tiffStart + 2);
  const le = endianTag === 'II';
  if (!le && endianTag !== 'MM') return null;

  const u16 = (off) => (le ? buf.readUInt16LE(off) : buf.readUInt16BE(off));
  const u32 = (off) => (le ? buf.readUInt32LE(off) : buf.readUInt32BE(off));

  if (u16(tiffStart + 2) !== 42) return null;
  const ifd0Rel = u32(tiffStart + 4);
  const ifd0 = tiffStart + ifd0Rel;

  const readAsciiTag = (count, valueOrOffsetPos) => {
    if (count < 10 || count > 64) return null;
    const dataPos = count <= 4 ? valueOrOffsetPos : tiffStart + u32(valueOrOffsetPos);
    if (dataPos < 0 || dataPos + count > buf.length) return null;
    return buf.toString('ascii', dataPos, dataPos + count).replace(/\0+$/, '').trim();
  };

  let dateOriginal = null;
  let dateDigitized = null;
  let dateModify = null;
  let exifIfdOffset = null;

  const scanIfd = (ifdPos, isExifSub) => {
    if (ifdPos < tiffStart || ifdPos + 2 > buf.length) return;
    const entries = u16(ifdPos);
    for (let i = 0; i < entries; i += 1) {
      const entryPos = ifdPos + 2 + i * 12;
      if (entryPos + 12 > buf.length) break;
      const tag = u16(entryPos);
      const type = u16(entryPos + 2);
      const count = u32(entryPos + 4);
      const valPos = entryPos + 8;

      if (!isExifSub && tag === 0x8769) {
        exifIfdOffset = tiffStart + u32(valPos);
      } else if (type === 2) {
        if (tag === 0x9003) dateOriginal = readAsciiTag(count, valPos);
        else if (tag === 0x9004) dateDigitized = readAsciiTag(count, valPos);
        else if (tag === 0x0132) dateModify = readAsciiTag(count, valPos);
      }
    }
  };

  scanIfd(ifd0, false);
  if (exifIfdOffset) scanIfd(exifIfdOffset, true);

  return (
    parseExifDateString(dateOriginal) ||
    parseExifDateString(dateDigitized) ||
    parseExifDateString(dateModify)
  );
}

function extractJpegExifDate(filePath) {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const maxRead = 262144; // 256 KB es más que suficiente para cabeceras EXIF
    const buf = Buffer.alloc(maxRead);
    const bytesRead = fs.readSync(fd, buf, 0, maxRead, 0);
    if (bytesRead < 12 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;

    let pos = 2;
    while (pos + 4 < bytesRead) {
      if (buf[pos] !== 0xff) break;
      while (pos < bytesRead && buf[pos] === 0xff) pos += 1;
      if (pos >= bytesRead) break;
      const marker = buf[pos];
      pos += 1;
      // SOS (inicio de imagen) o EOI
      if (marker === 0xda || marker === 0xd9) break;
      if (pos + 2 > bytesRead) break;
      const segLen = buf.readUInt16BE(pos);
      if (segLen < 2) break;

      if (marker === 0xe1 && pos + 8 < bytesRead) {
        if (buf.toString('ascii', pos + 2, pos + 8) === 'Exif\0\0') {
          const parsed = parseTiffForDate(buf.subarray(0, bytesRead), pos + 8);
          if (parsed) return parsed;
        }
      }
      pos += segLen;
    }
  } catch {
    return null;
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
  return null;
}

function extractWebpExifDate(filePath) {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const stat = fs.fstatSync(fd);
    const len = Math.min(stat.size, 262144);
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, 0);
    if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') return null;

    let pos = 12;
    while (pos + 8 <= len) {
      const fourcc = buf.toString('ascii', pos, pos + 4);
      const size = buf.readUInt32LE(pos + 4);
      const dataStart = pos + 8;
      if (fourcc === 'EXIF' && dataStart + 8 < len) {
        const hasPrefix = buf.toString('ascii', dataStart, dataStart + 6) === 'Exif\0\0';
        const parsed = parseTiffForDate(buf, hasPrefix ? dataStart + 6 : dataStart);
        if (parsed) return parsed;
      }
      pos = dataStart + size + (size % 2);
    }
  } catch {
    return null;
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
  return null;
}

/**
 * Lee átomo moov -> mvhd en videos MP4 / MOV / M4V para obtener fecha de grabación real
 */
function extractMp4Date(filePath) {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const fileSize = fs.fstatSync(fd).size;
    const header = Buffer.alloc(16);
    let offset = 0;

    while (offset + 8 <= fileSize) {
      fs.readSync(fd, header, 0, 16, offset);
      let boxSize = header.readUInt32BE(0);
      const boxType = header.toString('ascii', 4, 8);
      let headerSize = 8;

      if (boxSize === 1) {
        boxSize = Number(header.readBigUInt64BE(8));
        headerSize = 16;
      } else if (boxSize === 0) {
        boxSize = fileSize - offset;
      }

      if (boxSize < headerSize) break;

      if (boxType === 'moov') {
        const moovLen = Math.min(boxSize - headerSize, 262144);
        const moovBuf = Buffer.alloc(moovLen);
        fs.readSync(fd, moovBuf, 0, moovLen, offset + headerSize);

        let p = 0;
        while (p + 8 <= moovLen) {
          const childSize = moovBuf.readUInt32BE(p);
          const childType = moovBuf.toString('ascii', p + 4, p + 8);
          if (childSize < 8) break;
          if (childType === 'mvhd' && p + 24 <= moovLen) {
            const version = moovBuf[p + 8];
            const macSec =
              version === 1
                ? Number(moovBuf.readBigUInt64BE(p + 12))
                : moovBuf.readUInt32BE(p + 12);
            if (macSec > 2082844800) {
              const unixMs = (macSec - 2082844800) * 1000;
              const dt = new Date(unixMs);
              const y = dt.getUTCFullYear();
              const m = dt.getUTCMonth() + 1;
              const d = dt.getUTCDate();
              if (isValidYMD(y, m, d)) return { year: y, month: m, day: d };
            }
          }
          p += childSize;
        }
        break;
      }

      offset += boxSize;
    }
  } catch {
    return null;
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
  return null;
}

/**
 * Extrae fecha desde patrones comunes de nombre de archivo (WhatsApp, Android, iOS, Facebook)
 */
function extractFilenameDate(filename) {
  const isWhatsApp = /(-WA\d+|WhatsApp\s+(Image|Video))/i.test(filename);

  // 1. YYYY-MM-DD o YYYY_MM_DD o YYYY.MM.DD
  let m = /(?:^|[^0-9])(20[12][0-9])[-_.](0[1-9]|1[0-2])[-_.](0[1-9]|[12][0-9]|3[01])(?:[^0-9]|$)/.exec(filename);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    if (isValidYMD(year, month, day)) {
      return { year, month, day, isWhatsApp };
    }
  }

  // 2. YYYYMMDD compacto (IMG-20230915-WA0014, IMG_20210510_142201, PXL_20240812_...)
  m = /(?:^|[^0-9])(20[12][0-9])(0[1-9]|1[0-2])(0[1-9]|[12][0-9]|3[01])(?:[^0-9]|$)/.exec(filename);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    if (isValidYMD(year, month, day)) {
      return { year, month, day, isWhatsApp };
    }
  }

  // 3. Facebook FB_IMG_1654321098765 (timestamp Unix en milisegundos)
  m = /FB_IMG_(\d{13})/i.exec(filename);
  if (m) {
    const dt = new Date(Number(m[1]));
    const year = dt.getFullYear();
    const month = dt.getMonth() + 1;
    const day = dt.getDate();
    if (isValidYMD(year, month, day)) {
      return { year, month, day, isWhatsApp: false };
    }
  }

  return null;
}

function detectFileDate(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const filename = path.basename(filePath);

  // Nivel 1: Metadatos reales internos (EXIF / MP4 mvhd)
  let internal = null;
  if (ext === '.jpg' || ext === '.jpeg') internal = extractJpegExifDate(filePath);
  else if (ext === '.webp') internal = extractWebpExifDate(filePath);
  else if (ext === '.mp4' || ext === '.mov' || ext === '.m4v') internal = extractMp4Date(filePath);

  if (internal) {
    return { ...internal, source: 'EXIF/Metadatos', suspicious: false };
  }

  // Nivel 2: Patrón de fecha en el nombre del archivo
  const fromName = extractFilenameDate(filename);
  if (fromName) {
    if (fromName.isWhatsApp && isWithinRecentGuard(fromName.year, fromName.month, fromName.day)) {
      return {
        year: fromName.year,
        month: fromName.month,
        day: fromName.day,
        source: 'WhatsApp reciente',
        suspicious: true,
        reason: 'Foto de WhatsApp reciente sin EXIF (posible foto antigua reenviada ahora)',
      };
    }
    return {
      year: fromName.year,
      month: fromName.month,
      day: fromName.day,
      source: fromName.isWhatsApp ? 'Nombre WhatsApp' : 'Nombre de archivo',
      suspicious: false,
    };
  }

  // Nivel 3: Fecha de archivo en Windows (tomando la más antigua entre creación y modificación)
  try {
    const st = fs.statSync(filePath);
    const candidates = [st.mtimeMs];
    if (st.birthtimeMs && st.birthtimeMs > new Date('2012-01-01').getTime()) {
      candidates.push(st.birthtimeMs);
    }
    const oldest = new Date(Math.min(...candidates));
    const year = oldest.getFullYear();
    const month = oldest.getMonth() + 1;
    const day = oldest.getDate();

    if (isValidYMD(year, month, day)) {
      if (isWithinRecentGuard(year, month, day)) {
        return {
          year,
          month,
          day,
          source: 'Fecha archivo reciente',
          suspicious: true,
          reason: 'Sin EXIF ni fecha en el nombre y descargada/copiada recientemente',
        };
      }
      return { year, month, day, source: 'Fecha de archivo', suspicious: false };
    }
  } catch {}

  return {
    year: null,
    month: null,
    day: null,
    source: 'Sin fecha',
    suspicious: true,
    reason: 'No se encontró fecha confiable en el archivo',
  };
}

function collectMediaRecursive(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectMediaRecursive(full, acc);
    } else if (entry.isFile() && !entry.name.startsWith('.')) {
      const ext = path.extname(entry.name).toLowerCase();
      if (MEDIA_EXTS.has(ext)) acc.push(full);
    }
  }
  return acc;
}

function removeEmptySubdirs(dir, isRoot = true) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      removeEmptySubdirs(path.join(dir, entry.name), false);
    }
  }
  if (!isRoot && fs.readdirSync(dir).length === 0) {
    fs.rmdirSync(dir);
  }
}

function moveFileSafe(src, destDir, desiredName) {
  fs.mkdirSync(destDir, { recursive: true });
  const ext = path.extname(desiredName);
  const base = path.basename(desiredName, ext);
  let target = path.join(destDir, desiredName);
  let counter = 2;
  while (fs.existsSync(target)) {
    target = path.join(destDir, `${base}-${counter}${ext}`);
    counter += 1;
  }
  try {
    fs.renameSync(src, target);
  } catch {
    fs.copyFileSync(src, target);
    fs.unlinkSync(src);
  }
  return target;
}

export function classifyInbox() {
  fs.mkdirSync(INBOX_DIR, { recursive: true });
  fs.mkdirSync(REVIEW_DIR, { recursive: true });

  const files = collectMediaRecursive(INBOX_DIR);
  if (files.length === 0) {
    return { total: 0, byYear: {}, reviewItems: [] };
  }

  const byYear = {};
  const reviewItems = [];

  for (const srcPath of files) {
    const origName = path.basename(srcPath);
    const info = detectFileDate(srcPath);
    const yearTarget = info.year && YEAR_MAP[info.year] ? YEAR_MAP[info.year] : null;

    if (!info.suspicious && yearTarget) {
      const datePrefix = formatYMD(info.year, info.month, info.day);
      const alreadyDated = /^\d{4}[-_]\d{2}[-_]\d{2}/.test(origName);
      const finalName = alreadyDated ? origName : `${datePrefix}_${origName}`;
      moveFileSafe(srcPath, path.join(ROOT, yearTarget.carpeta), finalName);

      if (!byYear[info.year]) {
        byYear[info.year] = { curso: yearTarget.curso, count: 0, sources: {} };
      }
      byYear[info.year].count += 1;
      byYear[info.year].sources[info.source] = (byYear[info.year].sources[info.source] || 0) + 1;
    } else {
      const reason =
        info.reason ||
        (info.year && info.year < 2017
          ? `Año detectado ${info.year} (anterior a Pre-Kínder 2017 — ¿es de guagüita?)`
          : `Año fuera de rango (${info.year ?? 'desconocido'})`);
      const movedTo = moveFileSafe(srcPath, REVIEW_DIR, origName);
      reviewItems.push({ file: path.basename(movedTo), reason });
    }
  }

  removeEmptySubdirs(INBOX_DIR, true);

  // Guardar nota informativa si quedaron fotos por revisar
  const reportFile = path.join(REVIEW_DIR, '_REPORTE_REVISION.txt');
  if (reviewItems.length > 0) {
    const lines = [
      'ARCHIVOS SEPARADOS PARA REVISIÓN MANUAL',
      '=======================================',
      'Estos archivos no tenían una fecha confiable (por ejemplo, fotos reenviadas',
      'recientemente por WhatsApp o anteriores a Pre-Kínder 2017).',
      'Solo arrástralos en Windows a la carpeta del año correspondiente (2017 a 2026)',
      'o a 01-guaguitas, y luego ejecuta actualizar-pelicula.bat.',
      '',
      ...reviewItems.map((it) => `- ${it.file}  -->  ${it.reason}`),
      '',
    ];
    fs.writeFileSync(reportFile, lines.join('\n'), 'utf8');
  } else if (fs.existsSync(reportFile)) {
    fs.unlinkSync(reportFile);
  }

  return { total: files.length, byYear, reviewItems };
}

// Ejecución directa por CLI
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const result = classifyInbox();
  console.log('\n============================================================');
  console.log('  CLASIFICADOR POR AÑO · ESCUELA ROBERTO OJEDA TORRES');
  console.log('============================================================');
  if (result.total === 0) {
    console.log('  No hay archivos nuevos en contenido/fotos-por-ordenar/.');
  } else {
    console.log(`  Archivos procesados: ${result.total}\n`);
    const years = Object.keys(result.byYear).sort();
    for (const y of years) {
      const entry = result.byYear[y];
      const srcTxt = Object.entries(entry.sources)
        .map(([k, v]) => `${v} ${k}`)
        .join(', ');
      console.log(`  ${y} (${entry.curso.padEnd(10)}) : ${String(entry.count).padStart(3)} archivos  [${srcTxt}]`);
    }
    if (result.reviewItems.length > 0) {
      console.log(`\n  [POR REVISAR] ${result.reviewItems.length} archivo(s) movidos a contenido/por-revisar/`);
      console.log('  Revisa contenido/por-revisar/_REPORTE_REVISION.txt para ver el motivo.');
    }
  }
  console.log('============================================================\n');
}
