/**
 * slot-link.js — Abre la reserva en un horario exacto desde un enlace.
 *
 * Lo usa el WhatsApp de "se liberó un espacio":
 *   https://…/?artista=u1&fecha=2027-01-07&bloque=blk3
 * Si el horario sigue libre, la clienta llega al paso 3 con todo elegido y solo pone sus datos.
 * Si ya se ocupó, ve el calendario de esa manicurista con un aviso.
 *
 * El enlace NO aparta el horario ni trae datos de la clienta: cualquiera puede cambiarlo,
 * por eso aquí se revisa todo y el servidor vuelve a validar al reservar.
 */
import { state, today, maxDate, busyKeysFor } from './state.js';
import { selectMani } from './artists-carousel.js';
import { openCalendar, renderCal } from './calendar.js';
import { openSlots } from './slots.js';
import { goStep } from './steps.js';
import { $, el } from '../utils/dom.js';

const PARAMS = ['artista', 'fecha', 'bloque'];

/** 'YYYY-MM-DD' → Date local, o null si no existe o está fuera del rango que se puede reservar */
function parseDay(text) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text || '');
  if (!m) return null;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const exists = dt.getMonth() === Number(m[2]) - 1 && dt.getDate() === Number(m[3]);
  return exists && dt >= today && dt <= maxDate && state.settings.workDays.includes(dt.getDay()) ? dt : null;
}

export function showNotice(panelId, text) {
  $(panelId).querySelector('.panel-head').after(el('div', { className: 'global-err show', text, attrs: { id: 'linkNotice', role: 'status' } }));
}

/** Se quita en cuanto la clienta elige otra cosa o cambia de paso */
export function clearNoticeOnNextClick() {
  document.addEventListener('click', () => $('linkNotice')?.remove(), { once: true });
}

/** Lee el enlace al cargar la página. Sin parámetros no hace nada. */
export async function openSlotFromLink() {
  const url = new URL(window.location.href);
  if (!PARAMS.some(p => url.searchParams.has(p))) return;
  const [artistId, day, blockId] = PARAMS.map(p => url.searchParams.get(p));
  // Se limpia la dirección: al recargar no se repite el aviso
  PARAMS.forEach(p => url.searchParams.delete(p));
  window.history.replaceState(null, '', url);

  await openSlotAt(artistId, day, blockId);
}

/** Abre el paso 3 con ese horario elegido → true si sigue libre. Si no, deja abierto el paso donde puede elegir otro. */
export async function openSlotAt(artistId, day, blockId) {
  if (!state.artists.length) return false; // el paso 1 ya muestra "Muy pronto podrás reservar aquí"
  if (!state.artists.some(a => a.id === artistId)) {
    showNotice('panel1', 'Ese horario ya no está disponible. Elige a tu manicurista para ver otros espacios.');
    goStep(1);
    clearNoticeOnNextClick();
    return false;
  }

  selectMani(artistId);
  await openCalendar(); // pide la disponibilidad actual y pasa al paso 2
  if (!$('panel2').classList.contains('active')) { goStep(1); return false; } // sin conexión: el paso 1 ya muestra el error

  const date = parseDay(day);
  const slot = state.slots.find(s => s.key === blockId);
  if (date) { state.viewYear = date.getFullYear(); state.viewMonth = date.getMonth(); }

  if (date && slot && !busyKeysFor(date, state.selMani).includes(slot.key)) {
    state.selDate = date;
    state.selSlot = slot;
    renderCal();
    $('btnToStep2').hidden = false;
    openSlots(); // paso 3, con el horario ya marcado
    $('slotSelectedMsg').textContent = 'Horario seleccionado';
    return true;
  }
  renderCal();
  showNotice('panel2', `Ese horario ya no está disponible. Estos son los días con espacio con ${state.selMani.name}.`);
  clearNoticeOnNextClick();
  return false;
}
