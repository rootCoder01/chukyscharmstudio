/**
 * payment.js — Paso 4 (anticipo) y paso 5 (confirmación).
 *
 * Esta página NO pide datos de tarjeta: la clienta paga en la página de Mercado Pago y regresa.
 *   1. Al tocar "Pagar", el servidor aparta el horario 15 minutos y responde la dirección de pago.
 *   2. Se envían las imágenes de referencia (al cambiar de página se perderían) y se abre Mercado Pago.
 *   3. Al regresar, payment-return.js pregunta al servidor si de verdad se pagó.
 * Con un código sin cobro la cita queda confirmada en el paso 1.
 */
import { state, depositText } from './state.js';
import { goStep } from './steps.js';
import { WAIVER_ERRORS, renderWaiverState } from './waiver.js';
import { sendReferences, sendBeforePaying } from './references.js';
import { savePending } from './pending-payment.js';
import { StudioAPI } from '../api/studio-api.js';
import { CONFIG } from '../config.js';
import { $, clear, infoRow } from '../utils/dom.js';
import { isoDate, longDate } from '../utils/format.js';

export function showPayError(msg) {
  $('payGlobalErr').textContent = msg;
  $('payGlobalErr').classList.toggle('show', !!msg);
}

export async function processPayment() {
  const b = state.booking;
  if (!b.nombre || !b.tel || !state.selDate || !state.selSlot) return showPayError('Datos de cita incompletos. Regresa al paso 1.');
  showPayError('');

  const btn = $('payBtn');
  btn.textContent = b.waiverCode ? 'Confirmando cita...' : 'Apartando tu horario...';
  btn.disabled = true;
  let leaving = false;
  try {
    const result = await StudioAPI.createBooking({
      artistId: b.manicurista.id,
      date: isoDate(b.date),
      blockId: b.slot.key,
      serviceId: b.servicio,
      client: { firstName: b.nombre, lastName: b.apellido, phone: b.tel, instagram: b.instagram || null },
      notes: b.notas || '',
      waiverCode: b.waiverCode || null,
      notifyOpenings: !!b.avisos
    });
    if (result.payment) {
      savePending(result.payment.token, b); // por si cierra o recarga mientras se envían las imágenes
      const images = await sendBeforePaying(result.imageToken, state.uploadedFiles, text => { btn.textContent = text; });
      savePending(result.payment.token, b, images);
      btn.textContent = 'Abriendo Mercado Pago...';
      leaving = true;
      window.location.assign(result.payment.checkoutUrl);
      return;
    }
    b.folio = result.folio;
    b.calendarUrl = result.calendarUrl || null; // solo en modo nube (ver add-to-calendar.js)
    confirmBooking();
    void sendReferences(result.imageToken, state.uploadedFiles); // la cita ya quedó; las imágenes van aparte
  } catch (e) {
    showPayError(bookingError(String((e && e.message) || '')));
  } finally {
    if (!leaving) {
      btn.disabled = false;
      renderWaiverState();
    }
  }
}

function bookingError(code) {
  if (code === 'TOO_MANY_ATTEMPTS') return 'Hiciste varios intentos seguidos. Espera 15 minutos e intenta de nuevo.';
  if (code === 'PAYMENTS_UNAVAILABLE') return 'En este momento no podemos recibir pagos en línea y tu horario no quedó apartado. Intenta en unos minutos o escríbenos por WhatsApp.';
  if (code.startsWith('WAIVER_')) {
    state.booking.waiverCode = null;
    return WAIVER_ERRORS[code.slice(7)] || WAIVER_ERRORS.not_found;
  }
  if (code === 'SLOT_TAKEN' || code === 'HTTP_409') return 'Ese horario se acaba de ocupar. Regresa al paso 3 y elige otro.';
  return 'No se pudo confirmar la cita. Intenta de nuevo.';
}

/** Texto del anticipo para la confirmación */
export function depositStatus() {
  return state.booking.waiverCode ? `Cubierto con código ${state.booking.waiverCode}` : `${depositText()} ✓ Pagado`;
}

/** Paso 5. Solo se llama cuando el servidor ya confirmó la cita. */
export function confirmBooking() {
  const b = state.booking;
  state.paymentDone = true;
  const row = (k, v) => infoRow('confirm-row', 'confirm-key', 'confirm-val', k, v);
  const deposit = row('Anticipo', depositStatus());
  deposit.lastChild.classList.add('is-paid');
  clear($('confirmCard')).append(
    row('Folio', b.folio),
    row('Clienta', `${b.nombre} ${b.apellido}`.trim()),
    row('Artista', b.manicurista ? b.manicurista.name : '—'),
    row('Servicio', b.servicioLabel || 'N/D'),
    row('Fecha', longDate(b.date)),
    row('Horario', b.slot.label),
    ...(b.tel ? [row('Teléfono', b.tel)] : []),
    ...(b.instagram ? [row('Instagram', b.instagram)] : []),
    deposit
  );
  $('successSub').textContent = StudioAPI.isDemo || CONFIG.sendsWhatsapp
    ? 'Hemos enviado la confirmación a tu WhatsApp. ¡Te esperamos con muchas ganas!'
    : 'Descarga tu comprobante o guárdala en tu calendario. ¡Te esperamos con muchas ganas!';
  $('resendBtn').hidden = !StudioAPI.isDemo && !CONFIG.sendsWhatsapp;
  goStep(5);
}

export function showActionMsg(msg) {
  const n = $('successActionMsg');
  n.textContent = msg;
  setTimeout(() => { n.textContent = ''; }, 4000);
}

/** Simulado: en producción lo envía el servidor */
export function resendWhatsapp() { if (state.paymentDone) showActionMsg(`Comprobante enviado por WhatsApp al ${state.booking.tel}`); }
