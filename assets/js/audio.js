/**
 * Motor de Audio Cinematográfico
 * - Doble canal (A/B) para crossfade suave entre pistas MP3/WAV por capítulo
 * - Audio ducking automático cuando entra un video con audio original
 * - Control de volumen general, silencio y pausa suave
 */

export class AudioEngine {
  constructor() {
    this.deckA = this._createDeck();
    this.deckB = this._createDeck();
    this.activeDeck = null;
    this.currentTrack = null;

    this.masterVolume = 0.85;
    this.isMuted = false;
    this.isPaused = false;
    this.duckFactor = 1.0; // 1.0 normal, 0.16 mix, 0.0 silencio total (intro/video original)

    this._fadeIntervals = new WeakMap();
    this._unlocked = false;
  }

  _createDeck() {
    const audio = new Audio();
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0;
    audio.crossOrigin = 'anonymous';
    return audio;
  }

  unlock() {
    if (this._unlocked) return;
    this._unlocked = true;
    // Preparar ambos canales dentro del gesto del usuario para evitar bloqueos de autoplay
    [this.deckA, this.deckB].forEach((deck) => {
      deck.muted = true;
      const p = deck.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          deck.pause();
          deck.currentTime = 0;
          deck.muted = false;
        }).catch(() => {
          deck.muted = false;
        });
      } else {
        deck.muted = false;
      }
    });
  }

  getTargetVolume() {
    if (this.isMuted || this.isPaused) return 0;
    return Math.max(0, Math.min(1, this.masterVolume * this.duckFactor));
  }

  /**
   * Cambia suavemente a la pista indicada (o mantiene la actual si es la misma)
   * Si trackUrl es null o vacío, baja suavemente a silencio.
   */
  async setTrack(trackUrl, fadeMs = 3000) {
    const normalized = trackUrl ? String(trackUrl).trim() : null;

    if (!normalized) {
      this.currentTrack = null;
      if (this.activeDeck) {
        const oldDeck = this.activeDeck;
        this.activeDeck = null;
        this._fadeVolume(oldDeck, 0, Math.min(fadeMs, 1600), () => {
          oldDeck.pause();
          oldDeck.currentTime = 0;
        });
      }
      return;
    }

    if (this.currentTrack === normalized && this.activeDeck) {
      if (!this.isPaused && this.activeDeck.paused) {
        this.activeDeck.play().catch(() => {});
      }
      this._fadeVolume(this.activeDeck, this.getTargetVolume(), 900);
      return;
    }

    const incoming = this.activeDeck === this.deckA ? this.deckB : this.deckA;
    const outgoing = this.activeDeck;

    this.currentTrack = normalized;
    this.activeDeck = incoming;

    this._stopFade(incoming);
    incoming.src = normalized;
    incoming.currentTime = 0;
    incoming.volume = 0;

    if (!this.isPaused) {
      try {
        await incoming.play();
      } catch {
        // Si el archivo no existe aún o el navegador bloqueó sin gesto, continuamos sin romper la película
      }
    }

    this._fadeVolume(incoming, this.getTargetVolume(), fadeMs);

    if (outgoing) {
      this._fadeVolume(outgoing, 0, fadeMs, () => {
        if (outgoing !== this.activeDeck) {
          outgoing.pause();
          outgoing.currentTime = 0;
        }
      });
    }
  }

  /**
   * Controla el audio ducking al reproducir clips de video
   * mode: 'none' | 'soft' | 'mute'
   */
  setDucking(mode = 'none', fadeMs = 1600) {
    if (mode === 'mute') this.duckFactor = 0.0;
    else if (mode === 'soft') this.duckFactor = 0.20;
    else this.duckFactor = 1.0;

    if (this.activeDeck) {
      const deck = this.activeDeck;
      if (mode !== 'mute' && !this.isPaused && deck.paused && this.currentTrack) {
        deck.play().catch(() => {});
      }
      this._fadeVolume(deck, this.getTargetVolume(), fadeMs, () => {
        if (this.duckFactor === 0 && deck === this.activeDeck && !this.isPaused) {
          deck.pause();
        }
      });
    }
  }

  setMasterVolume(vol01) {
    this.masterVolume = Math.max(0, Math.min(1, vol01));
    if (this.activeDeck) {
      this._fadeVolume(this.activeDeck, this.getTargetVolume(), 180);
    }
  }

  setMuted(muted) {
    this.isMuted = Boolean(muted);
    if (this.activeDeck) {
      this._fadeVolume(this.activeDeck, this.getTargetVolume(), 300);
    }
  }

  pause() {
    this.isPaused = true;
    if (this.activeDeck) {
      const deck = this.activeDeck;
      this._fadeVolume(deck, 0, 350, () => {
        if (this.isPaused) deck.pause();
      });
    }
  }

  resume() {
    this.isPaused = false;
    if (this.activeDeck && this.currentTrack) {
      this.activeDeck.play().catch(() => {});
      this._fadeVolume(this.activeDeck, this.getTargetVolume(), 500);
    }
  }

  stopAll() {
    this.currentTrack = null;
    this.activeDeck = null;
    this.isPaused = false;
    this.duckFactor = 1.0;
    [this.deckA, this.deckB].forEach((deck) => {
      this._stopFade(deck);
      deck.pause();
      deck.currentTime = 0;
      deck.volume = 0;
    });
  }

  _stopFade(deck) {
    const id = this._fadeIntervals.get(deck);
    if (id) {
      clearInterval(id);
      this._fadeIntervals.delete(deck);
    }
  }

  _fadeVolume(deck, targetVol, durationMs, onComplete) {
    this._stopFade(deck);
    const clampedTarget = Math.max(0, Math.min(1, targetVol));
    const startVol = deck.volume;
    const diff = clampedTarget - startVol;

    if (durationMs <= 30 || Math.abs(diff) < 0.005) {
      deck.volume = clampedTarget;
      if (onComplete) onComplete();
      return;
    }

    const steps = Math.max(8, Math.round(durationMs / 35));
    let step = 0;

    const timer = setInterval(() => {
      step += 1;
      const progress = Math.min(1, step / steps);
      // Curva suave ease-in-out
      const eased = progress < 0.5
        ? 2 * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 2) / 2;

      deck.volume = Math.max(0, Math.min(1, startVol + diff * eased));

      if (progress >= 1) {
        this._stopFade(deck);
        deck.volume = clampedTarget;
        if (onComplete) onComplete();
      }
    }, durationMs / steps);

    this._fadeIntervals.set(deck, timer);
  }
}
