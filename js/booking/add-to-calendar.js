/**
 * add-to-calendar.js — Paso 5: guarda la cita en el calendario del celular de la clienta.
 *
 * Una página web NO puede escribir sola en el calendario del celular (el navegador lo
 * prohíbe): la clienta siempre da el último toque en "Agregar" / "Guardar".
 *
 *   iPhone / Mac → archivo .ics (formato universal de citas); lo abre Calendario de Apple.
 *   Android      → enlace a Google Calendar con el evento ya lleno.
 *   Computadora  → Google Calendar, y el .ics como segunda opción (Outlook, Apple…).
 *
 * En modo nube el servidor puede mandar booking.calendarUrl: un .ics servido por https,
 * que es la forma más confiable en iPhone, y el mismo enlace que irá en el WhatsApp.
 */
import { state } from './state.js';
import { showActionMsg } from './payment.js';
import { $ } from '../utils/dom.js';
import { isoDate } from '../utils/format.js';
import { STUDIO, isApple, openGoogle, openIcs } from '../utils/calendar-event.js';

/** Datos del evento. La hora es la del ESTUDIO aunque el celular tenga otra zona horaria. */
export function bookingEvent(b) {
  const day = isoDate(b.date);
  const at = hhmm => new Date(`${day}T${hhmm}:00${STUDIO.utcOffset}`);
  return {
    uid: `${b.folio}@chuckyscharm`,
    title: `Cita de uñas · ${STUDIO.name}`,
    start: at(b.slot.start),
    end: at(b.slot.end),
    location: state.contact.address,
    details: [
      `Servicio: ${b.servicioLabel}`,
      `Artista: ${b.manicurista.name}`,
      `Folio: ${b.folio}`,
      `WhatsApp del estudio: ${state.contact.phoneText}`
    ].join('\n')
  };
}

const saveIcs = b => showActionMsg(openIcs(bookingEvent(b), `cita_${b.folio}.ics`, b.calendarUrl));
const saveGoogle = b => showActionMsg(openGoogle(bookingEvent(b)));

/** Botón principal: el calendario propio del dispositivo */
export function addToCalendar() {
  if (!state.paymentDone) return;
  if (isApple) saveIcs(state.booking); else saveGoogle(state.booking);
}

/** Enlace pequeño: la otra opción */
export function addToOtherCalendar() {
  if (!state.paymentDone) return;
  if (isApple) saveGoogle(state.booking); else saveIcs(state.booking);
}

/** Texto del enlace según el dispositivo */
export function initCalendarButtons() {
  $('calOther').textContent = isApple ? '¿Usas Google Calendar? Tócalo aquí' : '¿Usas otro calendario? Descarga el archivo (.ics)';
}
