/**
 * hero-video.js — Chucky animado en la portada (en lugar de la imagen fija Chucky_Home.png).
 * Usa alpha-video.js: WebM transparente en Android/Chrome; MP4 color + máscara en iPhone/Safari.
 * El loop es de ida y vuelta (no brinca al repetirse). Solo se reproduce mientras la portada
 * está en pantalla, para ahorrar batería y datos; si no puede reproducirse, queda la imagen fija.
 */
import { createAlphaVideo } from '../utils/alpha-video.js';

export function initHeroVideo() {
  const box = document.getElementById('heroMedia');
  const video = document.getElementById('heroVideo');
  const canvas = document.getElementById('heroCanvas');
  if (!box || !video || !canvas) return;
  const anim = createAlphaVideo({ box, video, canvas });

  if (!('IntersectionObserver' in window)) { anim.start(); return; }
  new IntersectionObserver(entries => {
    entries.forEach(e => (e.isIntersecting ? anim.start() : anim.stop()));
  }, { rootMargin: '100px', threshold: 0.1 }).observe(box);
}
