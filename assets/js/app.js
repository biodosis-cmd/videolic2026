import { AudioEngine } from './audio.js?v=19';
import { CinemaEngine, ParticleAtmosphere, formatTime } from './engine.js?v=19';
import { OfflineManager } from './offline.js';

const $ = (id) => document.getElementById(id);

const els = {
  standbySchool: $('standby-school'),
  standbyTitle: $('standby-title'),
  standbySubtitle: $('standby-subtitle'),
  standbyMeta: $('standby-meta'),
  schoolCrest: $('school-crest'),
  defaultEmblem: $('default-emblem'),
  btnStart: $('btn-start'),
  btnStartLabel: $('btn-start-label'),
  btnModeCeremony: $('btn-mode-ceremony'),
  btnModeFamily: $('btn-mode-family'),
  btnOfflineOpen: $('btn-offline-open'),
  offlineDot: $('offline-dot'),
  offlinePillText: $('offline-pill-text'),

  stageA: $('stage-a'),
  stageB: $('stage-b'),
  chapterBadge: $('chapter-badge'),
  chapterBadgeLabel: $('chapter-badge-label'),
  particlesCanvas: $('particles-canvas'),

  hudProgressWrap: $('hud-progress-wrap'),
  hudProgressFill: $('hud-progress-fill'),
  hudChapterTicks: $('hud-chapter-ticks'),
  hudPrev: $('hud-prev'),
  hudPlay: $('hud-play'),
  hudNext: $('hud-next'),
  iconPause: $('icon-pause'),
  iconPlay: $('icon-play'),
  hudCurrentChapter: $('hud-current-chapter'),
  hudClock: $('hud-clock'),
  hudChapters: $('hud-chapters'),
  hudMute: $('hud-mute'),
  iconVolOn: $('icon-vol-on'),
  iconVolOff: $('icon-vol-off'),
  hudFullscreen: $('hud-fullscreen'),

  directorCornerTrigger: $('director-corner-trigger'),
  directorDrawer: $('director-drawer'),
  drawerBackdrop: $('drawer-backdrop'),
  drawerClose: $('drawer-close'),
  statDuration: $('stat-duration'),
  statScene: $('stat-scene'),
  statMode: $('stat-mode'),
  chapterList: $('chapter-list'),
  dirTogglePlay: $('dir-toggle-play'),
  dirToggleMute: $('dir-toggle-mute'),
  dirFullscreen: $('dir-fullscreen'),
  dirRestart: $('dir-restart'),
  dirVolume: $('dir-volume'),
  dirVolumeVal: $('dir-volume-val'),

  offlineModal: $('offline-modal'),
  offlineModalBackdrop: $('offline-modal-backdrop'),
  offlineModalClose: $('offline-modal-close'),
  offlineStatusLabel: $('offline-status-label'),
  offlineStatusCount: $('offline-status-count'),
  offlineBarFill: $('offline-bar-fill'),
  offlineDetail: $('offline-detail'),
  btnOfflineSync: $('btn-offline-sync'),
  btnOfflineClear: $('btn-offline-clear'),

  toast: $('director-toast'),
};

const audio = new AudioEngine();
const particles = new ParticleAtmosphere(els.particlesCanvas);
const offline = new OfflineManager();

let appMode = detectDefaultMode();
let hudHideTimeout = null;
let cursorHideTimeout = null;
let toastTimeout = null;
let wakeLockSentinel = null;
let currentStory = null;

const engine = new CinemaEngine({
  stageA: els.stageA,
  stageB: els.stageB,
  chapterBadge: els.chapterBadge,
  chapterBadgeLabel: els.chapterBadgeLabel,
  audio,
  particles,
  onStateChange: handleEngineState,
});

function detectDefaultMode() {
  const params = new URLSearchParams(window.location.search);
  const forced = (params.get('modo') || '').toLowerCase();
  if (forced === 'familia') return 'family';
  if (forced === 'ceremonia' || forced === 'gimnasio') return 'ceremony';

  const isTouchOrSmall =
    window.innerWidth <= 900 ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  return isTouchOrSmall ? 'family' : 'ceremony';
}

function setMode(mode) {
  appMode = mode === 'family' ? 'family' : 'ceremony';
  document.body.classList.toggle('mode-ceremony', appMode === 'ceremony');
  document.body.classList.toggle('mode-family', appMode === 'family');
  els.btnModeCeremony.classList.toggle('is-active', appMode === 'ceremony');
  els.btnModeFamily.classList.toggle('is-active', appMode === 'family');
  els.btnStartLabel.textContent =
    appMode === 'ceremony' ? 'Comenzar Ceremonia' : 'Ver Nuestra Historia';
  els.statMode.textContent = appMode === 'ceremony' ? 'Gimnasio' : 'Familia';

  if (appMode === 'family') {
    document.body.classList.remove('cursor-hidden');
    showFamilyHudTemporarily();
  }
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('is-visible');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    els.toast.classList.remove('is-visible');
  }, 1900);
}

async function requestWakeLock() {
  if ('wakeLock' in navigator && !wakeLockSentinel) {
    try {
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      wakeLockSentinel.addEventListener('release', () => {
        wakeLockSentinel = null;
      });
    } catch {}
  }
}

async function releaseWakeLock() {
  if (wakeLockSentinel) {
    try {
      await wakeLockSentinel.release();
    } catch {}
    wakeLockSentinel = null;
  }
}

async function toggleFullscreen(forceEnter = false) {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    } else if (!forceEnter) {
      await document.exitFullscreen();
    }
  } catch {}
}

function startExperience(startSceneIndex = 0) {
  audio.unlock();
  document.body.classList.remove('is-standby');
  requestWakeLock();

  if (appMode === 'ceremony') {
    toggleFullscreen(true);
    scheduleCursorHide();
  } else {
    showFamilyHudTemporarily();
  }

  engine.start(startSceneIndex);
}

function returnToStandby() {
  closeDirectorDrawer();
  engine.stop();
  releaseWakeLock();
  document.body.classList.add('is-standby');
  document.body.classList.remove('cursor-hidden', 'hud-visible');
}

function handleEngineState(state) {
  // Actualizar botón pausa/reproducir
  els.iconPause.classList.toggle('hidden', state.isPaused);
  els.iconPlay.classList.toggle('hidden', !state.isPaused);
  els.dirTogglePlay.textContent = state.isPaused ? 'Reanudar película' : 'Pausar película';

  // Reloj y barra de progreso
  const pct = state.totalDuration > 0 ? Math.min(100, (state.elapsed / state.totalDuration) * 100) : 0;
  els.hudProgressFill.style.width = `${pct.toFixed(2)}%`;
  els.hudProgressWrap.setAttribute('aria-valuenow', String(Math.round(pct)));
  els.hudClock.textContent = `${formatTime(state.elapsed)} / ${formatTime(state.totalDuration)}`;
  els.hudCurrentChapter.textContent = state.scene ? state.scene.chapterTitle : 'Inicio';

  // Estadísticas del Panel del Director
  els.statDuration.textContent = formatTime(state.totalDuration);
  els.statScene.textContent = `${Math.max(0, state.currentIndex + 1)} / ${state.totalScenes}`;

  // Resaltar capítulo activo en el panel
  const activeChapterId = state.scene ? state.scene.chapterId : null;
  els.chapterList.querySelectorAll('.chapter-item-btn').forEach((btn) => {
    btn.classList.toggle('is-current', btn.dataset.chapterId === activeChapterId);
  });
}

function renderChapterControls(timeline) {
  // Marcas en la barra de progreso
  els.hudChapterTicks.innerHTML = '';
  if (timeline.totalDuration > 0) {
    timeline.chapters.forEach((ch, idx) => {
      if (idx === 0) return;
      const tick = document.createElement('div');
      tick.className = 'hud-tick';
      tick.style.left = `${(ch.startTime / timeline.totalDuration) * 100}%`;
      tick.title = ch.title;
      els.hudChapterTicks.appendChild(tick);
    });
  }

  // Lista de capítulos en el Panel del Director
  els.chapterList.innerHTML = '';
  timeline.chapters.forEach((ch) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chapter-item-btn';
    btn.dataset.chapterId = ch.id;
    btn.innerHTML = `
      <span class="chapter-item-title">${ch.title}</span>
      <span class="chapter-item-meta">${formatTime(ch.startTime)}</span>
    `;
    btn.addEventListener('click', () => {
      closeDirectorDrawer();
      if (document.body.classList.contains('is-standby')) {
        startExperience(ch.sceneIndex);
      } else {
        engine.goToChapter(ch.id);
      }
      showToast(`Capítulo: ${ch.title}`);
    });
    els.chapterList.appendChild(btn);
  });
}

function openDirectorDrawer() {
  els.directorDrawer.classList.remove('hidden');
  document.body.classList.remove('cursor-hidden');
  clearTimeout(cursorHideTimeout);
}

function closeDirectorDrawer() {
  els.directorDrawer.classList.add('hidden');
  if (appMode === 'ceremony' && !document.body.classList.contains('is-standby')) {
    scheduleCursorHide();
  }
}

function toggleDirectorDrawer() {
  if (els.directorDrawer.classList.contains('hidden')) openDirectorDrawer();
  else closeDirectorDrawer();
}

function showFamilyHudTemporarily() {
  if (appMode !== 'family') return;
  document.body.classList.add('hud-visible');
  clearTimeout(hudHideTimeout);
  hudHideTimeout = setTimeout(() => {
    if (!engine.isPaused && els.directorDrawer.classList.contains('hidden')) {
      document.body.classList.remove('hud-visible');
    }
  }, 3600);
}

function scheduleCursorHide() {
  if (appMode !== 'ceremony') return;
  document.body.classList.remove('cursor-hidden');
  clearTimeout(cursorHideTimeout);
  cursorHideTimeout = setTimeout(() => {
    if (
      appMode === 'ceremony' &&
      !document.body.classList.contains('is-standby') &&
      els.directorDrawer.classList.contains('hidden') &&
      els.offlineModal.classList.contains('hidden')
    ) {
      document.body.classList.add('cursor-hidden');
    }
  }, 2200);
}

function updateMuteUi() {
  els.iconVolOn.classList.toggle('hidden', audio.isMuted);
  els.iconVolOff.classList.toggle('hidden', !audio.isMuted);
  els.dirToggleMute.textContent = audio.isMuted ? 'Activar música' : 'Silenciar música';
}

function toggleMute() {
  audio.setMuted(!audio.isMuted);
  updateMuteUi();
  showToast(audio.isMuted ? 'Música silenciada' : 'Música activada');
}

function updateOfflineUi(status) {
  if (!status.supported) {
    els.offlinePillText.textContent = 'Sin caché en este navegador';
    els.offlineStatusLabel.textContent = 'Caché offline no disponible en este contexto.';
    els.offlineStatusCount.textContent = '—';
    return;
  }

  const pct = status.total > 0 ? Math.round((status.cached / status.total) * 100) : 0;
  els.offlineStatusCount.textContent = `${status.cached} / ${status.total}`;
  els.offlineBarFill.style.width = `${pct}%`;

  if (status.ready) {
    els.offlineDot.classList.add('is-ready');
    els.offlinePillText.textContent = `Listo sin internet (${status.total})`;
    els.offlineStatusLabel.textContent = 'Estado: Verificado al 100% para proyectar sin internet';
    els.offlineDetail.textContent =
      'Todos los archivos están guardados en este navegador. Puedes cerrar y reabrir este enlace en el gimnasio sin Wi-Fi.';
  } else {
    els.offlineDot.classList.remove('is-ready');
    els.offlinePillText.textContent =
      status.cached > 0
        ? `Caché parcial (${status.cached}/${status.total})`
        : 'Preparar sin internet';
    els.offlineStatusLabel.textContent =
      status.cached > 0
        ? 'Estado: Faltan archivos por descargar'
        : 'Estado: Pendiente de descarga offline';
    els.offlineDetail.textContent =
      'Presiona "Descargar y verificar todo" mientras tengas internet antes de ir a la ceremonia.';
  }
}

async function initApp() {
  particles.start();
  setMode(appMode);

  try {
    const res = await fetch('./historia.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    currentStory = await res.json();

    els.standbySchool.textContent = (currentStory.escuela || 'Escuela Roberto Ojeda Torres').toUpperCase();
    els.standbyTitle.textContent = currentStory.titulo || 'Nuestra Historia';
    els.standbySubtitle.textContent = currentStory.subtitulo || 'Licenciatura 8° Básico';
    document.title = `${currentStory.titulo || 'Licenciatura 8° Básico'} · ${currentStory.escuela || ''}`;

    // Cargar escudo personalizado si existe
    if (currentStory.escudo) {
      const testImg = new Image();
      testImg.onload = () => {
        els.schoolCrest.src = currentStory.escudo;
        els.schoolCrest.classList.remove('hidden');
        els.defaultEmblem.classList.add('hidden');
      };
      testImg.src = currentStory.escudo;
    }

    const timeline = engine.loadStory(currentStory);
    renderChapterControls(timeline);
    // Pre-decodificar las primeras escenas ya desde la portada de espera
    engine._preloadAhead(0, 8);

    const studentsCount = (currentStory.estudiantes || []).length;
    els.standbyMeta.textContent =
      `${studentsCount} estudiantes · ${timeline.chapters.length} actos · Duración estimada ${formatTime(timeline.totalDuration)}`;
    els.statDuration.textContent = formatTime(timeline.totalDuration);
  } catch (err) {
    els.standbyMeta.textContent = `Error al cargar historia.json (${err.message})`;
  }

  // Iniciar Service Worker y revisar estado de caché offline
  const status = await offline.init();
  updateOfflineUi(status);
}

/* ==========================================================================
   EVENTOS DE INTERFAZ Y ATAJOS DE DIRECTOR
   ========================================================================== */

els.btnStart.addEventListener('click', () => startExperience(0));
els.btnModeCeremony.addEventListener('click', () => setMode('ceremony'));
els.btnModeFamily.addEventListener('click', () => setMode('family'));

// Botones del HUD Familia
els.hudPlay.addEventListener('click', () => engine.togglePause());
els.hudPrev.addEventListener('click', () => engine.prev());
els.hudNext.addEventListener('click', () => engine.next());
els.hudChapters.addEventListener('click', () => toggleDirectorDrawer());
els.hudMute.addEventListener('click', () => toggleMute());
els.hudFullscreen.addEventListener('click', () => toggleFullscreen());

els.hudProgressWrap.addEventListener('click', (e) => {
  const rect = els.hudProgressWrap.getBoundingClientRect();
  const pct = (e.clientX - rect.left) / rect.width;
  engine.seekToPercent(pct);
});

// Delegación para botones en la placa de cierre final
document.getElementById('cinema-viewport').addEventListener('click', (e) => {
  const actionBtn = e.target.closest('[data-action]');
  if (actionBtn) {
    const action = actionBtn.dataset.action;
    if (action === 'replay') engine.start(0);
    else if (action === 'standby') returnToStandby();
    return;
  }

  if (appMode === 'family' && !document.body.classList.contains('is-standby')) {
    showFamilyHudTemporarily();
  }
});

// Panel del Director
els.directorCornerTrigger.addEventListener('click', () => openDirectorDrawer());
els.drawerBackdrop.addEventListener('click', () => closeDirectorDrawer());
els.drawerClose.addEventListener('click', () => closeDirectorDrawer());
els.dirTogglePlay.addEventListener('click', () => engine.togglePause());
els.dirToggleMute.addEventListener('click', () => toggleMute());
els.dirFullscreen.addEventListener('click', () => toggleFullscreen());
els.dirRestart.addEventListener('click', () => returnToStandby());

els.dirVolume.addEventListener('input', (e) => {
  const val = Number(e.target.value);
  els.dirVolumeVal.textContent = `${val}%`;
  audio.setMasterVolume(val / 100);
});

// Modal Offline
els.btnOfflineOpen.addEventListener('click', async () => {
  els.offlineModal.classList.remove('hidden');
  const status = await offline.checkStatus();
  updateOfflineUi(status);
});

const closeOfflineModal = () => els.offlineModal.classList.add('hidden');
els.offlineModalClose.addEventListener('click', closeOfflineModal);
els.offlineModalBackdrop.addEventListener('click', closeOfflineModal);

els.btnOfflineSync.addEventListener('click', async () => {
  els.btnOfflineSync.disabled = true;
  els.offlineStatusLabel.textContent = 'Descargando archivos para modo sin internet...';
  try {
    const result = await offline.downloadAll(({ completed, total, current }) => {
      const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
      els.offlineStatusCount.textContent = `${completed} / ${total}`;
      els.offlineBarFill.style.width = `${pct}%`;
      els.offlineDetail.textContent = `Guardando: ${current}`;
    });
    updateOfflineUi(result);
    if (result.failed.length > 0) {
      els.offlineDetail.textContent = `Se guardaron ${result.cached}/${result.total}. Algunos archivos no pudieron descargarse (${result.failed.length}).`;
    }
  } catch (err) {
    els.offlineDetail.textContent = err.message;
  } finally {
    els.btnOfflineSync.disabled = false;
  }
});

els.btnOfflineClear.addEventListener('click', async () => {
  await offline.clearCache();
  const status = await offline.checkStatus();
  updateOfflineUi(status);
  showToast('Caché offline limpiado');
});

// Movimiento de mouse / interacción táctil
window.addEventListener('mousemove', () => {
  if (appMode === 'ceremony' && !document.body.classList.contains('is-standby')) {
    scheduleCursorHide();
  } else if (appMode === 'family' && !document.body.classList.contains('is-standby')) {
    showFamilyHudTemporarily();
  }
});

// Atajos de teclado para el Profesor Jefe (Director)
window.addEventListener('keydown', (e) => {
  if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;

  const isStandby = document.body.classList.contains('is-standby');
  const offlineOpen = !els.offlineModal.classList.contains('hidden');

  if (e.key === 'Escape') {
    if (offlineOpen) closeOfflineModal();
    else if (!els.directorDrawer.classList.contains('hidden')) closeDirectorDrawer();
    return;
  }

  if (offlineOpen) return;

  if (isStandby) {
    if (e.code === 'Space' || e.key === 'Enter') {
      e.preventDefault();
      startExperience(0);
    } else if (e.key.toLowerCase() === 'g') {
      e.preventDefault();
      toggleDirectorDrawer();
    }
    return;
  }

  switch (e.code) {
    case 'Space':
      e.preventDefault();
      engine.togglePause();
      showToast(engine.isPaused ? 'Película en pausa' : 'Reanudando película');
      break;
    case 'ArrowRight':
      e.preventDefault();
      engine.next();
      showToast('Siguiente momento');
      break;
    case 'ArrowLeft':
      e.preventDefault();
      engine.prev();
      showToast('Momento anterior');
      break;
    case 'ArrowUp':
      e.preventDefault();
      audio.setMasterVolume(Math.min(1, audio.masterVolume + 0.1));
      els.dirVolume.value = String(Math.round(audio.masterVolume * 100));
      els.dirVolumeVal.textContent = `${els.dirVolume.value}%`;
      showToast(`Volumen: ${els.dirVolume.value}%`);
      break;
    case 'ArrowDown':
      e.preventDefault();
      audio.setMasterVolume(Math.max(0, audio.masterVolume - 0.1));
      els.dirVolume.value = String(Math.round(audio.masterVolume * 100));
      els.dirVolumeVal.textContent = `${els.dirVolume.value}%`;
      showToast(`Volumen: ${els.dirVolume.value}%`);
      break;
    default: {
      const k = e.key.toLowerCase();
      if (k === 'm') {
        e.preventDefault();
        toggleMute();
      } else if (k === 'f') {
        e.preventDefault();
        toggleFullscreen();
      } else if (k === 'g') {
        e.preventDefault();
        toggleDirectorDrawer();
      }
      break;
    }
  }
});

// Reactivar WakeLock si la pestaña vuelve a primer plano
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && engine.isPlaying) {
    requestWakeLock();
  }
});

initApp();
