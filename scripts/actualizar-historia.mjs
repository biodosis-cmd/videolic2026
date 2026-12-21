#!/usr/bin/env node
/**
 * Asistente de Actualización · Licenciatura 8° Básico (2026) · Escuela Roberto Ojeda Torres
 * 1. Si hay fotos/videos nuevos en contenido/fotos-por-ordenar/, los clasifica por año (2017 -> 2026)
 * 2. Escanea guagüitas + cada carpeta anual, detectando orientación (vertical/horizontal)
 * 3. Preserva tus textos, nombres y frases en historia.json
 * 4. Ajusta automáticamente el ritmo si hay muchas fotos para acercarse al objetivo de <= 10 min
 * 5. Genera cache-manifest.json para el modo sin internet
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyInbox } from './ordenar-por-ano.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.svg']);
const VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov', '.m4v']);
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.aac']);

const collator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

const YEAR_CHAPTERS_TEMPLATE = [
  {
    id: 'ano-2017-2018',
    ano: '2017 – 2018',
    tipo: 'anual',
    tema: 'prebasica',
    etiqueta: 'EDUCACIÓN PARVULARIA · TÍA PRISCILA',
    titulo: 'Pre-Kínder y Kínder',
    subtitulo: 'Primeros pasos, juegos y las primeras amistades junto a la guía y cariño de la Tía Priscila',
    carpeta: 'contenido/2017-2018-prekinder-y-kinder',
    tramoMusica: 'infancia',
  },
  {
    id: 'ano-2019-2020',
    ano: '2019 – 2020',
    tipo: 'anual',
    tema: 'primer-ciclo',
    etiqueta: 'PRIMEROS AÑOS DE BÁSICA · TÍA ENCARNACIÓN',
    titulo: '1° y 2° Básico',
    subtitulo: 'Las primeras letras, el cariño y la guía inolvidable de la Tía Encarnación',
    carpeta: 'contenido/2019-2020-1-y-2-basico',
    tramoMusica: 'infancia',
  },
  {
    id: 'ano-2021-2022',
    ano: '2021 – 2022',
    tipo: 'anual',
    tema: 'primer-ciclo',
    etiqueta: 'VALENTÍA Y REENCUENTRO · TÍA YESENIA',
    titulo: '3° y 4° Básico',
    subtitulo: 'Entre pantallas, mascarillas y distancia, vencimos juntos la pandemia sin dejar de sonreír, sostenidos siempre por el cariño de la Tía Yesenia',
    duracionPortada: 7.2,
    carpeta: 'contenido/2021-2022-3-y-4-basico',
    tramoMusica: 'infancia',
  },
  {
    id: 'profesor-guia-segundo-ciclo',
    ano: '2023 – 2026',
    tipo: 'puente',
    tema: 'segundo-ciclo',
    etiqueta: 'SEGUNDO CICLO · TÍO CARLITOS',
    titulo: 'De 5° a 8° Básico',
    subtitulo: 'Encontrando su propia voz y construyendo seguridad en el vértigo de la adolescencia, acompañados por el Tío Carlitos',
    mostrarSiVacio: true,
    duracionPortada: 7.5,
    tramoMusica: 'crecimiento',
  },
  {
    id: 'ano-2023',
    ano: '2023',
    tipo: 'anual',
    tema: 'segundo-ciclo',
    etiqueta: 'SEGUNDO CICLO',
    titulo: '5° Básico',
    subtitulo: 'Nuevos desafíos, compañerismo y grandes recuerdos',
    carpeta: 'contenido/2023-5-basico',
    tramoMusica: 'crecimiento',
  },
  {
    id: 'ano-2024',
    ano: '2024',
    tipo: 'anual',
    tema: 'segundo-ciclo',
    etiqueta: 'CADA VEZ MÁS GRANDES',
    titulo: '6° Básico',
    subtitulo: 'Aventuras compartidas, amistad verdadera y manos dando forma a sus sueños en el noble arte de la carpintería',
    carpeta: 'contenido/2024-6-basico',
    tramoMusica: 'crecimiento',
  },
  {
    id: 'ano-2025',
    ano: '2025',
    tipo: 'anual',
    tema: 'segundo-ciclo',
    etiqueta: 'EN LA RECTA FINAL',
    titulo: '7° Básico',
    subtitulo: 'Abriendo ventanas al mundo digital, con los pies en la tierra y el alma junto al río',
    carpeta: 'contenido/2025-7-basico',
    tramoMusica: 'despedida',
  },
  {
    id: 'ano-2026',
    ano: '2026',
    tipo: 'anual',
    tema: 'octavo',
    etiqueta: 'EL ÚLTIMO AÑO · EL ÚLTIMO BAILE',
    titulo: '8° Básico',
    subtitulo: 'Nuestro último baile juntos: Una alianza ganadora y el cierre de una etapa inolvidable antes de abrir las alas',
    carpeta: 'contenido/2026-8-basico',
    tramoMusica: 'despedida',
  },
];

function toPosixRel(absPath) {
  return './' + path.relative(ROOT, absPath).split(path.sep).join('/');
}

function listFiles(relDir, allowedExts) {
  const fullDir = path.join(ROOT, relDir);
  if (!fs.existsSync(fullDir)) return [];
  return fs
    .readdirSync(fullDir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((name) => !name.startsWith('.') && allowedExts.has(path.extname(name).toLowerCase()))
    .sort((a, b) => collator.compare(a, b))
    .map((name) => ({
      name,
      abs: path.join(fullDir, name),
      rel: toPosixRel(path.join(fullDir, name)),
      ext: path.extname(name).toLowerCase(),
    }));
}

function filenameToStudentName(filename) {
  const base = path.basename(filename, path.extname(filename));
  const cleaned = base
    .replace(/^demo[-_\s]*/i, '')
    .replace(/^\d+[-_.\s]+/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'Estudiante';
  return cleaned
    .split(' ')
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function readJpegExifOrientation(buf) {
  let pos = 2;
  while (pos + 4 < buf.length) {
    if (buf[pos] !== 0xff) break;
    while (pos < buf.length && buf[pos] === 0xff) pos += 1;
    if (pos >= buf.length) break;
    const marker = buf[pos];
    pos += 1;
    if (marker === 0xda || marker === 0xd9) break;
    if (pos + 2 > buf.length) break;
    const segLen = buf.readUInt16BE(pos);
    if (segLen < 2) break;
    if (marker === 0xe1 && pos + 16 < buf.length && buf.toString('ascii', pos + 2, pos + 8) === 'Exif\0\0') {
      const tiff = pos + 8;
      const endian = buf.toString('ascii', tiff, tiff + 2);
      const le = endian === 'II';
      if (le || endian === 'MM') {
        const u16 = (o) => (le ? buf.readUInt16LE(o) : buf.readUInt16BE(o));
        const u32 = (o) => (le ? buf.readUInt32LE(o) : buf.readUInt32BE(o));
        const ifd0 = tiff + u32(tiff + 4);
        if (ifd0 >= tiff && ifd0 + 2 < buf.length) {
          const count = u16(ifd0);
          for (let i = 0; i < count; i += 1) {
            const ep = ifd0 + 2 + i * 12;
            if (ep + 12 > buf.length) break;
            if (u16(ep) === 0x0112) {
              return u16(ep + 8);
            }
          }
        }
      }
    }
    pos += segLen;
  }
  return 1;
}

function detectImageOrientation(absPath) {
  try {
    const ext = path.extname(absPath).toLowerCase();
    const buf = fs.readFileSync(absPath);

    if (ext === '.svg') {
      const txt = buf.toString('utf8', 0, Math.min(buf.length, 4096));
      const vb = /viewBox=["'][\d.\-]+\s+[\d.\-]+\s+([\d.]+)\s+([\d.]+)["']/i.exec(txt);
      if (vb) {
        return parseFloat(vb[2]) > parseFloat(vb[1]) * 1.05 ? 'vertical' : 'horizontal';
      }
      return 'horizontal';
    }

    if (ext === '.png' && buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47) {
      return buf.readUInt32BE(20) > buf.readUInt32BE(16) * 1.05 ? 'vertical' : 'horizontal';
    }

    if ((ext === '.jpg' || ext === '.jpeg') && buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
      const exifOrientation = readJpegExifOrientation(buf);
      let offset = 2;
      while (offset < buf.length - 8) {
        if (buf[offset] !== 0xff) break;
        while (offset < buf.length && buf[offset] === 0xff) offset += 1;
        if (offset >= buf.length) break;
        const marker = buf[offset];
        offset += 1;
        if (marker === 0xda || marker === 0xd9) break;
        if (offset + 2 > buf.length) break;
        const size = buf.readUInt16BE(offset);
        if (marker >= 0xc0 && marker <= 0xc3 && offset + 7 < buf.length) {
          let h = buf.readUInt16BE(offset + 3);
          let w = buf.readUInt16BE(offset + 5);
          // EXIF 5, 6, 7, 8 significan imagen rotada 90° o 270° (típico de celulares en vertical)
          if (exifOrientation >= 5 && exifOrientation <= 8) {
            [w, h] = [h, w];
          }
          return h > w * 1.05 ? 'vertical' : 'horizontal';
        }
        if (size < 2) break;
        offset += size;
      }
    }

    if (ext === '.webp' && buf.length >= 30 && buf.toString('ascii', 0, 4) === 'RIFF') {
      const chunk = buf.toString('ascii', 12, 16);
      if (chunk === 'VP8X') {
        const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
        const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
        return h > w * 1.05 ? 'vertical' : 'horizontal';
      }
      if (chunk === 'VP8 ' && buf.length >= 30) {
        const w = buf.readUInt16LE(26) & 0x3fff;
        const h = buf.readUInt16LE(28) & 0x3fff;
        return h > w * 1.05 ? 'vertical' : 'horizontal';
      }
      if (chunk === 'VP8L' && buf.length >= 25) {
        const b = buf.readUInt32LE(21);
        const w = (b & 0x3fff) + 1;
        const h = ((b >> 14) & 0x3fff) + 1;
        return h > w * 1.05 ? 'vertical' : 'horizontal';
      }
    }
  } catch {}
  return 'horizontal';
}

function getMp4DurationSec(absPath) {
  let fd;
  try {
    const ext = path.extname(absPath).toLowerCase();
    if (!['.mp4', '.mov', '.m4v'].includes(ext)) return 0;
    fd = fs.openSync(absPath, 'r');
    const fileSize = fs.fstatSync(fd).size;
    const header = Buffer.alloc(16);
    let offset = 0;

    while (offset + 8 <= fileSize) {
      fs.readSync(fd, header, 0, 16, offset);
      let boxSize = header.readUInt32BE(0);
      const boxType = header.toString('ascii', 4, 8);
      let hSize = 8;
      if (boxSize === 1) {
        boxSize = Number(header.readBigUInt64BE(8));
        hSize = 16;
      } else if (boxSize === 0) {
        boxSize = fileSize - offset;
      }
      if (boxSize < hSize) break;

      if (boxType === 'moov') {
        const len = Math.min(boxSize - hSize, 524288);
        const buf = Buffer.alloc(len);
        fs.readSync(fd, buf, 0, len, offset + hSize);
        let p = 0;
        while (p + 8 <= len) {
          const cs = buf.readUInt32BE(p);
          const ct = buf.toString('ascii', p + 4, p + 8);
          if (cs < 8) break;
          if (ct === 'mvhd' && p + 32 <= len) {
            const ver = buf[p + 8];
            if (ver === 1) {
              const timescale = buf.readUInt32BE(p + 28);
              const duration = Number(buf.readBigUInt64BE(p + 32));
              return timescale ? Number((duration / timescale).toFixed(1)) : 0;
            }
            const timescale = buf.readUInt32BE(p + 20);
            const duration = buf.readUInt32BE(p + 24);
            return timescale ? Number((duration / timescale).toFixed(1)) : 0;
          }
          p += cs;
        }
        break;
      }
      offset += boxSize;
    }
  } catch {
    return 0;
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
  return 0;
}

function createBabiesChapter() {
  return {
    id: 'guaguitas',
    tipo: 'guaguitas',
    tema: 'babies',
    etiqueta: 'PRÓLOGO · PRIMEROS LATIDOS',
    titulo: 'Antes de la campana',
    subtitulo: 'Cuando todo era ternura, primeros pasos y sueños por comenzar...',
    carpeta: 'contenido/01-guaguitas',
    musica: '',
    duracionPortada: 7.0,
    elementos: [],
    puenteFinal: {
      texto: 'Y un día, esas pequeñas manos cruzaron la puerta de nuestra escuela para comenzar un viaje inolvidable...',
      autor: 'Escuela Roberto Ojeda Torres',
      duracion: 7.4,
    },
  };
}

function createDefaultStory() {
  return {
    escuela: 'Escuela Roberto Ojeda Torres',
    titulo: 'Nuestra Historia',
    subtitulo: 'Licenciatura 8° Básico · Generación 2026',
    escudo: '',
    duracionObjetivoMinutos: 9.5,
    ajusteAutomaticoRitmo: true,
    tiemposPorDefecto: {
      portadaCapitulo: 7.0,
      portadaAno: 7.0,
      fotoGuaguita: 3.5,
      fotoAnual: 4.0,
      diptico: 5.0,
      triptico: 6.0,
      frase: 5.4,
    },
    intro: {
      activo: true,
      titulo: 'Video de Introducción',
      carpeta: 'contenido/00-intro',
      archivo: '',
      ajuste: 'contain',
      duracionEstimada: 60,
    },
    capitulos: [
      createBabiesChapter(),
      ...YEAR_CHAPTERS_TEMPLATE.map((y) => ({
        ...y,
        musica: '',
        agruparVerticales: true,
        elementos: [],
      })),
    ],
    estudiantes: [],
    cierre: {
      titulo: 'Despedida y Generación',
      musica: '',
      dedicatoria: 'Gracias por llenar de vida, risas y aprendizajes cada rincón de nuestra escuela. Cada recuerdo de este viaje fue atesorado y tejido con inmenso cariño, para que lleven siempre consigo la certeza de cuánto los queremos al emprender su nuevo camino.',
      firma: 'Un recuerdo creado con cariño por su Profesor Guía, el Tío Carlitos · Comunidad Educativa',
      duracionDedicatoria: 16.5,
      tituloCreditos: 'Hasta siempre, querida Generación 2026',
      subtituloCreditos: 'Ayer y hoy · El orgullo de verlos crecer',
      carpetaRetratos2026: 'contenido/07-retratos-2026',
      carpetaVideosFinales: 'contenido/08-cierre-epico',
      audioVideosFinales: 'silencio',
      videosFinales: [],
      duracionPortadaCreditos: 6.8,
      duracionEstudianteFinal: 4.6,
      mensajeFinal: 'Caminen con orgullo y sueñen en grande. La Escuela Roberto Ojeda Torres siempre será su casa.',
      tituloFinal: '¡Felicidades, Licenciados!',
      subtituloFinal: 'Generación 2026 - 8° Básico - Escuela Roberto Ojeda Torres',
    },
  };
}

function ensureYearlySchema(story) {
  if (!story.tiemposPorDefecto) story.tiemposPorDefecto = {};
  if (story.tiemposPorDefecto.portadaAno === undefined) story.tiemposPorDefecto.portadaAno = 7.0;
  if (story.tiemposPorDefecto.fotoAnual === undefined) {
    story.tiemposPorDefecto.fotoAnual = story.tiemposPorDefecto.fotoEtapa ?? 4.0;
  }
  if (story.duracionObjetivoMinutos === undefined) story.duracionObjetivoMinutos = 9.5;
  if (story.ajusteAutomaticoRitmo === undefined) story.ajusteAutomaticoRitmo = true;

  const existingById = new Map((story.capitulos || []).map((c) => [c.id, c]));
  const babies = existingById.get('guaguitas') || createBabiesChapter();

  // Si ya hay capítulos anuales los preservamos; si veníamos del formato antiguo de etapas, migramos a años
  const rebuilt = [babies];
  for (const tpl of YEAR_CHAPTERS_TEMPLATE) {
    const prev = existingById.get(tpl.id);
    if (prev) {
      rebuilt.push({ ...tpl, ...prev });
    } else {
      rebuilt.push({
        ...tpl,
        musica: '',
        agruparVerticales: true,
        elementos: [],
      });
    }
  }

  // Preservar cualquier capítulo personalizado extra que el profesor haya agregado manualmente (excluyendo las viejas etapas demo)
  const legacyIds = new Set([
    'guaguitas',
    'ano-2017',
    'ano-2018',
    'ano-2019',
    'ano-2020',
    'ano-2021',
    'ano-2022',
    'prebasica',
    'primer-ciclo',
    'segundo-ciclo',
    'octavo',
    ...YEAR_CHAPTERS_TEMPLATE.map((t) => t.id),
  ]);
  for (const cap of story.capitulos || []) {
    if (!legacyIds.has(cap.id)) rebuilt.push(cap);
  }

  story.capitulos = rebuilt;
  return story;
}

function formatMinSec(totalSeconds) {
  const s = Math.round(totalSeconds);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m} min ${String(r).padStart(2, '0')} s`;
}

function splitVerticalCounts(n) {
  // Descompone n >= 2 en grupos de 3 (trípticos) y 2 (dípticos) sin dejar ninguna foto sola
  const groups = [];
  let rem = n;
  while (rem > 0) {
    if (rem === 4) {
      groups.push(2, 2);
      rem = 0;
    } else if (rem === 2) {
      groups.push(2);
      rem = 0;
    } else if (rem >= 3) {
      groups.push(3);
      rem -= 3;
    } else {
      groups.push(1);
      rem = 0;
    }
  }
  return groups;
}

function computeStats(story, fotoAnualSec, dipticoSec, tripticoSec = 6.0) {
  const d = story.tiemposPorDefecto || {};
  let fixedSec = 0;
  let singlePhotoSlots = 0;
  let diptychSlots = 0;
  let triptychSlots = 0;
  let activeYearChapters = 0;

  if (story.intro && story.intro.activo !== false) {
    fixedSec += story.intro.archivo ? (story.intro.duracionEstimada ?? 45) : 6.5;
  }

  for (const cap of story.capitulos || []) {
    const isBabies = cap.tipo === 'guaguitas';
    const items = cap.elementos || [];
    if (!isBabies && items.length === 0 && !cap.mostrarSiVacio) continue;
    if (!isBabies && cap.carpeta) activeYearChapters += 1;

    if (cap.mostrarPortada !== false) {
      fixedSec += cap.duracionPortada ?? (cap.ano ? (d.portadaAno ?? 7.0) : (d.portadaCapitulo ?? 7.0));
    }

    const allowCollage = !isBabies && cap.agruparVerticales !== false;
    let verticalSegmentCount = 0;

    const flushVerticals = () => {
      if (verticalSegmentCount <= 0) return;
      for (const g of splitVerticalCounts(verticalSegmentCount)) {
        if (g === 3) triptychSlots += 1;
        else if (g === 2) diptychSlots += 1;
        else singlePhotoSlots += 1;
      }
      verticalSegmentCount = 0;
    };

    for (const it of items) {
      if (it.tipo === 'frase') {
        flushVerticals();
        fixedSec += it.duracion ?? d.frase ?? 5.4;
      } else if (it.tipo === 'video') {
        flushVerticals();
        fixedSec += it.duracionEstimada ?? 12;
      } else if (isBabies) {
        fixedSec += it.duracion ?? d.fotoGuaguita ?? 3.5;
      } else if (allowCollage && it.orientacion === 'vertical' && !it.texto && it.duracion === undefined) {
        verticalSegmentCount += 1;
      } else {
        if (it.duracion !== undefined) fixedSec += it.duracion;
        else singlePhotoSlots += 1;
      }
    }
    flushVerticals();

    if (cap.puenteFinal && cap.puenteFinal.texto) {
      fixedSec += cap.puenteFinal.duracion ?? 5.2;
    }
  }

  if (story.cierre) {
    if (story.cierre.dedicatoria) fixedSec += story.cierre.duracionDedicatoria ?? 7.5;
    const numStudents = (story.estudiantes || []).length;
    if (numStudents > 0) {
      fixedSec += story.cierre.duracionPortadaCreditos ?? 6.8;
      fixedSec += numStudents * (story.cierre.duracionEstudianteFinal ?? 4.6);
      if (story.cierre.mensajeFinal) fixedSec += 5.5;
    }
    for (const vf of story.cierre.videosFinales || []) {
      if (vf && vf.archivo) fixedSec += vf.duracionEstimada ?? 10;
    }
  }

  const totalSec =
    fixedSec +
    singlePhotoSlots * fotoAnualSec +
    diptychSlots * dipticoSec +
    triptychSlots * tripticoSec;
  return { totalSec, fixedSec, singlePhotoSlots, diptychSlots, triptychSlots, activeYearChapters };
}

function fileExistsRel(relPath) {
  if (!relPath) return false;
  const abs = path.resolve(ROOT, relPath);
  return fs.existsSync(abs) && fs.statSync(abs).isFile();
}

function main() {
  // Paso 0: Si el profesor dejó fotos nuevas en contenido/fotos-por-ordenar/, ordenarlas automáticamente por año
  const classified = classifyInbox();
  if (classified.total > 0) {
    console.log('\n------------------------------------------------------------');
    console.log(`  CLASIFICACIÓN AUTOMÁTICA: ${classified.total} archivo(s) movidos por año`);
    for (const y of Object.keys(classified.byYear).sort()) {
      const e = classified.byYear[y];
      console.log(`    · ${y} (${e.curso}): ${e.count}`);
    }
    if (classified.reviewItems.length > 0) {
      console.log(`    · Por revisar (sin fecha confiable): ${classified.reviewItems.length} -> contenido/por-revisar/`);
    }
    console.log('------------------------------------------------------------');
  }

  const storyPath = path.join(ROOT, 'historia.json');
  let story = fs.existsSync(storyPath)
    ? JSON.parse(fs.readFileSync(storyPath, 'utf8'))
    : createDefaultStory();
  story = ensureYearlySchema(story);

  // 1. Detectar escudo personalizado si existe contenido/escudo.(png|jpg|webp|svg)
  const contenidoRootFiles = listFiles('contenido', IMAGE_EXTS);
  const crest = contenidoRootFiles.find((f) => /^escudo\./i.test(f.name));
  if (crest) {
    story.escudo = crest.rel;
  } else if (story.escudo && !fileExistsRel(story.escudo)) {
    story.escudo = '';
  }

  // 2. Detectar video de introducción en contenido/00-intro
  if (story.intro) {
    const introFolder = story.intro.carpeta || 'contenido/00-intro';
    const introVideos = listFiles(introFolder, VIDEO_EXTS);
    if (introVideos.length > 0) {
      if (!story.intro.archivo || !fileExistsRel(story.intro.archivo)) {
        story.intro.archivo = introVideos[0].rel;
      }
      const realIntroDur = getMp4DurationSec(path.resolve(ROOT, story.intro.archivo));
      if (realIntroDur > 0) story.intro.duracionEstimada = realIntroDur;
    } else if (story.intro.archivo && !fileExistsRel(story.intro.archivo)) {
      story.intro.archivo = '';
    }
  }

  // 3. Detectar pistas de música disponibles en contenido/musica
  const musicFiles = listFiles('contenido/musica', AUDIO_EXTS);
  const pickMusic = (tramo) => {
    if (musicFiles.length === 0) return '';
    if (tramo === 'guaguitas') {
      return (musicFiles.find((m) => /guagu|bebe|cuna|01/i.test(m.name)) || musicFiles[0]).rel;
    }
    if (tramo === 'infancia') {
      return (musicFiles.find((m) => /escuela|infancia|ninez|02/i.test(m.name)) || musicFiles[Math.min(1, musicFiles.length - 1)]).rel;
    }
    if (tramo === 'crecimiento') {
      const third = musicFiles.length >= 4 ? musicFiles[2] : musicFiles[Math.min(1, musicFiles.length - 1)];
      return (musicFiles.find((m) => /crec|medio|03/i.test(m.name)) || third).rel;
    }
    // despedida (7°–8° y cierre)
    return (musicFiles.find((m) => /despedida|final|cierre|octavo|04/i.test(m.name)) || musicFiles[musicFiles.length - 1]).rel;
  };

  // 4. Sincronizar guagüitas y cada año con su carpeta
  let totalBabies = 0;
  let totalSchoolPhotos = 0;
  let totalVideos = 0;
  const yearBreakdown = [];

  for (const cap of story.capitulos || []) {
    const tramo = cap.tipo === 'guaguitas' ? 'guaguitas' : (cap.tramoMusica || 'infancia');
    if (!cap.musica || !fileExistsRel(cap.musica)) {
      cap.musica = pickMusic(tramo);
    }

    if (!cap.carpeta) continue;

    const allMediaExts = new Set([...IMAGE_EXTS, ...VIDEO_EXTS]);
    const foundFiles = listFiles(cap.carpeta, allMediaExts);
    const foundByRel = new Map(foundFiles.map((f) => [f.rel, f]));

    const existingItems = Array.isArray(cap.elementos) ? cap.elementos : [];
    const existingByFile = new Map();
    const manualQuotes = [];

    for (const item of existingItems) {
      if (item.tipo === 'frase') {
        manualQuotes.push(item);
      } else if (item.archivo) {
        existingByFile.set(item.archivo, item);
      }
    }

    // Reconstruir en orden natural de archivo (01..20 en guagüitas, AAAA-MM-DD en años)
    // preservando todos los textos, nombres y ajustes personalizados de cada archivo
    const keptItems = [];
    for (const f of foundFiles) {
      const prev = existingByFile.get(f.rel);
      if (VIDEO_EXTS.has(f.ext)) {
        const realDur = getMp4DurationSec(f.abs);
        keptItems.push(
          prev
            ? {
                ...prev,
                tipo: 'video',
                archivo: f.rel,
                duracionEstimada: realDur > 0 ? realDur : (prev.duracionEstimada ?? 12),
              }
            : {
                tipo: 'video',
                archivo: f.rel,
                audio: 'mix',
                texto: '',
                duracionEstimada: realDur > 0 ? realDur : 12,
              }
        );
        totalVideos += 1;
      } else if (cap.tipo === 'guaguitas') {
        keptItems.push(
          prev
            ? { ...prev, tipo: 'foto', archivo: f.rel }
            : {
                tipo: 'foto',
                archivo: f.rel,
                nombre: filenameToStudentName(f.name),
                nota: '',
              }
        );
        totalBabies += 1;
      } else {
        const orientacion = detectImageOrientation(f.abs);
        keptItems.push(
          prev
            ? { ...prev, tipo: 'foto', archivo: f.rel, orientacion }
            : {
                tipo: 'foto',
                archivo: f.rel,
                orientacion,
                texto: '',
              }
        );
        totalSchoolPhotos += 1;
      }
    }

    // Mantener frases manuales agregadas en el capítulo
    for (const q of manualQuotes) {
      keptItems.push(q);
    }

    cap.elementos = keptItems;
    if (cap.ano && keptItems.length > 0) {
      yearBreakdown.push(`${cap.ano} (${cap.titulo}): ${keptItems.length}`);
    }
  }

  // Música de cierre
  if (story.cierre && (!story.cierre.musica || !fileExistsRel(story.cierre.musica))) {
    story.cierre.musica = pickMusic('despedida');
  }

  // Sincronizar lista de estudiantes para créditos si está vacía
  const babiesChapter = (story.capitulos || []).find((c) => c.tipo === 'guaguitas');
  if (babiesChapter && (!Array.isArray(story.estudiantes) || story.estudiantes.length === 0)) {
    story.estudiantes = (babiesChapter.elementos || [])
      .filter((e) => e.tipo === 'foto' && e.nombre)
      .map((e) => e.nombre);
  }

  // Emparejar fotos "Antes" (01-guaguitas) y "Ahora" (07-retratos-2026) por N° de lista (01..20)
  const extractListNum = (filePathOrName) => {
    const base = path.basename(filePathOrName || '');
    const m = /^(\d{1,2})[-_.\s]/.exec(base);
    return m ? parseInt(m[1], 10) : null;
  };

  const beforeByNum = new Map();
  if (babiesChapter) {
    (babiesChapter.elementos || []).forEach((el, idx) => {
      if (el.tipo === 'foto' && el.archivo) {
        const num = extractListNum(el.archivo) ?? (idx + 1);
        beforeByNum.set(num, el.archivo);
      }
    });
  }

  const portraitsFolder = story.cierre?.carpetaRetratos2026 || 'contenido/07-retratos-2026';
  const portraits2026Files = listFiles(portraitsFolder, IMAGE_EXTS);
  const afterByNum = new Map();
  portraits2026Files.forEach((f, idx) => {
    const num = extractListNum(f.name) ?? (idx + 1);
    afterByNum.set(num, f.rel);
  });

  const closingVideosFolder = story.cierre?.carpetaVideosFinales || 'contenido/08-cierre-epico';
  const closingVideoFiles = listFiles(closingVideosFolder, VIDEO_EXTS);

  if (story.cierre) {
    story.cierre.carpetaRetratos2026 = portraitsFolder;
    story.cierre.carpetaVideosFinales = closingVideosFolder;
    if (!story.cierre.audioVideosFinales) story.cierre.audioVideosFinales = 'silencio';
    story.cierre.videosFinales = closingVideoFiles.map((f) => {
      const realDur = getMp4DurationSec(f.abs);
      return {
        archivo: f.rel,
        duracionEstimada: realDur > 0 ? realDur : 10,
      };
    });
    story.cierre.retratosEstudiantes = (story.estudiantes || []).map((nombre, idx) => {
      const numero = idx + 1;
      return {
        numero,
        nombre,
        fotoAntes: beforeByNum.get(numero) || '',
        fotoAhora: afterByNum.get(numero) || '',
      };
    });
  }

  // 5. Ajuste automático inteligente del ritmo si hay muchas fotos (para acercarse a <= 10 min)
  let baseFoto = 4.0;
  let baseDiptico = 5.0;
  let baseTriptico = 6.0;
  let autoAdjustedNote = '';
  const targetSec = (story.duracionObjetivoMinutos ?? 9.5) * 60;

  if (story.ajusteAutomaticoRitmo) {
    const initial = computeStats(story, baseFoto, baseDiptico, baseTriptico);
    const variableSlots = initial.singlePhotoSlots + initial.diptychSlots * 1.25 + initial.triptychSlots * 1.5;
    if (initial.totalSec > targetSec && variableSlots > 0) {
      const available = Math.max(60, targetSec - initial.fixedSec);
      const idealSingle = Math.max(2.5, Math.min(4.0, available / variableSlots));
      const idealDiptych = Math.max(3.6, Math.min(5.0, idealSingle * 1.28));
      const idealTriptych = Math.max(4.4, Math.min(6.0, idealSingle * 1.52));
      story.tiemposPorDefecto.fotoAnual = Number(idealSingle.toFixed(1));
      story.tiemposPorDefecto.diptico = Number(idealDiptych.toFixed(1));
      story.tiemposPorDefecto.triptico = Number(idealTriptych.toFixed(1));
      autoAdjustedNote = `Ritmo ajustado automáticamente a ${story.tiemposPorDefecto.fotoAnual}s/foto, ${story.tiemposPorDefecto.diptico}s/díptico y ${story.tiemposPorDefecto.triptico}s/tríptico.`;
    } else {
      story.tiemposPorDefecto.fotoAnual = baseFoto;
      story.tiemposPorDefecto.diptico = baseDiptico;
      story.tiemposPorDefecto.triptico = baseTriptico;
    }
  }

  const finalStats = computeStats(
    story,
    story.tiemposPorDefecto.fotoAnual ?? 4.0,
    story.tiemposPorDefecto.diptico ?? 5.0,
    story.tiemposPorDefecto.triptico ?? 6.0
  );

  // Guardar historia.json
  fs.writeFileSync(storyPath, JSON.stringify(story, null, 2) + '\n', 'utf8');

  // 6. Generar cache-manifest.json
  const manifestSet = new Set([
    './',
    './index.html',
    './manifest.webmanifest',
    './historia.json',
    './cache-manifest.json',
    './assets/css/fonts.css',
    './assets/css/styles.css',
    './assets/img/fondo-historia.jpeg',
    './assets/js/app.js',
    './assets/js/engine.js',
    './assets/js/audio.js',
    './assets/js/offline.js',
    './assets/icons/icon.svg',
  ]);

  const fontsDir = path.join(ROOT, 'assets/fonts');
  if (fs.existsSync(fontsDir)) {
    for (const f of fs.readdirSync(fontsDir)) {
      if (f.endsWith('.woff2')) manifestSet.add(`./assets/fonts/${f}`);
    }
  }

  const addMediaIfExists = (rel) => {
    if (rel && fileExistsRel(rel)) manifestSet.add(rel);
  };

  addMediaIfExists(story.escudo);
  addMediaIfExists(story.intro?.archivo);
  for (const cap of story.capitulos || []) {
    addMediaIfExists(cap.musica);
    for (const el of cap.elementos || []) {
      addMediaIfExists(el.archivo);
    }
  }
  addMediaIfExists(story.cierre?.musica);
  for (const r of story.cierre?.retratosEstudiantes || []) {
    addMediaIfExists(r.fotoAntes);
    addMediaIfExists(r.fotoAhora);
  }
  for (const vf of story.cierre?.videosFinales || []) {
    addMediaIfExists(vf.archivo);
  }

  const manifestFiles = [...manifestSet];
  let totalBytes = 0;
  const heavyWarnings = [];

  for (const rel of manifestFiles) {
    if (rel === './') continue;
    const abs = path.resolve(ROOT, rel);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      const sz = fs.statSync(abs).size;
      totalBytes += sz;
      if (sz > 80 * 1024 * 1024) {
        heavyWarnings.push(`${rel} (${(sz / 1024 / 1024).toFixed(1)} MB)`);
      }
    }
  }

  const cacheManifest = {
    actualizado: new Date().toISOString(),
    totalArchivos: manifestFiles.length,
    pesoTotalMB: Number((totalBytes / 1024 / 1024).toFixed(2)),
    archivos: manifestFiles,
  };

  fs.writeFileSync(
    path.join(ROOT, 'cache-manifest.json'),
    JSON.stringify(cacheManifest, null, 2) + '\n',
    'utf8'
  );

  // Contar si quedan archivos en contenido/por-revisar
  const pendingReview = listFiles('contenido/por-revisar', new Set([...IMAGE_EXTS, ...VIDEO_EXTS])).length;

  console.log('\n============================================================');
  console.log('  PELÍCULA ACTUALIZADA · ESCUELA ROBERTO OJEDA TORRES');
  console.log('============================================================');
  console.log(`  Video introductorio : ${story.intro?.archivo || '(aún sin video en contenido/00-intro/)'}`);
  console.log(`  Fotos de guagüitas  : ${totalBabies}`);
  console.log(`  Fotos por año       : ${totalSchoolPhotos} (${finalStats.activeYearChapters} años con material)`);
  if (yearBreakdown.length > 0) {
    yearBreakdown.forEach((line) => console.log(`     · ${line}`));
  }
  console.log(`  Clips de video      : ${totalVideos}`);
  console.log(`  Pistas de música    : ${musicFiles.length}`);
  console.log(`  Estudiantes créditos: ${(story.estudiantes || []).length} (${portraits2026Files.length} con foto 2026 en ${portraitsFolder})`);
  console.log(`  Videos cierre épico : ${closingVideoFiles.length} archivo(s) en ${closingVideosFolder}`);
  console.log(`  Archivos caché PWA  : ${manifestFiles.length} (${cacheManifest.pesoTotalMB} MB)`);
  console.log(`  Duración estimada   : ${formatMinSec(finalStats.totalSec)}`);
  if (autoAdjustedNote) {
    console.log(`  [RITMO] ${autoAdjustedNote}`);
  }
  if (finalStats.totalSec > 600) {
    console.log('  [AVISO] Aún supera los 10 min debido al alto volumen de fotos/videos. Puedes reducir un poco fotos por año o el tiempo de guagüitas.');
  }
  if (pendingReview > 0) {
    console.log(`  [REVISIÓN] Tienes ${pendingReview} archivo(s) en contenido/por-revisar/ esperando que los ubiques en su año.`);
  }
  if (heavyWarnings.length > 0) {
    console.log('  [AVISO] Archivos >80 MB (cuidado con el límite de GitHub 100 MB):');
    heavyWarnings.forEach((w) => console.log(`          - ${w}`));
  }
  console.log('============================================================\n');
}

main();
