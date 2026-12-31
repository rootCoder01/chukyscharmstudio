/**
 * references.js — Paso 5: envía las imágenes de referencia, una por una.
 *
 * Con código sin cobro va DESPUÉS de confirmar: si una imagen falla, la cita ya está hecha. La clienta puede reintentar
 * mientras no cierre la página (el servidor las acepta durante la primera hora).
 */
import { StudioAPI } from '../api/studio-api.js';
import { $, el, clear } from '../utils/dom.js';

/** Cambia al reservar otra cita: así un envío anterior no escribe en la pantalla nueva */
let round = 0;

/** Al recargar o cerrar con imágenes pendientes, el navegador pregunta antes */
const warn = e => e.preventDefault();

export function resetReferences() {
  round++;
  window.removeEventListener('beforeunload', warn);
  clear($('refStatus')).hidden = true;
}

/**
 * Antes de ir a pagar: al cambiar de página las imágenes se pierden, así que se envían primero.
 * Si alguna falla no se detiene el pago; se avisa al confirmar. → { sent, failed }
 */
export async function sendBeforePaying(imageToken, files, onProgress) {
  let sent = 0;
  for (const [i, file] of files.entries()) {
    onProgress(`Enviando tus imágenes: ${i + 1} de ${files.length}…`);
    try { await StudioAPI.addReferenceImage(imageToken, file); sent++; } catch (e) { /* se cuenta abajo */ }
  }
  return { sent, failed: files.length - sent };
}

/** Paso 5, al regresar de pagar: cómo les fue a esas imágenes */
export function showSentBefore({ sent, failed }) {
  resetReferences();
  if (!sent && !failed) return;
  const box = $('refStatus');
  box.hidden = false;
  box.classList.toggle('is-error', failed > 0);
  box.append(el('span', { text: failed
    ? `Tu cita está confirmada, pero ${failed === 1 ? 'una imagen no se pudo enviar' : failed + ' imágenes no se pudieron enviar'}. Mándanosla${failed === 1 ? '' : 's'} por WhatsApp.`
    : sent === 1 ? '✓ Tu imagen de referencia ya llegó al estudio.' : `✓ Tus ${sent} imágenes de referencia ya llegaron al estudio.` }));
}

export async function sendReferences(imageToken, files) {
  resetReferences();
  if (!files.length || StudioAPI.isDemo) return;
  const mine = round;
  const box = $('refStatus');
  const paint = (text, isError = false) => {
    if (mine !== round) return;
    box.hidden = false;
    box.classList.toggle('is-error', isError);
    clear(box).append(el('span', { text }));
  };
  window.addEventListener('beforeunload', warn);
  const failed = [];
  for (const [i, file] of files.entries()) {
    paint(`Enviando tus imágenes de referencia: ${i + 1} de ${files.length}…`);
    try { await StudioAPI.addReferenceImage(imageToken, file); } catch (e) { failed.push(file); }
  }
  if (mine !== round) return;
  window.removeEventListener('beforeunload', warn);
  if (!failed.length) return paint(files.length === 1 ? '✓ Tu imagen de referencia ya llegó al estudio.' : `✓ Tus ${files.length} imágenes de referencia ya llegaron al estudio.`);
  paint(`Tu cita está confirmada, pero ${failed.length === 1 ? 'una imagen no se pudo enviar' : failed.length + ' imágenes no se pudieron enviar'}.`, true);
  const retry = el('button', { text: 'Reintentar', attrs: { type: 'button' } });
  retry.addEventListener('click', () => sendReferences(imageToken, failed), { once: true });
  box.append(retry);
}
