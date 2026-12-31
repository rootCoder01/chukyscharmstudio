/**
 * studio-video.js — Video del estudio en la segunda sección de la portada.
 *
 * Pamela lo sube desde la app (Estudio → Página web → Video) y llega en GET /public/studio → landing.videos:
 *   { horizontal?: { url, posterUrl?, width?, height? }, vertical?: { … } }
 * Con los dos: el vertical se ve en pantallas verticales (celular) y el horizontal en las demás.
 * Con uno solo: ese se ve en todos los dispositivos. La tarjeta toma sola la forma del video.
 * Sin video (o si no carga) la tarjeta no se muestra.
 * Nunca empieza solo: la clienta toca reproducir, así no gasta sus datos sin querer.
 *
 * Controles: al reproducir se quitan de inmediato. Tocar el video solo los muestra u oculta;
 * reproducir y pausar se hace ÚNICAMENTE con el botón del centro.
 */
import { $, safeImageUrl } from '../utils/dom.js';

/** Segundos → "1:05" */
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** Con el video corriendo, los controles se ocultan tras este tiempo sin tocar nada */
const HIDE_CONTROLS_MS = 2500;

/**
 * ¿La pantalla está en vertical? Se pregunta por el APARATO (screen.orientation), no por la ventana:
 * en Android el teclado encoge la ventana y parecería horizontal mientras la clienta escribe.
 */
function isPortraitScreen() {
  const type = window.screen.orientation && window.screen.orientation.type;
  return type ? type.startsWith('portrait') : window.matchMedia('(orientation: portrait)').matches;
}

export function initStudioVideo(videos) {
  // Solo rutas del propio sitio o https
  const usable = v => (v && safeImageUrl(v.url) ? v : null);
  const options = { horizontal: usable(videos && videos.horizontal), vertical: usable(videos && videos.vertical) };
  if (!options.horizontal && !options.vertical) return;
  const wrap = $('vpcWrap'), card = $('vpcCard'), video = $('vpcVideo');
  const play = $('vpcPlay'), mute = $('vpcMute'), full = $('vpcFull'), seek = $('vpcSeek'), time = $('vpcTime');

  const setShape = (w, h) => { if (w > 0 && h > 0) card.style.setProperty('--vpc-ratio', String(w / h)); };

  let hideTimer = 0;
  const hideControls = () => {
    clearTimeout(hideTimer);
    if (!video.paused) card.classList.remove('show-ui'); // en pausa siempre se ven
  };
  const showControls = () => {
    card.classList.add('show-ui');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hideControls, HIDE_CONTROLS_MS);
  };
  const paint = () => {
    const total = Number.isFinite(video.duration) ? video.duration : 0;
    const percent = total ? (video.currentTime / total) * 100 : 0;
    seek.value = String(percent);
    seek.style.setProperty('--vpc-progress', percent + '%');
    seek.setAttribute('aria-valuetext', `${clock(video.currentTime)} de ${clock(total)}`);
    time.textContent = `${clock(video.currentTime)} / ${clock(total)}`;
  };
  const syncPlay = () => {
    card.classList.toggle('is-playing', !video.paused);
    play.setAttribute('aria-label', video.paused ? 'Reproducir video' : 'Pausar video');
    if (video.paused) showControls(); else hideControls();
  };
  const syncMute = () => {
    card.classList.toggle('is-muted', video.muted);
    mute.setAttribute('aria-label', video.muted ? 'Activar sonido' : 'Quitar sonido');
  };
  const toggle = () => { if (video.paused) video.play().catch(() => syncPlay()); else video.pause(); };

  play.addEventListener('click', toggle);
  mute.addEventListener('click', () => { video.muted = !video.muted; });
  seek.addEventListener('input', () => {
    if (Number.isFinite(video.duration)) video.currentTime = (Number(seek.value) / 100) * video.duration;
    paint();
  });
  full.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (card.requestFullscreen) card.requestFullscreen().catch(() => {});
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen(); // iPhone
  });
  // Tocar el video nunca lo pausa ni lo reproduce: solo muestra u oculta los controles
  video.addEventListener('click', () => {
    if (card.classList.contains('show-ui')) hideControls(); else showControls();
  });
  // Mientras se usa la barra o el sonido no se esconden; con teclado aparecen al moverse entre los botones
  [seek, mute].forEach(control => ['pointerdown', 'input', 'click'].forEach(ev => control.addEventListener(ev, showControls)));
  card.addEventListener('keyup', e => { if (e.key === 'Tab') showControls(); });

  video.addEventListener('loadedmetadata', () => { setShape(video.videoWidth, video.videoHeight); paint(); });
  video.addEventListener('timeupdate', paint);
  ['play', 'pause', 'ended'].forEach(ev => video.addEventListener(ev, syncPlay));
  video.addEventListener('volumechange', syncMute);

  let current = null;
  /** Pone el video que corresponde a esta pantalla; si falta ese formato, usa el otro */
  const load = () => {
    const [first, second] = isPortraitScreen() ? ['vertical', 'horizontal'] : ['horizontal', 'vertical'];
    const next = options[first] || options[second];
    if (next === current) return;
    current = next;
    wrap.hidden = !next;
    if (!next) return;
    // Si el servidor manda las medidas, la tarjeta nace con su forma y la página no "brinca"
    setShape(Number(next.width), Number(next.height));
    const url = safeImageUrl(next.url), poster = safeImageUrl(next.posterUrl);
    if (poster) video.poster = poster; else video.removeAttribute('poster');
    video.src = poster ? url : url + '#t=0.1'; // sin portada, muestra el primer cuadro (iPhone lo necesita)
  };
  // Si un formato no carga, se intenta con el otro; si ninguno sirve, la tarjeta se oculta
  video.addEventListener('error', () => {
    if (current === options.vertical) options.vertical = null; else options.horizontal = null;
    load();
  });
  // Al girar el celular se cambia de formato, salvo que la clienta ya lo haya empezado a ver
  if (window.screen.orientation) {
    window.screen.orientation.addEventListener('change', () => { if (video.paused && video.currentTime < 0.5) load(); });
  }
  load();
  syncPlay();
  syncMute();

  // Se pausa al salir de la vista (la clienta siguió bajando)
  new IntersectionObserver(([e]) => { if (!e.isIntersecting && !document.fullscreenElement) video.pause(); }).observe(card);
}
