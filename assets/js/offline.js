/**
 * Gestor de Preparación Offline (PWA + Cache Storage)
 * Permite verificar y descargar el 100% de fotos, videos, música y fuentes antes de ir al gimnasio.
 */

export const CACHE_NAME = 'licenciatura-rot-v20';

export class OfflineManager {
  constructor() {
    this.supported = 'caches' in window && 'serviceWorker' in navigator;
    this.manifestUrls = [];
  }

  async init() {
    if (this.supported && window.isSecureContext) {
      try {
        await navigator.serviceWorker.register('./sw.js', { scope: './' });
      } catch (err) {
        console.warn('Service Worker no registrado:', err);
      }
    }
    return this.checkStatus();
  }

  async loadManifest() {
    const res = await fetch('./cache-manifest.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('No se encontró cache-manifest.json');
    const data = await res.json();
    this.manifestUrls = Array.isArray(data.archivos) ? data.archivos : [];
    return this.manifestUrls;
  }

  async checkStatus() {
    if (!this.supported) {
      return { supported: false, cached: 0, total: 0, ready: false };
    }

    try {
      const urls = await this.loadManifest();
      const cache = await caches.open(CACHE_NAME);
      let cachedCount = 0;

      for (const relUrl of urls) {
        const absUrl = new URL(relUrl, window.location.href).href;
        const match = await cache.match(absUrl, { ignoreSearch: true });
        if (match) cachedCount += 1;
      }

      return {
        supported: true,
        cached: cachedCount,
        total: urls.length,
        ready: urls.length > 0 && cachedCount >= urls.length,
      };
    } catch {
      return { supported: this.supported, cached: 0, total: 0, ready: false };
    }
  }

  async downloadAll(onProgress = () => {}) {
    if (!this.supported) {
      throw new Error('Este navegador no soporta almacenamiento offline.');
    }

    // Solicitar almacenamiento persistente para que Chrome/Edge no limpie el caché antes de la ceremonia
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      try {
        await navigator.storage.persist();
      } catch {}
    }

    const urls = await this.loadManifest();
    const cache = await caches.open(CACHE_NAME);
    const total = urls.length;
    let completed = 0;
    let failed = [];

    // Descarga en lotes pequeños de 4 archivos para mantener fluidez
    const batchSize = 4;
    for (let i = 0; i < urls.length; i += batchSize) {
      const batch = urls.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (relUrl) => {
          const absUrl = new URL(relUrl, window.location.href).href;
          try {
            const response = await fetch(absUrl, { cache: 'reload' });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            await cache.put(absUrl, response.clone());
          } catch (err) {
            failed.push({ url: relUrl, error: err.message });
          } finally {
            completed += 1;
            onProgress({ completed, total, current: relUrl, failedCount: failed.length });
          }
        })
      );
    }

    // Re-verificación final
    const status = await this.checkStatus();
    return { ...status, failed };
  }

  async clearCache() {
    if (!this.supported) return;
    await caches.delete(CACHE_NAME);
  }
}
