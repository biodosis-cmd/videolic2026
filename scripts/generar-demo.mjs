#!/usr/bin/env node
/**
 * Generador de Material de Demostración
 * Crea 20 retratos ilustrativos de guagüitas, fotografías de prueba (horizontales y verticales)
 * para las 4 etapas escolares y 3 pistas musicales suaves (WAV) para probar hoy mismo
 * toda la película, las transiciones, los dípticos y el crossfade de audio.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const DEMO_STUDENTS = [
  'Agustín Morales', 'Antonia Vargas', 'Benjamín Castro', 'Camila Soto',
  'Cristóbal Muñoz', 'Emilia Contreras', 'Felipe Herrera', 'Florencia Díaz',
  'Gabriel Alarcón', 'Isidora Fuentes', 'Joaquín Paredes', 'Josefa Riquelme',
  'Lucas Sepúlveda', 'Maite Cárdenas', 'Martín Navarro', 'Matilda Vera',
  'Nicolás Bahamonde', 'Renata Oyarzún', 'Tomás Sandoval', 'Valentina Rojas',
];

function slugify(name) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '_');
}

function makeBabySvg(index, name) {
  const palettes = [
    ['#3c2b21', '#7c563c', '#e8c493'],
    ['#362824', '#6d4b3f', '#f0cfb0'],
    ['#2f2723', '#69513c', '#e6c58e'],
    ['#3d2f22', '#826142', '#f2d8b4'],
  ];
  const [c1, c2, c3] = palettes[index % palettes.length];
  const isVertical = index % 2 === 0;
  const w = isVertical ? 800 : 960;
  const h = isVertical ? 1000 : 800;
  const cx = w / 2;
  const cy = h * 0.43;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>
    <radialGradient id="g${index}" cx="50%" cy="38%" r="70%">
      <stop offset="0%" stop-color="${c2}"/>
      <stop offset="70%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="#19130f"/>
    </radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#g${index})"/>
  <circle cx="${cx}" cy="${cy - 40}" r="180" fill="${c3}" opacity="0.14"/>
  <circle cx="${cx}" cy="${cy - 30}" r="88" fill="${c3}" opacity="0.28"/>
  <path d="M${cx - 145} ${cy + 210} C${cx - 130} ${cy + 85}, ${cx + 130} ${cy + 85}, ${cx + 145} ${cy + 210} Z" fill="${c3}" opacity="0.24"/>
  <text x="${cx}" y="${h * 0.78}" text-anchor="middle" fill="${c3}" font-family="Georgia, serif" font-style="italic" font-size="36" opacity="0.9">Foto de guagüita · ~1 año</text>
  <text x="${cx}" y="${h * 0.85}" text-anchor="middle" fill="#f7efe0" font-family="system-ui, sans-serif" font-size="22" letter-spacing="3" opacity="0.55">EJEMPLO ${String(index + 1).padStart(2, '0')} · REEMPLAZAR POR FOTO REAL</text>
</svg>`;
}

function makeStagePhotoSvg({ title, subtitle, colors, vertical = false, tag = '' }) {
  const w = vertical ? 900 : 1600;
  const h = vertical ? 1200 : 960;
  const [c1, c2, accent] = colors;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="${c2}"/>
    </linearGradient>
    <radialGradient id="sun" cx="72%" cy="28%" r="48%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.38"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <rect width="${w}" height="${h}" fill="url(#sun)"/>
  <!-- Silueta suave de montañas/entorno rural -->
  <path d="M0 ${h * 0.74} Q${w * 0.22} ${h * 0.58} ${w * 0.48} ${h * 0.71} T${w} ${h * 0.65} L${w} ${h} L0 ${h} Z" fill="#0b0c10" opacity="0.32"/>
  <path d="M0 ${h * 0.82} Q${w * 0.35} ${h * 0.72} ${w * 0.66} ${h * 0.84} T${w} ${h * 0.78} L${w} ${h} L0 ${h} Z" fill="#08090c" opacity="0.45"/>
  <rect x="${w * 0.06}" y="${h * 0.07}" width="${w * 0.88}" height="${h * 0.86}" rx="18" fill="none" stroke="${accent}" stroke-opacity="0.24" stroke-width="2"/>
  <text x="${w / 2}" y="${h * 0.42}" text-anchor="middle" fill="${accent}" font-family="system-ui, sans-serif" font-size="${vertical ? 26 : 30}" letter-spacing="6" opacity="0.85">${tag}</text>
  <text x="${w / 2}" y="${h * 0.51}" text-anchor="middle" fill="#f7efe0" font-family="Georgia, serif" font-size="${vertical ? 54 : 74}">${title}</text>
  <text x="${w / 2}" y="${h * 0.59}" text-anchor="middle" fill="#f7efe0" font-family="Georgia, serif" font-style="italic" font-size="${vertical ? 30 : 38}" opacity="0.76">${subtitle}</text>
  <text x="${w / 2}" y="${h * 0.88}" text-anchor="middle" fill="#f7efe0" font-family="system-ui, sans-serif" font-size="22" letter-spacing="3" opacity="0.45">FOTOGRAFÍA DE DEMOSTRACIÓN · REEMPLAZAR CON TU ARCHIVO</text>
</svg>`;
}

/**
 * Genera una pista WAV instrumental cálida y suave (tipo piano eléctrico / caja musical)
 * para probar el crossfade real entre actos sin necesitar MP3 todavía.
 */
function generateWarmAmbientWav(filePath, chordProgression, tempoSec = 3.2) {
  const sampleRate = 22050;
  const totalSec = chordProgression.length * tempoSec;
  const numSamples = Math.floor(sampleRate * totalSec);
  const dataBytes = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataBytes);

  // Encabezado WAV PCM 16-bit mono
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataBytes, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataBytes, 40);

  for (let i = 0; i < numSamples; i += 1) {
    const t = i / sampleRate;
    const chordIdx = Math.min(chordProgression.length - 1, Math.floor(t / tempoSec));
    const localT = t - chordIdx * tempoSec;
    const notes = chordProgression[chordIdx];

    // Envolvente suave de piano/pad cálido
    const attack = Math.min(1, localT / 0.14);
    const decay = Math.exp(-localT * 0.72);
    const loopFade = Math.min(1, t / 0.4) * Math.min(1, (totalSec - t) / 0.5);

    let sample = 0;
    for (let n = 0; n < notes.length; n += 1) {
      const freq = notes[n];
      const noteDelay = n * 0.18;
      if (localT >= noteDelay) {
        const nt = localT - noteDelay;
        const env = Math.min(1, nt / 0.08) * Math.exp(-nt * 0.85);
        // Fundamental + 2° armónico suave (sonido cálido tipo Rhodes)
        sample += (Math.sin(2 * Math.PI * freq * nt) * 0.75 + Math.sin(4 * Math.PI * freq * nt) * 0.18) * env;
      }
    }

    sample = (sample / notes.length) * attack * (0.45 + 0.55 * decay) * loopFade * 0.36;
    const clamped = Math.max(-1, Math.min(1, sample));
    buffer.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }

  fs.writeFileSync(filePath, buffer);
}

function main() {
  // 1. 20 fotos de guagüitas demo
  const babyDir = path.join(ROOT, 'contenido/01-guaguitas');
  fs.mkdirSync(babyDir, { recursive: true });
  DEMO_STUDENTS.forEach((student, i) => {
    const fname = `demo-${String(i + 1).padStart(2, '0')}-${slugify(student)}.svg`;
    fs.writeFileSync(path.join(babyDir, fname), makeBabySvg(i, student), 'utf8');
  });

  // 2. Fotos de ejemplo distribuidas por años (2018 -> 2026) con mezcla horizontal y vertical
  const stageDemos = [
    {
      dir: 'contenido/2018-kinder',
      colors: ['#1e2729', '#394c48', '#ebc98d'],
      tag: '2018 · KÍNDER',
      items: [
        { file: 'demo-2018-03-10-primer-dia.svg', title: 'Nuestro Primer Día', subtitle: 'Mochilas gigantes y sonrisas nerviosas', vertical: false },
        { file: 'demo-2018-09-14-juegos-patio.svg', title: 'Recreo en el Patio', subtitle: 'Primeros juegos compartidos', vertical: true },
        { file: 'demo-2018-11-20-pintando.svg', title: 'Manos con Témpera', subtitle: 'Tardes de arte y alegría', vertical: true },
      ],
    },
    {
      dir: 'contenido/2019-1-basico',
      colors: ['#172536', '#2e4860', '#e9c88a'],
      tag: '2019 · 1° BÁSICO',
      items: [
        { file: 'demo-2019-04-12-primeras-letras.svg', title: 'Las Primeras Letras', subtitle: 'Descubriendo el placer de leer', vertical: false },
        { file: 'demo-2019-09-16-acto-septiembre.svg', title: 'Fiestas Patrias', subtitle: 'Cuecas y aplausos en la escuela', vertical: true },
        { file: 'demo-2019-10-25-salida-terreno.svg', title: 'Salida a Terreno', subtitle: 'Explorando nuestra naturaleza rural', vertical: true },
      ],
    },
    {
      dir: 'contenido/2022-4-basico',
      colors: ['#182334', '#372e4c', '#ebd098'],
      tag: '2022 · 4° BÁSICO',
      items: [
        { file: 'demo-2022-05-18-creciendo-unidos.svg', title: 'Creciendo Unidos', subtitle: 'Compañerismo que se fortalece cada año', vertical: false },
        { file: 'demo-2022-10-08-alianzas.svg', title: 'Semana de Aniversario', subtitle: 'Risas y espíritu de curso', vertical: true },
        { file: 'demo-2022-11-15-proyecto.svg', title: 'Feria y Proyectos', subtitle: 'Aprendiendo a trabajar en equipo', vertical: true },
      ],
    },
    {
      dir: 'contenido/2025-7-basico',
      colors: ['#161e2e', '#2f334a', '#efd39a'],
      tag: '2025 · 7° BÁSICO',
      items: [
        { file: 'demo-2025-08-22-paseo.svg', title: 'Aventuras de 7°', subtitle: 'En la recta final de la básica', vertical: false },
      ],
    },
    {
      dir: 'contenido/2026-8-basico',
      colors: ['#141c2c', '#3c2e22', '#f3d494'],
      tag: '2026 · 8° BÁSICO',
      items: [
        { file: 'demo-2026-04-10-poleron.svg', title: 'Nuestro Polerón de 8°', subtitle: 'Orgullo de ser la generación mayor', vertical: false },
        { file: 'demo-2026-10-14-ultimo-paseo.svg', title: 'El Último Paseo', subtitle: 'Instantes que guardaremos siempre', vertical: true },
        { file: 'demo-2026-11-28-abrazos.svg', title: 'Amistad para la Vida', subtitle: 'Listos para un nuevo horizonte', vertical: true },
        { file: 'demo-2026-12-05-foto-generacion.svg', title: 'Generación 8° Básico 2026', subtitle: 'Escuela Roberto Ojeda Torres', vertical: false },
      ],
    },
  ];

  for (const st of stageDemos) {
    const full = path.join(ROOT, st.dir);
    fs.mkdirSync(full, { recursive: true });
    for (const item of st.items) {
      fs.writeFileSync(
        path.join(full, item.file),
        makeStagePhotoSvg({
          title: item.title,
          subtitle: item.subtitle,
          colors: st.colors,
          vertical: item.vertical,
          tag: st.tag,
        }),
        'utf8'
      );
    }
  }

  // 3. Tres pistas de música instrumental suave (WAV) para probar crossfades por acto
  const musicDir = path.join(ROOT, 'contenido/musica');
  fs.mkdirSync(musicDir, { recursive: true });

  // Pista 1: Guagüitas (Fa mayor dulce tipo caja musical)
  generateWarmAmbientWav(path.join(musicDir, 'demo-01-guaguitas.wav'), [
    [349.23, 440.0, 523.25, 659.25], // Fmaj7
    [293.66, 349.23, 440.0, 523.25], // Dm7
    [233.08, 349.23, 440.0, 587.33], // Bbmaj7
    [261.63, 329.63, 392.0, 523.25], // C
  ], 3.4);

  // Pista 2: Etapas escolares (Sol mayor cálido y luminoso)
  generateWarmAmbientWav(path.join(musicDir, 'demo-02-escuela.wav'), [
    [196.0, 293.66, 392.0, 493.88],  // G
    [220.0, 329.63, 392.0, 523.25],  // Am7
    [261.63, 329.63, 392.0, 493.88], // Cmaj7
    [293.66, 369.99, 440.0, 587.33], // D
  ], 3.0);

  // Pista 3: 8° Básico y Despedida (Re mayor emotivo y amplio)
  generateWarmAmbientWav(path.join(musicDir, 'demo-03-despedida.wav'), [
    [146.83, 220.0, 293.66, 369.99], // D
    [123.47, 220.0, 293.66, 369.99], // Bm7
    [196.0, 246.94, 293.66, 369.99], // Gmaj7
    [220.0, 277.18, 329.63, 440.0],  // A
  ], 3.6);

  console.log('Material de demostración generado correctamente.');
}

main();
