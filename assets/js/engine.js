/**
 * Motor Cinematográfico de Línea de Tiempo
 * - Compila historia.json en una película continua sin cortes
 * - Escenario dual (A/B) para fundidos suaves
 * - Precarga anticipada (lookahead) de imágenes y videos
 * - Emparejamiento inteligente en dípticos para fotos verticales de etapas escolares
 * - Manejo exacto de pausa/reanudación, saltos por capítulo y créditos finales
 */

const IS_LOCALHOST =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const LOCAL_SESSION_BUST = Date.now();

function mediaUrl(url) {
  if (!url) return '';
  if (!IS_LOCALHOST) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}t=${LOCAL_SESSION_BUST}`;
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export class ParticleAtmosphere {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.running = false;
    this.color = '238, 198, 132';
    this.speedMultiplier = 1;
    this._resize = this._resize.bind(this);
    this._loop = this._loop.bind(this);

    this._resize();
    window.addEventListener('resize', this._resize);
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.floor(this.w * dpr);
    this.canvas.height = Math.floor(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._initParticles();
  }

  _initParticles() {
    const count = Math.min(48, Math.max(20, Math.floor((this.w * this.h) / 36000)));
    this.particles = Array.from({ length: count }, () => ({
      x: Math.random() * this.w,
      y: Math.random() * this.h,
      r: 0.9 + Math.random() * 2.4,
      vx: (Math.random() - 0.5) * 0.16,
      vy: -0.08 - Math.random() * 0.24,
      alpha: 0.14 + Math.random() * 0.42,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  setTheme(theme) {
    const map = {
      ceremony: '245, 174, 72',
      babies: '248, 198, 118',
      prebasica: '244, 152, 62',
      'primer-ciclo': '242, 134, 48',
      'segundo-ciclo': '246, 166, 66',
      octavo: '250, 188, 72',
      cierre: '252, 204, 96',
    };
    this.color = map[theme] || '245, 174, 72';
  }

  start() {
    if (this.running) return;
    this.running = true;
    requestAnimationFrame(this._loop);
  }

  _loop(ts) {
    if (!this.running) return;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);

    for (const p of this.particles) {
      p.x += p.vx * this.speedMultiplier;
      p.y += p.vy * this.speedMultiplier;
      if (p.y < -12) {
        p.y = this.h + 12;
        p.x = Math.random() * this.w;
      }
      if (p.x < -12) p.x = this.w + 12;
      if (p.x > this.w + 12) p.x = -12;

      const twinkle = 0.65 + 0.35 * Math.sin(ts * 0.0011 + p.phase);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${this.color}, ${(p.alpha * twinkle).toFixed(3)})`;
      ctx.fill();
    }

    requestAnimationFrame(this._loop);
  }
}

/**
 * Compila historia.json en escenas reproducibles y calcula tiempos exactos
 */
export function buildTimeline(story) {
  const scenes = [];
  const chapters = [];
  const defaults = story.tiemposPorDefecto || {};
  const tPortada = defaults.portadaCapitulo ?? 7.0;
  const tPortadaAno = defaults.portadaAno ?? 7.0;
  const tGuaguita = defaults.fotoGuaguita ?? 3.6;
  const tFoto = defaults.fotoAnual ?? defaults.fotoEtapa ?? 4.2;
  const tDiptico = defaults.diptico ?? 5.0;
  const tTriptico = defaults.triptico ?? 6.0;
  const tFrase = defaults.frase ?? 5.6;

  const pushChapterStart = (id, title, theme) => {
    chapters.push({
      id,
      title,
      theme: theme || 'ceremony',
      sceneIndex: scenes.length,
      startTime: scenes.reduce((acc, s) => acc + s.duration, 0),
    });
  };

  // 1. Video de introducción
  if (story.intro && story.intro.activo !== false) {
    pushChapterStart('intro', story.intro.titulo || 'Video de Introducción', 'ceremony');
    scenes.push({
      type: 'intro-video',
      chapterId: 'intro',
      chapterTitle: story.intro.titulo || 'Introducción',
      theme: 'ceremony',
      src: story.intro.archivo || '',
      fit: story.intro.ajuste || 'contain',
      duration: story.intro.archivo ? (story.intro.duracionEstimada ?? 45) : 6.5,
      music: null,
      audioMode: 'original',
      showBadge: false,
    });
  }

  // 2. Bloques / Capítulos principales (Guagüitas + Recorrido por Años)
  let lastMusic = null;
  for (const cap of story.capitulos || []) {
    const items = cap.elementos || [];
    const isBabies = cap.tipo === 'guaguitas';

    // Omitir automáticamente años sin fotos/videos (a menos que se marque mostrarSiVacio: true)
    if (!isBabies && items.length === 0 && !cap.mostrarSiVacio) {
      continue;
    }

    const theme = cap.tema || 'ceremony';
    const chapterMusic = cap.musica !== undefined ? cap.musica : lastMusic;
    if (cap.musica !== undefined) lastMusic = cap.musica;

    const displayTitle = cap.ano ? `${cap.ano} · ${cap.titulo}` : cap.titulo;
    pushChapterStart(cap.id, displayTitle, theme);

    // Portada de capítulo o año
    if (cap.mostrarPortada !== false) {
      scenes.push({
        type: 'chapter-title',
        chapterId: cap.id,
        chapterTitle: displayTitle,
        theme,
        year: cap.ano || '',
        kicker: cap.etiqueta || '',
        heading: cap.titulo,
        subtitle: cap.subtitulo || '',
        duration: cap.duracionPortada ?? (cap.ano ? tPortadaAno : tPortada),
        music: chapterMusic,
        showBadge: false,
      });
    }

    const allowCollage = !isBabies && cap.agruparVerticales !== false;

    // Agrupación inteligente por segmentos: junta fotos verticales en trípticos (3) y dípticos (2)
    // sin dejar fotos verticales solas cuando haya 2 o más en el mismo tramo del año
    const emitSegment = (segment) => {
      if (!segment.length) return;
      if (!allowCollage) {
        for (const item of segment) {
          scenes.push({
            type: 'photo-single',
            chapterId: cap.id,
            chapterTitle: displayTitle,
            theme,
            src: item.archivo,
            caption: item.texto || item.pie || '',
            effect: item.efecto || '',
            duration: item.duracion ?? tFoto,
            music: chapterMusic,
            showBadge: true,
            motionVariant: scenes.length % 4,
          });
        }
        return;
      }

      const verticals = [];
      const tokens = [];
      for (const item of segment) {
        if (item.orientacion === 'vertical' && !item.texto && !item.pie && item.duracion === undefined) {
          verticals.push(item);
          tokens.push({ kind: 'v', idx: verticals.length - 1 });
        } else {
          tokens.push({ kind: 'h', item });
        }
      }

      // Descomponer el total de verticales en grupos de 3 y 2 (ej. 5 -> [3, 2], 4 -> [2, 2], 6 -> [3, 3])
      const groupSizes = [];
      let rem = verticals.length;
      while (rem > 0) {
        if (rem === 4) { groupSizes.push(2, 2); rem = 0; }
        else if (rem === 2) { groupSizes.push(2); rem = 0; }
        else if (rem >= 3) { groupSizes.push(3); rem -= 3; }
        else { groupSizes.push(1); rem = 0; }
      }

      // Mapear cada grupo a la posición donde aparece su primera foto vertical
      const startIndexToGroup = new Map();
      let vCursor = 0;
      for (const size of groupSizes) {
        startIndexToGroup.set(vCursor, verticals.slice(vCursor, vCursor + size));
        vCursor += size;
      }

      for (const tok of tokens) {
        if (tok.kind === 'h') {
          const item = tok.item;
          scenes.push({
            type: 'photo-single',
            chapterId: cap.id,
            chapterTitle: displayTitle,
            theme,
            src: item.archivo,
            caption: item.texto || item.pie || '',
            effect: item.efecto || '',
            duration: item.duracion ?? tFoto,
            music: chapterMusic,
            showBadge: true,
            motionVariant: scenes.length % 4,
          });
        } else if (startIndexToGroup.has(tok.idx)) {
          const group = startIndexToGroup.get(tok.idx);
          if (group.length === 3) {
            scenes.push({
              type: 'photo-triptych',
              chapterId: cap.id,
              chapterTitle: displayTitle,
              theme,
              items: group,
              duration: tTriptico,
              music: chapterMusic,
              showBadge: true,
            });
          } else if (group.length === 2) {
            scenes.push({
              type: 'photo-diptych',
              chapterId: cap.id,
              chapterTitle: displayTitle,
              theme,
              items: group,
              duration: tDiptico,
              music: chapterMusic,
              showBadge: true,
            });
          } else {
            const item = group[0];
            scenes.push({
              type: 'photo-single',
              chapterId: cap.id,
              chapterTitle: displayTitle,
              theme,
              src: item.archivo,
              caption: '',
              duration: tFoto,
              music: chapterMusic,
              showBadge: true,
              motionVariant: scenes.length % 4,
            });
          }
        }
      }
    };

    let photoSegment = [];
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      const itemType = item.tipo || 'foto';

      if (itemType === 'frase') {
        emitSegment(photoSegment);
        photoSegment = [];
        scenes.push({
          type: 'quote-card',
          chapterId: cap.id,
          chapterTitle: displayTitle,
          theme,
          text: item.texto || '',
          author: item.autor || '',
          duration: item.duracion ?? tFrase,
          music: chapterMusic,
          showBadge: true,
        });
        continue;
      }

      if (itemType === 'video') {
        emitSegment(photoSegment);
        photoSegment = [];

        // Si el video tiene "encadenar": true y le siguen más videos, los unimos en una sola secuencia 0ms
        if (item.encadenar && items[i + 1] && items[i + 1].tipo === 'video') {
          const chained = [item];
          while (items[i + 1] && items[i + 1].tipo === 'video' && chained[chained.length - 1].encadenar) {
            i += 1;
            chained.push(items[i]);
          }
          const totalDur = chained.reduce((acc, v) => acc + (v.duracionEstimada ?? 12), 0);
          scenes.push({
            type: 'video-sequence',
            chapterId: cap.id,
            chapterTitle: displayTitle,
            theme,
            videos: chained.map((v) => v.archivo),
            audioMode: item.audio || 'original',
            duration: totalDur,
            music: chapterMusic,
            showBadge: true,
          });
          continue;
        }

        scenes.push({
          type: 'video-clip',
          chapterId: cap.id,
          chapterTitle: displayTitle,
          theme,
          src: item.archivo,
          caption: item.texto || item.pie || '',
          fit: item.ajuste || 'contain',
          audioMode: item.audio || 'original', // 'original' | 'mix' | 'silencio'
          duration: item.duracionEstimada ?? 12,
          music: chapterMusic,
          showBadge: true,
        });
        continue;
      }

      if (isBabies) {
        scenes.push({
          type: 'baby-portrait',
          chapterId: cap.id,
          chapterTitle: displayTitle,
          theme,
          src: item.archivo,
          name: item.nombre || '',
          note: item.nota || '',
          fit: item.ajuste || 'cover',
          duration: item.duracion ?? tGuaguita,
          music: chapterMusic,
          showBadge: true,
          tiltIndex: i,
        });
        continue;
      }

      photoSegment.push(item);
    }
    emitSegment(photoSegment);

    // Frase puente opcional al final del capítulo (ej. transición de guagüitas a la escuela)
    if (cap.puenteFinal && cap.puenteFinal.texto) {
      scenes.push({
        type: 'quote-card',
        chapterId: cap.id,
        chapterTitle: displayTitle,
        theme,
        text: cap.puenteFinal.texto,
        author: cap.puenteFinal.autor || '',
        duration: cap.puenteFinal.duracion ?? 5.2,
        music: chapterMusic,
        showBadge: false,
      });
    }
  }

  // 3. Cierre simbólico, créditos de los 20 estudiantes y placa final
  if (story.cierre) {
    const cierreMusic = story.cierre.musica !== undefined ? story.cierre.musica : lastMusic;
    pushChapterStart('cierre', story.cierre.titulo || 'Cierre y Generación', 'cierre');

    if (story.cierre.dedicatoria) {
      scenes.push({
        type: 'quote-card',
        chapterId: 'cierre',
        chapterTitle: story.cierre.titulo || 'Cierre',
        theme: 'cierre',
        text: story.cierre.dedicatoria,
        author: story.cierre.firma || '',
        duration: story.cierre.duracionDedicatoria ?? 7.0,
        music: cierreMusic,
        showBadge: false,
      });
    }

    const estudiantes = story.estudiantes || [];
    const retratos = Array.isArray(story.cierre.retratosEstudiantes) && story.cierre.retratosEstudiantes.length > 0
      ? story.cierre.retratosEstudiantes
      : estudiantes.map((nombre, idx) => ({ numero: idx + 1, nombre, fotoAntes: '', fotoAhora: '' }));

    if (retratos.length > 0) {
      // Portada del gran cierre de la Generación 2026
      scenes.push({
        type: 'chapter-title',
        chapterId: 'cierre',
        chapterTitle: 'Generación 2026',
        theme: 'cierre',
        kicker: story.escuela || 'Escuela Roberto Ojeda Torres',
        heading: story.cierre.tituloCreditos || 'Hasta siempre, querida Generación 2026',
        subtitle: story.cierre.subtituloCreditos || 'Ayer y hoy · El orgullo de verlos crecer',
        duration: story.cierre.duracionPortadaCreditos ?? 6.8,
        music: cierreMusic,
        showBadge: false,
      });

      // Un momento protagonista a pantalla completa para cada uno de los 20 estudiantes (guagua -> grande + nombre)
      const durPorEstudiante = story.cierre.duracionEstudianteFinal ?? 4.6;
      retratos.forEach((r, idx) => {
        scenes.push({
          type: 'student-spotlight',
          chapterId: 'cierre',
          chapterTitle: 'Generación 2026',
          theme: 'cierre',
          number: r.numero || idx + 1,
          total: retratos.length,
          name: r.nombre || '',
          beforeSrc: r.fotoAntes || '',
          afterSrc: r.fotoAhora || '',
          duration: durPorEstudiante,
          music: cierreMusic,
          showBadge: true,
        });
      });

      // Mensaje final emotivo antes del cierre épico
      if (story.cierre.mensajeFinal) {
        scenes.push({
          type: 'quote-card',
          chapterId: 'cierre',
          chapterTitle: 'Generación 2026',
          theme: 'cierre',
          text: story.cierre.mensajeFinal,
          author: story.escuela || 'Escuela Roberto Ojeda Torres',
          duration: 5.5,
          music: cierreMusic,
          showBadge: false,
        });
      }
    }

    // Secuencia épica final (2 videos encadenados con corte exacto 0ms sin negro entre palmas)
    const videosFinales = Array.isArray(story.cierre.videosFinales)
      ? story.cierre.videosFinales.filter((v) => v && v.archivo)
      : [];
    if (videosFinales.length > 0) {
      const totalSeqDur = videosFinales.reduce((acc, v) => acc + (v.duracionEstimada ?? 10), 0);
      scenes.push({
        type: 'video-sequence',
        chapterId: 'cierre',
        chapterTitle: 'Hasta Siempre',
        theme: 'cierre',
        videos: videosFinales.map((v) => v.archivo),
        audioMode: story.cierre.audioVideosFinales || 'silencio', // 'silencio' mantiene la música emotiva continua
        duration: totalSeqDur,
        music: cierreMusic,
        showBadge: false,
      });
    }

    scenes.push({
      type: 'closing-hold',
      chapterId: 'cierre',
      chapterTitle: 'Fin',
      theme: 'cierre',
      school: story.escuela || 'Escuela Roberto Ojeda Torres',
      heading: story.cierre.tituloFinal || '¡Felicidades, Licenciados!',
      subtitle: story.cierre.subtituloFinal || 'Generación 8° Básico',
      duration: 0, // 0 = permanece indefinidamente en pantalla para el aplauso
      music: cierreMusic,
      showBadge: false,
    });
  }

  // Asignar tiempos acumulados a cada escena
  let cursor = 0;
  for (const scene of scenes) {
    scene.startTime = cursor;
    cursor += scene.duration;
  }

  return {
    scenes,
    chapters,
    totalDuration: cursor,
  };
}

export class CinemaEngine {
  constructor({ stageA, stageB, chapterBadge, chapterBadgeLabel, audio, particles, onStateChange }) {
    this.stages = [stageA, stageB];
    this.activeStageIdx = 0;
    this.chapterBadge = chapterBadge;
    this.chapterBadgeLabel = chapterBadgeLabel;
    this.audio = audio;
    this.particles = particles;
    this.onStateChange = onStateChange || (() => {});

    this.timeline = { scenes: [], chapters: [], totalDuration: 0 };
    this.currentIndex = -1;
    this.isPlaying = false;
    this.isPaused = false;

    this._timerId = null;
    this._sceneStartedAt = 0;
    this._remainingMs = 0;
    this._activeVideo = null;
    this._imageCache = new Map(); // Mantiene referencias vivas de imágenes ya decodificadas en RAM
    this._videoPreloadCache = new Map(); // Pre-búfer de los próximos videos para arranque instantáneo
    this._transitionToken = 0;
    this._clockInterval = null;
  }

  loadStory(story) {
    this.timeline = buildTimeline(story);
    return this.timeline;
  }

  start(sceneIndex = 0) {
    if (!this.timeline.scenes.length) return;
    this.isPlaying = true;
    this.isPaused = false;
    document.body.classList.remove('is-paused');
    this._startClock();
    this.goToScene(sceneIndex);
  }

  stop() {
    this.isPlaying = false;
    this.isPaused = false;
    this.currentIndex = -1;
    this._clearTimers();
    this._stopActiveVideo(true);
    this.audio.stopAll();
    this.stages.forEach((st) => {
      st.classList.remove('is-active', 'is-leaving');
      st.innerHTML = '';
    });
    this.chapterBadge.classList.remove('is-visible');
    document.body.classList.remove('is-paused', 'is-playing-video');
    this._applyTheme('ceremony');
    this._emitState();
  }

  togglePause() {
    if (!this.isPlaying) return;
    if (this.isPaused) this.resume();
    else this.pause();
  }

  pause() {
    if (!this.isPlaying || this.isPaused) return;
    this.isPaused = true;
    document.body.classList.add('is-paused');

    if (this._timerId) {
      clearTimeout(this._timerId);
      this._timerId = null;
      const elapsed = performance.now() - this._sceneStartedAt;
      this._remainingMs = Math.max(250, this._remainingMs - elapsed);
    }

    if (this._activeVideo && !this._activeVideo.paused) {
      this._activeVideo.pause();
    }

    this.audio.pause();
    this._emitState();
  }

  resume() {
    if (!this.isPlaying || !this.isPaused) return;
    this.isPaused = false;
    document.body.classList.remove('is-paused');

    if (this._activeVideo) {
      this._activeVideo.play().catch(() => {});
    } else {
      const scene = this.timeline.scenes[this.currentIndex];
      if (scene && scene.duration > 0) {
        this._scheduleNext(this._remainingMs);
      }
    }

    this.audio.resume();
    this._emitState();
  }

  next() {
    if (!this.isPlaying) return;
    if (this.currentIndex < this.timeline.scenes.length - 1) {
      this.goToScene(this.currentIndex + 1);
    }
  }

  prev() {
    if (!this.isPlaying) return;
    if (this.currentIndex > 0) {
      this.goToScene(this.currentIndex - 1);
    }
  }

  goToChapter(chapterId) {
    const ch = this.timeline.chapters.find((c) => c.id === chapterId);
    if (!ch) return;
    if (!this.isPlaying) {
      this.start(ch.sceneIndex);
    } else {
      this.goToScene(ch.sceneIndex);
    }
  }

  seekToPercent(pct) {
    if (!this.timeline.totalDuration) return;
    const targetSec = Math.max(0, Math.min(1, pct)) * this.timeline.totalDuration;
    let idx = this.timeline.scenes.findIndex(
      (s) => targetSec >= s.startTime && targetSec < s.startTime + Math.max(s.duration, 0.1)
    );
    if (idx === -1) idx = this.timeline.scenes.length - 1;
    this.goToScene(idx);
  }

  getElapsedTime() {
    const scene = this.timeline.scenes[this.currentIndex];
    if (!scene) return 0;
    if (scene.duration === 0) return this.timeline.totalDuration;

    if (this._activeVideo) {
      const ratio = this._activeVideo.duration
        ? Math.min(1, this._activeVideo.currentTime / this._activeVideo.duration)
        : 0;
      return scene.startTime + ratio * scene.duration;
    }

    const totalMs = scene.duration * 1000;
    const elapsedInScene = this.isPaused
      ? (totalMs - this._remainingMs) / 1000
      : Math.min(scene.duration, (totalMs - this._remainingMs + (performance.now() - this._sceneStartedAt)) / 1000);
    return Math.min(this.timeline.totalDuration, scene.startTime + Math.max(0, elapsedInScene));
  }

  async goToScene(index) {
    const scene = this.timeline.scenes[index];
    if (!scene) return;

    const token = ++this._transitionToken;
    this._clearTimers();
    this._stopActiveVideo(false);
    this.currentIndex = index;

    // 1. Preparar escena fuera de pantalla y ESPERAR a que TODAS las imágenes estén decodificadas
    //    y que cualquier video tenga ya su primer cuadro listo (adiós pantallas negras de 5 segundos)
    const rendered = this._renderScene(scene);
    await Promise.all([
      this._waitForImagesDecoded(rendered.node, 4500),
      this._waitForFirstVideoReady(rendered, 4500),
    ]);

    // Si el usuario saltó a otra escena mientras se decodificaba esta, abortamos sin parpadeos
    if (token !== this._transitionToken || !this.isPlaying) return;

    // 2. Tema visual y partículas
    this._applyTheme(scene.theme);

    // 3. Distintivo sutil de capítulo
    if (scene.showBadge && scene.chapterTitle) {
      this.chapterBadgeLabel.textContent = scene.chapterTitle;
      this.chapterBadge.classList.add('is-visible');
    } else {
      this.chapterBadge.classList.remove('is-visible');
    }

    // 4. Música y audio ducking (curvas suaves cinematográficas)
    if (scene.type === 'intro-video') {
      document.body.classList.add('is-playing-video');
      this.audio.setDucking('mute', 400);
      this.audio.setTrack(null, 600);
    } else if (scene.type === 'video-clip' || scene.type === 'video-sequence') {
      document.body.classList.add('is-playing-video');
      if (scene.audioMode === 'original') this.audio.setDucking('mute', 1600);
      else if (scene.audioMode === 'mix') this.audio.setDucking('soft', 1600);
      else this.audio.setDucking('none', 1600);
      if (scene.music) this.audio.setTrack(scene.music, 2200);
    } else {
      document.body.classList.remove('is-playing-video');
      this.audio.setDucking('none', 1900);
      if (scene.music) this.audio.setTrack(scene.music, 2800);
    }

    // 5. Montar escena ya lista en el escenario inactivo y hacer crossfade limpio
    const prevStage = this.stages[this.activeStageIdx];
    const nextIdx = this.activeStageIdx === 0 ? 1 : 0;
    const nextStage = this.stages[nextIdx];
    this.activeStageIdx = nextIdx;

    nextStage.innerHTML = '';
    nextStage.classList.remove('is-active', 'is-leaving');
    nextStage.appendChild(rendered.node);

    // Forzar reflow para disparar transición suave
    void nextStage.offsetWidth;

    prevStage.classList.remove('is-active');
    prevStage.classList.add('is-leaving');
    nextStage.classList.add('is-active');
    nextStage.setAttribute('aria-hidden', 'false');
    prevStage.setAttribute('aria-hidden', 'true');

    // Limpiar escenario anterior tras concluir el fundido (y liberar memoria de videos salientes sin cortes bruscos)
    const stageToClean = prevStage;
    setTimeout(() => {
      if (!stageToClean.classList.contains('is-active')) {
        stageToClean.querySelectorAll('video').forEach((v) => {
          try {
            v.pause();
            v.removeAttribute('src');
            v.load();
          } catch {}
        });
        stageToClean.classList.remove('is-leaving');
        stageToClean.innerHTML = '';
      }
    }, 1550);

    // 6. Programar avance automático (empieza RECIÉN ahora que la foto ya está 100% pintada)
    if (rendered.videoSequence && rendered.videoSequence.length > 0) {
      const seqVideos = rendered.videoSequence;
      const seqWrap = rendered.node;
      let seqIdx = 0;

      // Pre-cargar en paralelo el segundo video desde el primer instante para corte 0ms exacto
      seqVideos.forEach((v, idx) => {
        v.muted = scene.audioMode === 'silencio';
        v.volume = Math.min(1, this.audio.masterVolume);
        if (idx > 0) {
          try { v.load(); } catch {}
        }
      });

      const playSeqAt = (k) => {
        if (this.currentIndex !== index || !this.isPlaying) return;
        const vid = seqVideos[k];
        if (!vid) {
          this.next();
          return;
        }

        const isLast = k === seqVideos.length - 1;
        this._activeVideo = vid;

        // Intercambio instantáneo (0ms) sin fundido negro intermedio entre Video 1 y Video 2
        seqVideos.forEach((el, idx) => {
          el.classList.toggle('is-current', idx === k);
        });

        const FADE_IN_SEC = k === 0 ? 0.85 : 0;
        const FADE_OUT_SEC = 1.3;
        let fadeStarted = false;
        if (FADE_IN_SEC > 0 && !vid.muted) {
          vid.volume = 0;
        }

        const onTimeUpdate = () => {
          if (!vid.duration || !Number.isFinite(vid.duration)) return;
          const maxVol = Math.min(1, this.audio.masterVolume);
          if (FADE_IN_SEC > 0 && !vid.muted && vid.currentTime < FADE_IN_SEC) {
            vid.volume = maxVol * Math.max(0, Math.min(1, vid.currentTime / FADE_IN_SEC));
          } else if (!fadeStarted && !vid.muted) {
            vid.volume = maxVol;
          }
          if (!isLast || vid.duration < 2.2) return;
          const remaining = vid.duration - vid.currentTime;
          if (remaining <= FADE_OUT_SEC) {
            if (!fadeStarted) {
              fadeStarted = true;
              seqWrap.classList.add('is-fading-out');
            }
            if (!vid.muted) {
              const ratio = Math.max(0, Math.min(1, remaining / FADE_OUT_SEC));
              vid.volume = maxVol * ratio;
            }
          }
        };

        const onEnded = () => {
          vid.removeEventListener('timeupdate', onTimeUpdate);
          if (this.currentIndex !== index || !this.isPlaying) return;
          if (!isLast) {
            seqIdx = k + 1;
            playSeqAt(seqIdx);
          } else {
            this.next();
          }
        };

        vid.addEventListener('timeupdate', onTimeUpdate);
        vid.addEventListener('ended', onEnded, { once: true });
        vid.addEventListener('error', onEnded, { once: true });

        if (!this.isPaused) {
          vid.play().catch(() => {
            vid.muted = true;
            vid.play().catch(() => onEnded());
          });
        }
      };

      playSeqAt(0);
    } else if (rendered.videoEl) {
      this._activeVideo = rendered.videoEl;
      const vid = rendered.videoEl;
      const videoWrap = rendered.node;
      const baseVol = Math.min(1, this.audio.masterVolume);
      vid.muted = scene.audioMode === 'silencio';
      vid.volume = baseVol;

      const FADE_IN_SEC = scene.type === 'video-clip' ? 0.85 : 0;
      const FADE_OUT_SEC = 1.2;
      let fadeStarted = false;
      if (FADE_IN_SEC > 0 && !vid.muted) {
        vid.volume = 0;
      }

      const onTimeUpdate = () => {
        if (!vid.duration || !Number.isFinite(vid.duration)) return;
        const maxVol = Math.min(1, this.audio.masterVolume);
        if (FADE_IN_SEC > 0 && !vid.muted && vid.currentTime < FADE_IN_SEC) {
          vid.volume = maxVol * Math.max(0, Math.min(1, vid.currentTime / FADE_IN_SEC));
        } else if (!fadeStarted && !vid.muted) {
          vid.volume = maxVol;
        }
        if (vid.duration < 2.2) return;
        const remaining = vid.duration - vid.currentTime;
        if (remaining <= FADE_OUT_SEC) {
          if (!fadeStarted) {
            fadeStarted = true;
            videoWrap.classList.add('is-fading-out');
          }
          if (!vid.muted) {
            const ratio = Math.max(0, Math.min(1, remaining / FADE_OUT_SEC));
            vid.volume = maxVol * ratio;
          }
        }
      };

      const finishVideo = () => {
        vid.removeEventListener('timeupdate', onTimeUpdate);
        if (this.currentIndex === index && this.isPlaying) {
          this.next();
        }
      };

      vid.addEventListener('timeupdate', onTimeUpdate);
      vid.addEventListener('ended', finishVideo, { once: true });
      vid.addEventListener('error', () => {
        vid.removeEventListener('timeupdate', onTimeUpdate);
        this._remainingMs = 4500;
        this._scheduleNext(this._remainingMs);
      }, { once: true });

      if (!this.isPaused) {
        vid.play().catch(() => {
          vid.muted = true;
          vid.play().catch(() => {
            this._remainingMs = 4000;
            this._scheduleNext(this._remainingMs);
          });
        });
      }
    } else if (scene.duration > 0) {
      this._remainingMs = scene.duration * 1000;
      if (!this.isPaused) {
        this._scheduleNext(this._remainingMs);
      }
    }

    // 7. Precargar y decodificar en RAM las siguientes 6 escenas
    this._preloadAhead(index + 1, 6);
    this._emitState();
  }

  _waitForImagesDecoded(rootNode, timeoutMs = 4500) {
    const imgs = [...rootNode.querySelectorAll('img')];
    if (imgs.length === 0) return Promise.resolve();

    const perImg = imgs.map((img) => {
      const waitLoadAndDecode = async () => {
        if (!img.complete) {
          await new Promise((resolve) => {
            img.addEventListener('load', resolve, { once: true });
            img.addEventListener('error', resolve, { once: true });
          });
        }
        if (img.naturalWidth > 0 && typeof img.decode === 'function') {
          try {
            await img.decode();
          } catch {}
        }
      };
      return waitLoadAndDecode();
    });

    const allDone = Promise.all(perImg);
    const safetyTimeout = new Promise((resolve) => setTimeout(resolve, timeoutMs));
    return Promise.race([allDone, safetyTimeout]);
  }

  _waitForFirstVideoReady(rendered, timeoutMs = 4500) {
    const firstVid = rendered.videoEl || (rendered.videoSequence && rendered.videoSequence[0]) || null;
    if (!firstVid) return Promise.resolve();
    if (firstVid.readyState >= 3) return Promise.resolve(); // HAVE_FUTURE_DATA ya listo

    const readyPromise = new Promise((resolve) => {
      const done = () => {
        firstVid.removeEventListener('canplay', done);
        firstVid.removeEventListener('loadeddata', done);
        firstVid.removeEventListener('error', done);
        resolve();
      };
      firstVid.addEventListener('canplay', done, { once: true });
      firstVid.addEventListener('loadeddata', done, { once: true });
      firstVid.addEventListener('error', done, { once: true });
    });

    const safetyTimeout = new Promise((resolve) => setTimeout(resolve, timeoutMs));
    return Promise.race([readyPromise, safetyTimeout]);
  }

  _scheduleNext(ms) {
    if (this._timerId) clearTimeout(this._timerId);
    this._sceneStartedAt = performance.now();
    this._remainingMs = ms;
    this._timerId = setTimeout(() => {
      this._timerId = null;
      if (this.isPlaying && !this.isPaused) {
        this.next();
      }
    }, ms);
  }

  _clearTimers() {
    if (this._timerId) {
      clearTimeout(this._timerId);
      this._timerId = null;
    }
  }

  _stopActiveVideo(immediateRelease = false) {
    if (this._activeVideo) {
      try {
        this._activeVideo.pause();
        if (immediateRelease) {
          this._activeVideo.removeAttribute('src');
          this._activeVideo.load();
        }
      } catch {}
      this._activeVideo = null;
    }
  }

  _startClock() {
    if (this._clockInterval) clearInterval(this._clockInterval);
    this._clockInterval = setInterval(() => {
      if (this.isPlaying) this._emitState();
    }, 350);
  }

  _applyTheme(theme) {
    const classes = [...document.body.classList].filter((c) => c.startsWith('theme-'));
    classes.forEach((c) => document.body.classList.remove(c));
    document.body.classList.add(`theme-${theme || 'ceremony'}`);
    if (this.particles) this.particles.setTheme(theme || 'ceremony');
  }

  _preloadAhead(startIdx, count) {
    const collectSceneImageUrls = (sc) => {
      const list = [];
      if (sc.src && sc.type !== 'intro-video' && sc.type !== 'video-clip') list.push(sc.src);
      if (sc.beforeSrc) list.push(sc.beforeSrc);
      if (sc.afterSrc) list.push(sc.afterSrc);
      if (sc.items) sc.items.forEach((it) => it.archivo && list.push(it.archivo));
      if (sc.studentCards) {
        sc.studentCards.forEach((c) => {
          if (c.fotoAntes) list.push(c.fotoAntes);
          if (c.fotoAhora) list.push(c.fotoAhora);
        });
      }
      return list;
    };

    const keepUrls = new Set();
    for (let i = Math.max(0, startIdx - 2); i < Math.min(this.timeline.scenes.length, startIdx + count); i += 1) {
      collectSceneImageUrls(this.timeline.scenes[i]).forEach((u) => keepUrls.add(mediaUrl(u)));
    }

    // Liberar de RAM imágenes muy antiguas (permitiendo suficiente margen para créditos con 40 retratos)
    if (this._imageCache.size > 48) {
      for (const cachedUrl of this._imageCache.keys()) {
        if (!keepUrls.has(cachedUrl)) {
          this._imageCache.delete(cachedUrl);
          if (this._imageCache.size <= 36) break;
        }
      }
    }

    for (let i = startIdx; i < Math.min(this.timeline.scenes.length, startIdx + count); i += 1) {
      const urls = collectSceneImageUrls(this.timeline.scenes[i]);
      for (const url of urls) {
        const resolved = mediaUrl(url);
        if (this._imageCache.has(resolved)) continue;
        const img = new Image();
        img.decoding = 'async';
        img.src = resolved;
        this._imageCache.set(resolved, img);
        if (typeof img.decode === 'function') {
          img.decode().catch(() => {});
        }
      }
    }

    // Pre-cargar los próximos videos (hasta 3 escenas por delante) para evitar pantallas negras online
    const upcomingVideoUrls = new Set();
    for (let i = startIdx; i < Math.min(this.timeline.scenes.length, startIdx + 3); i += 1) {
      const sc = this.timeline.scenes[i];
      if ((sc.type === 'intro-video' || sc.type === 'video-clip') && sc.src) {
        upcomingVideoUrls.add(sc.src);
      } else if (sc.type === 'video-sequence' && Array.isArray(sc.videos)) {
        sc.videos.forEach((v) => v && upcomingVideoUrls.add(v));
      }
    }

    // Liberar videos pre-cargados que ya quedaron atrás
    for (const [vUrl, vEl] of this._videoPreloadCache.entries()) {
      if (!upcomingVideoUrls.has(vUrl)) {
        try {
          vEl.pause();
          vEl.removeAttribute('src');
          vEl.load();
        } catch {}
        this._videoPreloadCache.delete(vUrl);
      }
    }

    for (const vUrl of upcomingVideoUrls) {
      if (this._videoPreloadCache.has(vUrl)) continue;
      const v = document.createElement('video');
      v.preload = 'auto';
      v.muted = true;
      v.playsInline = true;
      v.src = vUrl;
      try { v.load(); } catch {}
      this._videoPreloadCache.set(vUrl, v);
    }
  }

  _renderScene(scene) {
    if (scene.type === 'video-sequence') {
      const wrap = document.createElement('div');
      wrap.className = 'scene-video-sequence';
      const videoEls = (scene.videos || []).map((src, idx) => {
        const preloaded = this._videoPreloadCache.get(src);
        let video;
        if (preloaded) {
          video = preloaded;
          this._videoPreloadCache.delete(src);
        } else {
          video = document.createElement('video');
          video.src = src;
          video.playsInline = true;
          video.preload = 'auto';
          video.controls = false;
        }
        video.currentTime = 0;
        if (idx === 0) video.classList.add('is-current');
        wrap.appendChild(video);
        return video;
      });
      return { node: wrap, videoEl: null, videoSequence: videoEls };
    }

    if (scene.type === 'intro-video' || scene.type === 'video-clip') {
      const wrap = document.createElement('div');
      wrap.className = `scene-video ${scene.fit === 'cover' ? 'is-cover' : ''}`;

      if (!scene.src) {
        wrap.innerHTML = `
          <div class="video-placeholder">
            <p class="chapter-kicker">ESPACIO RESERVADO PARA TU VIDEO</p>
            <h2>Video de Introducción</h2>
            <p>Cuando tengas listo tu video, guárdalo en <code>contenido/00-intro/</code> (por ejemplo <code>intro.mp4</code>) y haz doble clic en <code>actualizar-pelicula.bat</code>.</p>
            <p style="font-size:0.84rem; opacity:0.7;">Continuando automáticamente hacia el prólogo de guagüitas...</p>
          </div>
        `;
        return { node: wrap, videoEl: null };
      }

      const preloaded = this._videoPreloadCache.get(scene.src);
      let video;
      if (preloaded) {
        video = preloaded;
        this._videoPreloadCache.delete(scene.src);
        try { video.currentTime = 0; } catch {}
      } else {
        video = document.createElement('video');
        video.src = scene.src;
        video.playsInline = true;
        video.preload = 'auto';
        video.controls = false;
      }
      wrap.appendChild(video);

      if (scene.caption) {
        const cap = document.createElement('div');
        cap.className = 'photo-caption-bar';
        cap.textContent = scene.caption;
        wrap.appendChild(cap);
      }

      return { node: wrap, videoEl: video };
    }

    if (scene.type === 'chapter-title') {
      const wrap = document.createElement('div');
      wrap.className = 'scene-chapter-card';
      wrap.innerHTML = `
        <div class="chapter-card-inner">
          ${scene.kicker ? `<p class="chapter-kicker">${escapeHtml(scene.kicker)}</p>` : ''}
          ${scene.year ? `<p class="chapter-year">${escapeHtml(scene.year)}</p>` : ''}
          <div class="chapter-line"></div>
          <h2 class="chapter-heading">${escapeHtml(scene.heading)}</h2>
          ${scene.subtitle ? `<p class="chapter-subtitle">${escapeHtml(scene.subtitle)}</p>` : ''}
        </div>
      `;
      return { node: wrap, videoEl: null };
    }

    if (scene.type === 'baby-portrait') {
      const wrap = document.createElement('div');
      wrap.className = 'scene-baby';
      const tilts = [
        ['-1.2deg', '-0.5deg', '0.2deg'],
        ['1.1deg', '0.4deg', '-0.2deg'],
        ['-0.8deg', '-0.2deg', '0.4deg'],
        ['0.9deg', '0.2deg', '-0.4deg'],
      ];
      const [t0, t1, t2] = tilts[(scene.tiltIndex || 0) % tilts.length];

      const imgSrc = mediaUrl(scene.src);
      wrap.innerHTML = `
        <figure class="baby-polaroid" style="--tilt-start:${t0}; --tilt-mid:${t1}; --tilt-end:${t2};">
          <div class="baby-photo-frame ${scene.fit === 'contain' ? 'is-contain' : ''}">
            <img src="${escapeAttr(imgSrc)}" alt="${escapeAttr(scene.name || 'Fotografía de infancia')}" />
          </div>
          <figcaption class="baby-caption-area">
            <div class="baby-name">${escapeHtml(scene.name || '')}</div>
            ${scene.note ? `<div class="baby-note">${escapeHtml(scene.note)}</div>` : ''}
          </figcaption>
        </figure>
      `;
      return { node: wrap, videoEl: null };
    }

    if (scene.type === 'photo-single') {
      const wrap = document.createElement('div');
      const isHeroZoom = scene.effect === 'zoom-epico';
      wrap.className = `scene-photo-single${isHeroZoom ? ' is-hero-zoom' : ''}`;
      const motions = [
        ['0%', '0%', '-1%', '-0.8%'],
        ['0%', '0%', '1%', '-0.6%'],
        ['-0.8%', '0%', '0.6%', '-0.6%'],
        ['0.8%', '-0.4%', '-0.6%', '0.4%'],
      ];
      const [sx, sy, ex, ey] = motions[scene.motionVariant || 0];

      const imgSrc = mediaUrl(scene.src);
      wrap.innerHTML = `
        <div class="photo-cinema-frame" style="--kb-start-x:${sx}; --kb-start-y:${sy}; --kb-end-x:${ex}; --kb-end-y:${ey}; --hero-duration:${scene.duration}s;">
          <img src="${escapeAttr(imgSrc)}" alt="${escapeAttr(scene.caption || scene.chapterTitle)}" />
        </div>
        ${scene.caption ? `<div class="photo-caption-bar">${escapeHtml(scene.caption)}</div>` : ''}
      `;
      return { node: wrap, videoEl: null };
    }

    if (scene.type === 'photo-diptych') {
      const wrap = document.createElement('div');
      wrap.className = 'scene-diptych';
      const [first, second] = scene.items;
      const firstSrc = mediaUrl(first.archivo);
      const secondSrc = mediaUrl(second.archivo);
      wrap.innerHTML = `
        <div class="diptych-grid">
          <div class="diptych-card">
            <img src="${escapeAttr(firstSrc)}" alt="${escapeAttr(scene.chapterTitle)}" style="--kb-x:-1%; --kb-y:-0.8%;" />
          </div>
          <div class="diptych-card">
            <img src="${escapeAttr(secondSrc)}" alt="${escapeAttr(scene.chapterTitle)}" style="--kb-x:1%; --kb-y:-0.8%;" />
          </div>
        </div>
      `;
      return { node: wrap, videoEl: null };
    }

    if (scene.type === 'photo-triptych') {
      const wrap = document.createElement('div');
      wrap.className = 'scene-triptych';
      const [first, second, third] = scene.items;
      const s1 = mediaUrl(first.archivo);
      const s2 = mediaUrl(second.archivo);
      const s3 = mediaUrl(third.archivo);
      wrap.innerHTML = `
        <div class="triptych-grid">
          <div class="diptych-card">
            <img src="${escapeAttr(s1)}" alt="${escapeAttr(scene.chapterTitle)}" style="--kb-x:-0.8%; --kb-y:-0.6%;" />
          </div>
          <div class="diptych-card">
            <img src="${escapeAttr(s2)}" alt="${escapeAttr(scene.chapterTitle)}" style="--kb-x:0%; --kb-y:-0.8%;" />
          </div>
          <div class="diptych-card">
            <img src="${escapeAttr(s3)}" alt="${escapeAttr(scene.chapterTitle)}" style="--kb-x:0.8%; --kb-y:-0.6%;" />
          </div>
        </div>
      `;
      return { node: wrap, videoEl: null };
    }

    if (scene.type === 'quote-card') {
      const wrap = document.createElement('div');
      wrap.className = 'scene-quote';
      wrap.innerHTML = `
        <div class="quote-box">
          <div class="quote-mark">“</div>
          <p class="quote-text">${escapeHtml(scene.text)}</p>
          ${scene.author ? `<p class="quote-author">${escapeHtml(scene.author)}</p>` : ''}
        </div>
      `;
      return { node: wrap, videoEl: null };
    }

    if (scene.type === 'student-spotlight') {
      const wrap = document.createElement('div');
      wrap.className = 'scene-student-spotlight';
      const beforeSrc = scene.beforeSrc ? mediaUrl(scene.beforeSrc) : '';
      const afterSrc = scene.afterSrc ? mediaUrl(scene.afterSrc) : '';
      const numLabel = `${String(scene.number).padStart(2, '0')} / ${String(scene.total).padStart(2, '0')}`;

      let photosHtml = '';
      if (beforeSrc && afterSrc) {
        photosHtml = `
          <div class="spotlight-pair">
            <figure class="spotlight-frame is-before">
              <img src="${escapeAttr(beforeSrc)}" alt="${escapeAttr(scene.name)} · Ayer" />
              <figcaption class="spotlight-tag">Ayer</figcaption>
            </figure>
            <div class="spotlight-connector" aria-hidden="true">
              <span class="spotlight-line"></span>
              <span class="spotlight-spark">✦</span>
              <span class="spotlight-line"></span>
            </div>
            <figure class="spotlight-frame is-after">
              <img src="${escapeAttr(afterSrc)}" alt="${escapeAttr(scene.name)} · 2026" />
              <figcaption class="spotlight-tag is-gold">2026</figcaption>
            </figure>
          </div>
        `;
      } else if (afterSrc || beforeSrc) {
        const singleSrc = afterSrc || beforeSrc;
        const singleTag = afterSrc ? '2026' : 'Ayer';
        photosHtml = `
          <div class="spotlight-pair is-single">
            <figure class="spotlight-frame ${afterSrc ? 'is-after is-immediate' : 'is-before'}">
              <img src="${escapeAttr(singleSrc)}" alt="${escapeAttr(scene.name)}" />
              <figcaption class="spotlight-tag ${afterSrc ? 'is-gold' : ''}">${singleTag}</figcaption>
            </figure>
          </div>
        `;
      }

      wrap.innerHTML = `
        <div class="spotlight-inner">
          <p class="spotlight-counter">GENERACIÓN 2026 · ${numLabel}</p>
          ${photosHtml}
          <h2 class="spotlight-name">${escapeHtml(scene.name)}</h2>
        </div>
      `;
      return { node: wrap, videoEl: null };
    }

    if (scene.type === 'credits') {
      const wrap = document.createElement('div');
      wrap.className = 'scene-credits';
      const cards = scene.studentCards || [];
      const studentLis = cards
        .map((c) => {
          const beforeSrc = c.fotoAntes ? mediaUrl(c.fotoAntes) : '';
          const afterSrc = c.fotoAhora ? mediaUrl(c.fotoAhora) : '';
          let photosHtml = '';

          if (beforeSrc && afterSrc) {
            photosHtml = `
              <div class="credit-portraits-pair">
                <div class="credit-portrait is-before">
                  <img src="${escapeAttr(beforeSrc)}" alt="${escapeAttr(c.nombre)} · Ayer" />
                  <span class="credit-portrait-tag">Ayer</span>
                </div>
                <span class="credit-spark" aria-hidden="true">✦</span>
                <div class="credit-portrait is-after">
                  <img src="${escapeAttr(afterSrc)}" alt="${escapeAttr(c.nombre)} · 2026" />
                  <span class="credit-portrait-tag">2026</span>
                </div>
              </div>
            `;
          } else if (afterSrc || beforeSrc) {
            const singleSrc = afterSrc || beforeSrc;
            const singleTag = afterSrc ? '2026' : 'Ayer';
            photosHtml = `
              <div class="credit-portraits-pair">
                <div class="credit-portrait ${afterSrc ? 'is-after' : 'is-before'}">
                  <img src="${escapeAttr(singleSrc)}" alt="${escapeAttr(c.nombre)}" />
                  <span class="credit-portrait-tag">${singleTag}</span>
                </div>
              </div>
            `;
          }

          return `
            <li class="credit-student-card">
              ${photosHtml}
              <div class="credit-student-name">${escapeHtml(c.nombre)}</div>
            </li>
          `;
        })
        .join('');

      wrap.innerHTML = `
        <div class="credits-roll" style="--credits-duration:${scene.duration}s;">
          <p class="credits-kicker">${escapeHtml(scene.school)}</p>
          <div class="chapter-line"></div>
          <h2 class="credits-heading">${escapeHtml(scene.heading)}</h2>
          <ul class="credits-students">${studentLis}</ul>
          <div class="chapter-line"></div>
          <p class="credits-closing-note">${escapeHtml(scene.closingNote)}</p>
        </div>
      `;
      return { node: wrap, videoEl: null };
    }

    // closing-hold
    const wrap = document.createElement('div');
    wrap.className = 'scene-closing-hold';
    wrap.innerHTML = `
      <div class="closing-card">
        <p class="chapter-kicker">${escapeHtml(scene.school)}</p>
        <div class="chapter-line"></div>
        <h2 class="chapter-heading">${escapeHtml(scene.heading)}</h2>
        <p class="chapter-subtitle">${escapeHtml(scene.subtitle)}</p>
        <div class="closing-actions">
          <button class="btn-cinema-primary btn-compact" data-action="replay" type="button">Volver a ver la historia</button>
          <button class="dir-action-btn" data-action="standby" type="button">Volver a portada</button>
        </div>
      </div>
    `;
    return { node: wrap, videoEl: null };
  }

  _emitState() {
    const scene = this.timeline.scenes[this.currentIndex] || null;
    this.onStateChange({
      isPlaying: this.isPlaying,
      isPaused: this.isPaused,
      currentIndex: this.currentIndex,
      totalScenes: this.timeline.scenes.length,
      scene,
      elapsed: this.getElapsedTime(),
      totalDuration: this.timeline.totalDuration,
    });
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(str) {
  return escapeHtml(str);
}
