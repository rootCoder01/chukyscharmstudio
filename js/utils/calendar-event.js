/**
 * calendar-event.js — Guarda una cita en el calendario del celular. Lo usan el paso 5 y propuesta.html.
 *
 *   ev = { uid, title, start: Date, end: Date, location, details }
 *
 * iPhone / Mac → archivo .ics · Android y computadora → Google Calendar (ver booking/add-to-calendar.js).
 */
export const STUDIO = Object.freeze({
  name: "Chucky's Charm Studio",
  timeZone: 'America/Mexico_City',
  utcOffset: '-06:00' // CDMX ya no cambia de horario en verano (desde 2022)
});

const ua = navigator.userAgent || '';
export const isApple = /iPad|iPhone|iPod|Macintosh/.test(ua);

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

/** Abre el archivo de la cita y regresa el texto que se le muestra a la clienta. remoteUrl: .ics servido por https, si existe. */
export function openIcs(ev, fileName, remoteUrl) {
  const a = document.createElement('a');
  const remote = /^https:\/\//i.test(remoteUrl || '');
  const url = remote ? remoteUrl : URL.createObjectURL(new Blob([buildIcs(ev)], { type: 'text/calendar;charset=utf-8' }));
  a.href = url;
  // En iPhone sin "download": así Safari ofrece abrirlo en Calendario en vez de solo guardarlo
  if (!remote && !/iPad|iPhone|iPod/.test(ua)) a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  if (!remote) setTimeout(() => URL.revokeObjectURL(url), 60000);
  return 'Abre el archivo de la cita y toca "Agregar" para guardarla.';
}

export function openGoogle(ev) {
  window.open(googleCalendarUrl(ev), '_blank', 'noopener');
  return 'Toca "Guardar" en Google Calendar para terminar.';
}
