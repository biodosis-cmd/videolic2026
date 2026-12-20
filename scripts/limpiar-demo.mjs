#!/usr/bin/env node
/**
 * Elimina únicamente los archivos de demostración (los que comienzan con "demo-")
 * dentro de /contenido/ sin tocar tus fotos, videos ni canciones reales.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const CONTENIDO = path.join(ROOT, 'contenido');

let removed = 0;

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (entry.isFile() && /^demo-/i.test(entry.name)) {
      fs.unlinkSync(full);
      removed += 1;
    }
  }
}

walk(CONTENIDO);
console.log(`Se eliminaron ${removed} archivos de demostración.`);
