/**
 * payment-return.js — Al regresar de Mercado Pago (o al volver a abrir la página con un pago a medias).
 *
 * La dirección de regreso trae datos como "status=approved", pero cualquiera los puede escribir: se ignoran.
 * Aquí solo se le pregunta al servidor, que a su vez le pregunta a Mercado Pago.
 */
import { state, slotLabel } from './state.js';
import { goStep } from './steps.js';
import { renderWaiverState } from './waiver.js';
import { confirmBooking, showPayError } from './payment.js';
import { showSentBefore } from './references.js';
import { readPending, forgetPending } from './pending-payment.js';
import { openSlotAt, showNotice, clearNoticeOnNextClick } from './slot-link.js';
import { fillClientForm, submitClientForm } from './client-form.js';
import { StudioAPI } from '../api/studio-api.js';
import { $ } from '../utils/dom.js';
import { STUDIO } from '../utils/calendar-event.js';

const EVERY_MS = 3000;
let token = null;
let timer = 0;

const AGAIN = {
  declined: 'Tu pago no se aprobó y no se te cobró. Puedes intentar de nuevo con otra tarjeta.',
  expired: 'Se acabaron los 15 minutos para pagar y tu horario se liberó. No se te cobró. Si quieres, inténtalo de nuevo.',
  cancelled: ''
};

/** true si había un pago que atender */
export async function resumePayment() {
  const url = new URL(window.location.href);
  const fromLink = url.searchParams.get('pago');
  if (fromLink) window.history.replaceState(null, '', url.pathname); // el secreto y lo que agregó Mercado Pago no se quedan en la dirección
  const saved = readPending();
  token = fromLink || (saved && saved.token);
  if (!token || StudioAPI.isDemo) return false;
  setWaiting(true);
  paint('Revisando tu pago…', 'Un momento, por favor.');
  goStep(4);
  await ask();
  return true;
}

/** Al tocar "atrás" en Mercado Pago, el navegador puede mostrar la página tal como se quedó */
export function initPaymentReturn() {
  window.addEventListener('pageshow', e => { if (e.persisted && readPending() && !state.paymentDone) void resumePayment(); });
  // En el celular los relojes se detienen al cambiar de app: se pregunta en cuanto vuelve
  document.addEventListener('visibilitychange', () => { if (!document.hidden && state.paying) void ask(); });
}

async function ask() {
  clearTimeout(timer);
  const mine = token;
  let result = null;
  try {
    result = await StudioAPI.getPayment(mine);
  } catch (e) {
    if (e.message === 'NOT_FOUND') return void backToStart();
    paint('Sin conexión', 'No pudimos revisar tu pago. Lo intentamos otra vez en un momento; no cierres esta página.');
  }
  if (!state.paying || mine !== token) return;
  if (result) await show(result);
  if (state.paying) {
    clearTimeout(timer);
    timer = setTimeout(ask, EVERY_MS);
  }
}

async function show(result) {
  switch (result.status) {
    case 'pending': {
      const until = new Date(result.expiresAt).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
      return paint('Falta tu pago', `Tu horario está apartado hasta las ${until.replace(/\.$/, '')}. Si ya pagaste, espera aquí: se confirma en unos segundos.`, result.checkoutUrl);
    }
    case 'inReview':
      return paint('Mercado Pago está revisando tu pago', 'Puede tardar unos minutos. En cuanto lo apruebe, tu cita se confirma sola. No pagues otra vez.');
    case 'confirmed': return confirmed(result.booking);
    case 'late':
      stop();
      paint('Recibimos tu pago, pero ese horario ya se ocupó', 'Tardó en aprobarse y otra persona reservó antes. Tu dinero está seguro: el estudio te escribirá por WhatsApp para darte otro horario o devolvértelo.');
      $('payWaiting').hidden = false;
      $('payForm').hidden = true;
      return undefined;
    default: return tryAgain(result.status);
  }
}

/** La cita la describe el servidor; el celular e Instagram, lo que ella escribió en esta pestaña */
function confirmed(booking) {
  const saved = readPending();
  const mine = saved && saved.token === token ? saved : null;
  // La hora del ESTUDIO, aunque el celular tenga otra zona horaria
  const at = iso => new Date(new Date(iso).getTime() + parseInt(STUDIO.utcOffset, 10) * 3600000).toISOString();
  const slot = { start: at(booking.start).slice(11, 16), end: at(booking.end).slice(11, 16) };
  const [year, month, day] = at(booking.start).slice(0, 10).split('-').map(Number);
  state.booking = {
    nombre: booking.clientName, apellido: '', notas: booking.notes, servicioLabel: booking.service, folio: booking.folio,
    tel: mine ? mine.client.tel : '', instagram: mine ? mine.client.instagram : '',
    manicurista: { name: booking.artistName }, date: new Date(year, month - 1, day), slot: { ...slot, label: slotLabel(slot) },
    sentImages: mine ? mine.images.sent : 0
  };
  stop();
  setWaiting(false);
  confirmBooking();
  if (mine) showSentBefore(mine.images);
}

/** Vuelve al paso 4 con todo lleno; si el horario ya no está, al calendario */
async function tryAgain(status, step = 4) {
  const saved = readPending();
  const mine = saved && saved.token === token ? saved : null;
  stop();
  setWaiting(false);
  if (!mine) return backToStart(AGAIN[status]);
  fillClientForm(mine.client);
  const free = await openSlotAt(mine.artistId, mine.date, mine.blockId);
  if (!free || step === 3) return undefined;
  submitClientForm();
  showPayError([AGAIN[status], mine.images.sent ? 'Vuelve a agregar tus imágenes de referencia en el paso 3.' : ''].filter(Boolean).join(' '));
  return undefined;
}

function backToStart(message = '') {
  stop();
  setWaiting(false);
  goStep(1);
  if (!message) return;
  showNotice('panel1', message);
  clearNoticeOnNextClick();
}

/** Botón "Elegir otro horario": libera el apartado */
export async function cancelPayment() {
  const btn = $('payCancel');
  btn.disabled = true;
  try {
    const result = await StudioAPI.cancelPayment(token);
    if (result.status === 'cancelled') await tryAgain('cancelled', 3);
    else await show(result); // si justo había pagado, se confirma
  } catch (e) {
    paint('No pudimos liberar tu horario', 'Revisa tu conexión e intenta de nuevo. Si no pagas, se libera solo.');
  } finally {
    btn.disabled = false;
  }
}

function stop() {
  clearTimeout(timer);
  state.paying = false;
  forgetPendingLater();
}

/** Los datos aún se usan en esta misma vuelta: se borran al terminar */
function forgetPendingLater() { setTimeout(() => { if (!state.paying) forgetPending(); }, 0); }

function setWaiting(on) {
  state.paying = on;
  $('payWaiting').hidden = !on;
  $('payForm').hidden = on;
  if (!on) { $('payBtn').disabled = false; renderWaiverState(); }
}

/** Con checkoutUrl todavía puede pagar o cambiar de horario */
function paint(title, text, checkoutUrl = '') {
  $('payWaitTitle').textContent = title;
  $('payWaitText').textContent = text;
  $('payContinue').hidden = !checkoutUrl;
  $('payCancel').hidden = !checkoutUrl;
  if (checkoutUrl) $('payContinue').href = checkoutUrl;
}

/** "Reservar otra cita" */
export function resetPayment() {
  stop();
  setWaiting(false);
}
