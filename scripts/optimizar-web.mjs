#!/usr/bin/env node
/**
 * Optimizador Web para Netlify y Móviles · Licenciatura 8° Básico
 * - Respalda cada archivo original en .respaldo-originales/ (fuera de Git)
 * - Re-codifica videos a H.264 + AAC con -movflags +faststart (~2-2.5 Mbps, inicio instantáneo online)
 * - Reduce fotos gigantes (> 600 KB) a Full HD 1920px nítido (~200-350 KB) manteniendo los mismos nombres
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import ffmpegPath from 'ffmpeg-static';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const CONTENIDO = path.join(ROOT, 'contenido');
const BACKUP = path.join(ROOT, '.respaldo-originales');

const VIDEO_EXTS = new Set(['.mp4', '.mov', '.m4v', '.webm']);
const PHOTO_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

function walkFiles(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else if (entry.isFile() && !entry.name.startsWith('.')) acc.push(full);
  }
  return acc;
}

function ensureBackup(absPath) {
  const rel = path.relative(ROOT, absPath);
  const backupPath = path.join(BACKUP, rel);
  if (!fs.existsSync(backupPath)) {
    fs.mkdirSync(path.dirname(backupPath), { recursive: true });
    fs.copyFileSync(absPath, backupPath);
  }
  return backupPath;
}

function mb(bytes) {
  return (bytes / 1024 / 1024).toFixed(2);
}

function optimizeVideo(absPath) {
  const origSize = fs.statSync(absPath).size;
  const rel = path.relative(ROOT, absPath);
  const sourcePath = ensureBackup(absPath);
  const tmpOut = absPath + '.opt.mp4';

  // Escala máximo 1280px en su lado más largo (HD súper nítido para proyector y fluido en 4G/Wi-Fi),
  // H.264 High/Main yuv420p, bitrate tope 2.4 Mbps, y +faststart para inicio inmediato sin pantalla negra.
  const args = [
    '-y',
    '-i', sourcePath,
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-crf', '24',
    '-maxrate', '2400k',
    '-bufsize', '4800k',
    '-vf', "scale='min(1280,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2",
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac',
    '-b:a', '128k',
    '-ac', '2',
    '-movflags', '+faststart',
    tmpOut,
  ];

  const res = spawnSync(ffmpegPath, args, { stdio: 'pipe' });
  if (res.status !== 0 || !fs.existsSync(tmpOut) || fs.statSync(tmpOut).size < 1024) {
    if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
    console.error(`  [ERROR] Falló video ${rel}:`, (res.stderr || '').toString().slice(-300));
    return { before: origSize, after: origSize };
  }

  const newSize = fs.statSync(tmpOut).size;
  fs.renameSync(tmpOut, absPath);
  console.log(`  [VIDEO] ${rel.padEnd(62)} ${mb(origSize).padStart(6)} MB -> ${mb(newSize).padStart(5)} MB`);
  return { before: origSize, after: newSize };
}

async function optimizePhoto(absPath) {
  const origSize = fs.statSync(absPath).size;
  // Solo optimizar fotos mayores a 550 KB (las guagüitas de 50-180 KB ya son súper livianas)
  if (origSize < 550 * 1024) {
    return { before: origSize, after: origSize, skipped: true };
  }

  const rel = path.relative(ROOT, absPath);
  const ext = path.extname(absPath).toLowerCase();
  const sourcePath = ensureBackup(absPath);
  const tmpOut = absPath + '.opt' + ext;

  try {
    let pipeline = sharp(sourcePath)
      .rotate() // Hornea la orientación EXIF en los píxeles para que nunca se gire mal
      .resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true });

    if (ext === '.png') {
      pipeline = pipeline.png({ compressionLevel: 9, palette: true, quality: 85 });
    } else if (ext === '.webp') {
      pipeline = pipeline.webp({ quality: 84 });
    } else {
      pipeline = pipeline.jpeg({ quality: 83, mozjpeg: true, progressive: true });
    }

    await pipeline.toFile(tmpOut);
    const newSize = fs.statSync(tmpOut).size;

    if (newSize < origSize) {
      fs.renameSync(tmpOut, absPath);
      console.log(`  [FOTO ] ${rel.padEnd(62)} ${mb(origSize).padStart(6)} MB -> ${mb(newSize).padStart(5)} MB`);
      return { before: origSize, after: newSize };
    } else {
      fs.unlinkSync(tmpOut);
      return { before: origSize, after: origSize, skipped: true };
    }
  } catch (err) {
    if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
    console.error(`  [ERROR] Falló foto ${rel}:`, err.message);
    return { before: origSize, after: origSize };
  }
}

async function main() {
  const files = walkFiles(CONTENIDO);
  const videos = files.filter((f) => VIDEO_EXTS.has(path.extname(f).toLowerCase()));
  const photos = files.filter((f) => PHOTO_EXTS.has(path.extname(f).toLowerCase()));

  console.log(`\nOptimizando ${videos.length} videos (+faststart) y revisando ${photos.length} fotos...\n`);

  let vidBefore = 0, vidAfter = 0;
  for (const v of videos) {
    const r = optimizeVideo(v);
    vidBefore += r.before;
    vidAfter += r.after;
  }

  let imgBefore = 0, imgAfter = 0, imgOptCount = 0;
  for (const p of photos) {
    const r = await optimizePhoto(p);
    imgBefore += r.before;
    imgAfter += r.after;
    if (!r.skipped) imgOptCount += 1;
  }

  console.log('\n============================================================');
  console.log('  OPTIMIZACIÓN WEB COMPLETADA');
  console.log('============================================================');
  console.log(`  Videos (${videos.length})        : ${mb(vidBefore)} MB -> ${mb(vidAfter)} MB`);
  console.log(`  Fotos (${imgOptCount} reducidas) : ${mb(imgBefore)} MB -> ${mb(imgAfter)} MB`);
  console.log(`  AHORRO TOTAL       : ${mb((vidBefore + imgBefore) - (vidAfter + imgAfter))} MB`);
  console.log(`  Respaldo originales: .respaldo-originales/ (fuera de Git)`);
  console.log('============================================================\n');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
