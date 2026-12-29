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

const STUDIO = Object.freeze({
  name: "Chucky's Charm Studio",
  address: 'Av. Clavería 180-2nd, Clavería, Azcapotzalco, 02080 Ciudad de México, CDMX',
  phone: '+52 229 860 2148',
  timeZone: 'America/Mexico_City',
  utcOffset: '-06:00' // CDMX ya no cambia de horario en verano (desde 2022)
});

const ua = navigator.userAgent || '';
const isApple = /iPad|iPhone|iPod|Macintosh/.test(ua);

/** Datos del evento. La hora es la del ESTUDIO aunque el celular tenga otra zona horaria. */
export function bookingEvent(b) {
  const day = isoDate(b.date);
  const at = hhmm => new Date(`${day}T${hhmm}:00${STUDIO.utcOffset}`);
  return {
    uid: `${b.folio}@chuckyscharm`,
    title: `Cita de uñas · ${STUDIO.name}`,
    start: at(b.slot.start),
    end: at(b.slot.end),
    location: STUDIO.address,
    details: [
      `Servicio: ${b.servicioLabel}`,
      `Artista: ${b.manicurista.name}`,
      `Folio: ${b.folio}`,
      `WhatsApp del estudio: ${STUDIO.phone}`
    ].join('\n')
  };
}

/** Date → '20261231T160000Z' (hora universal, sin ambigüedad) */
const utcStamp = d => d.toISOString().replace(/[-:]|\.\d{3}/g, '');

/** En .ics la coma, el punto y coma, la diagonal inversa y los saltos llevan escape */
const escapeIcs = v => String(v).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** El formato pide líneas de máximo 75 bytes; las siguientes empiezan con un espacio */
function foldLine(line) {
  const enc = new TextEncoder();
  const out = [];
  let cur = '', size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > 74) { out.push(cur); cur = ' '; size = 1; }
    cur += ch; size += n;
  }
  out.push(cur);
  return out.join('\r\n');
}

export function buildIcs(ev, now = new Date()) {
  const alarm = trigger => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeIcs(ev.title)}`, `TRIGGER:${trigger}`, 'END:VALARM'];
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Chuckys Charm Studio//Reservas//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${ev.uid}`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${utcStamp(ev.start)}`,
    `DTEND:${utcStamp(ev.end)}`,
    `SUMMARY:${escapeIcs(ev.title)}`,
    `LOCATION:${escapeIcs(ev.location)}`,
    `DESCRIPTION:${escapeIcs(ev.details)}`,
    'STATUS:CONFIRMED',
    ...alarm('-P1D'),  // recordatorio 1 día antes
    ...alarm('-PT2H'), // y 2 horas antes
    'END:VEVENT', 'END:VCALENDAR'
  ].map(foldLine).join('\r\n') + '\r\n';
}

export function googleCalendarUrl(ev) {
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: ev.title,
    dates: `${utcStamp(ev.start)}/${utcStamp(ev.end)}`,
    ctz: STUDIO.timeZone,
    location: ev.location,
    details: ev.details
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}

function openIcs(b) {
  const a = document.createElement('a');
  const remote = /^https:\/\//i.test(b.calendarUrl || '');
  const url = remote ? b.calendarUrl : URL.createObjectURL(new Blob([buildIcs(bookingEvent(b))], { type: 'text/calendar;charset=utf-8' }));
  a.href = url;
  // En iPhone sin "download": así Safari ofrece abrirlo en Calendario en vez de solo guardarlo
  if (!remote && !/iPad|iPhone|iPod/.test(ua)) a.download = `cita_${b.folio}.ics`;
  document.body.append(a);
  a.click();
  a.remove();
  if (!remote) setTimeout(() => URL.revokeObjectURL(url), 60000);
  showActionMsg('Abre el archivo de la cita y toca "Agregar" para guardarla.');
}

function openGoogle(b) {
  window.open(googleCalendarUrl(bookingEvent(b)), '_blank', 'noopener');
  showActionMsg('Toca "Guardar" en Google Calendar para terminar.');
}

/** Botón principal: el calendario propio del dispositivo */
export function addToCalendar() {
  if (!state.paymentDone) return;
  if (isApple) openIcs(state.booking); else openGoogle(state.booking);
}

/** Enlace pequeño: la otra opción */
export function addToOtherCalendar() {
  if (!state.paymentDone) return;
  if (isApple) openGoogle(state.booking); else openIcs(state.booking);
}

/** Texto del enlace según el dispositivo */
export function initCalendarButtons() {
  $('calOther').textContent = isApple ? '¿Usas Google Calendar? Tócalo aquí' : '¿Usas otro calendario? Descarga el archivo (.ics)';
}
