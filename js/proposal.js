/**
 * proposal.js — La clienta elige su nuevo horario (propuesta.html#SECRETO).
 *
 * El personal propone hasta 3 horarios desde la app y comparte el enlace. El secreto va después del "#":
 * así el navegador nunca lo manda al hosting de la página, solo al servidor del estudio.
 * La página solo muestra y pregunta; el servidor decide si los horarios siguen apartados.
 */
import { StudioAPI } from './api/studio-api.js';
import { normalizeContact } from './landing/contact.js';
import { $, el, clear, infoRow, knifeIcon } from './utils/dom.js';
import { STUDIO, isApple, openGoogle, openIcs } from './utils/calendar-event.js';

const box = $('proposal');
const token = decodeURIComponent(window.location.hash.slice(1));
let contact = null;
let data = null;
let selected = null;
let notice = '';

/* La hora es la del ESTUDIO, aunque el celular de la clienta tenga otra zona horaria */
const part = (iso, options) => new Intl.DateTimeFormat('es-MX', { timeZone: STUDIO.timeZone, ...options }).format(new Date(iso));
const dayText = iso => part(iso, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
const hourText = iso => {
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: STUDIO.timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso)).split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const rangeText = r => `${hourText(r.start)} – ${hourText(r.end)}`;
const capital = t => t.charAt(0).toUpperCase() + t.slice(1);

function holdText(iso) {
  const day = d => part(d, { year: 'numeric', month: 'numeric', day: 'numeric' });
  const when = day(iso) === day(Date.now()) ? 'hoy' : day(iso) === day(Date.now() + 86400000) ? 'mañana' : 'el ' + dayText(iso);
  return `Te los guardamos hasta ${when} a las ${hourText(iso)}`;
}

const button = (text, className, onClick) => {
  const b = el('button', { className, text, attrs: { type: 'button' } });
  b.addEventListener('click', onClick);
  return b;
};
const row = (k, v) => infoRow('cita-row', 'cita-key', 'cita-val', k, v);
const whatsapp = () => contact && contact.links.whatsapp
  ? el('a', { className: 'cta-btn', text: 'Escribir por WhatsApp', attrs: { href: contact.links.whatsapp, target: '_blank', rel: 'noopener' } })
  : null;

function renderResult(image, title, text, children = []) {
  clear(box).append(el('div', { className: 'prop-result' }, [
    el('img', { attrs: { src: `assets/img/${image}`, alt: '' } }),
    el('h1', { className: 'success-title', text: title }),
    el('p', { className: 'success-sub', text }),
    ...children
  ]));
}

function renderChoices() {
  const options = el('div', { className: 'prop-options', attrs: { role: 'radiogroup', 'aria-label': 'Horarios apartados para ti' } }, data.options.map(o => {
    const on = selected === o.start;
    const card = button('', 'prop-option', () => { selected = o.start; notice = ''; renderChoices(); box.querySelector('[aria-checked=true]').focus(); });
    card.setAttribute('role', 'radio');
    card.setAttribute('aria-checked', String(on));
    card.append(
      el('span', { className: 'prop-mark' }, on ? [knifeIcon()] : []),
      el('span', {}, [el('span', { className: 'prop-day', text: capital(dayText(o.start)) }), el('span', { className: 'prop-hour', text: rangeText(o) })])
    );
    return card;
  }));
  const chosen = data.options.find(o => o.start === selected);
  const confirm = button(chosen ? `Confirmar ${part(chosen.start, { weekday: 'long' })} ${part(chosen.start, { day: 'numeric' })}, ${hourText(chosen.start)}` : 'Elige un horario', 'cta-btn', () => answer(() => StudioAPI.chooseProposal(token, selected)));
  confirm.disabled = !chosen;
  clear(box).append(
    el('h1', { className: 'prop-hello', text: `Hola ${data.clientName}, elige tu nuevo horario` }),
    el('p', { className: 'prop-lead', text: 'Necesitamos mover tu cita. Tu anticipo sigue contando: no pagas nada de nuevo.' }),
    el('div', { className: 'cita-summary' }, [row('Servicio', data.service), row('Artista', data.artistName), row('Horario actual', `${dayText(data.appointment.start)}, ${hourText(data.appointment.start)}`)]),
    el('p', { className: 'prop-label', text: data.options.length === 1 ? 'Horario apartado para ti' : 'Horarios apartados para ti' }),
    options,
    el('p', { className: 'prop-hold', text: holdText(data.expiresAt) }),
    ...(notice ? [el('p', { className: 'global-err show', text: notice, attrs: { role: 'alert' } })] : []),
    confirm,
    button(data.options.length === 1 ? 'No me funciona' : 'Ninguno me funciona', 'prop-none', askDecline)
  );
}

/** Rechazar suelta los horarios y no se puede deshacer: se pregunta antes */
function askDecline() {
  renderResult('Chucky_Home.png', '¿Ninguno te funciona?', 'Si continúas, soltamos estos horarios y te escribimos para buscar otro.', [
    button('Sí, busquen otro horario', 'cta-btn', () => answer(() => StudioAPI.declineProposal(token))),
    button('← Volver a los horarios', 'prop-none', renderChoices)
  ]);
}

function saveToCalendar() {
  const a = data.appointment;
  const ev = {
    uid: `${a.start.replace(/\W/g, '')}-${token.slice(0, 8)}@chuckyscharm`, title: `Cita de uñas · ${STUDIO.name}`,
    start: new Date(a.start), end: new Date(a.end), location: contact ? contact.address : '',
    details: [`Servicio: ${data.service}`, `Artista: ${data.artistName}`, ...(contact && contact.phoneText ? [`WhatsApp del estudio: ${contact.phoneText}`] : [])].join('\n')
  };
  $('calMsg').textContent = isApple ? openIcs(ev, 'cita_chuckys.ics') : openGoogle(ev);
}

function render() {
  const open = data.status === 'open' && data.options.length > 0;
  if (open) {
    if (!data.options.some(o => o.start === selected)) selected = data.options.length === 1 ? data.options[0].start : null;
    return renderChoices();
  }
  if (data.status === 'chosen') {
    return renderResult('Completed.png', `¡Listo, ${data.clientName}!`, 'Tu cita quedó confirmada en su nuevo horario.', [
      el('div', { className: 'cita-summary' }, [row('Servicio', data.service), row('Artista', data.artistName), row('Fecha', dayText(data.appointment.start)), row('Horario', rangeText(data.appointment))]),
      button('📅 Agregar a mi calendario', 'cta-btn', saveToCalendar),
      el('p', { className: 'success-action-msg', attrs: { id: 'calMsg', 'aria-live': 'polite' } })
    ]);
  }
  if (data.status === 'declined') return renderResult('Chucky_Home.png', 'Gracias por avisarnos', 'Te vamos a escribir para encontrar otro horario. Tu anticipo sigue guardado.', [whatsapp()]);
  if (data.status === 'cancelled') return renderResult('Chucky_Home.png', 'Esta cita se canceló', 'Escríbenos si tienes alguna duda o quieres agendar de nuevo.', [whatsapp()]);
  // Vencida, o el estudio cambió la cita después de mandar el enlace
  renderResult('Chucky_Home.png', 'Estos horarios ya no están apartados', 'Escríbenos y buscamos otro. Tu anticipo sigue guardado.', [whatsapp()]);
}

async function answer(send) {
  box.querySelectorAll('button').forEach(b => { b.disabled = true; });
  try {
    data = await send();
    notice = '';
  } catch (e) {
    const offline = !/^[A-Z_]+$|^HTTP_/.test(String(e && e.message));
    notice = offline ? 'No pudimos guardar tu respuesta. Revisa tu conexión e intenta de nuevo.' : 'Ese horario ya no está disponible. Estos son los que siguen apartados para ti.';
    // Algo cambió mientras elegía: se vuelve a preguntar al servidor
    if (!offline) data = await StudioAPI.getProposal(token).catch(() => data);
  }
  render();
}

async function start() {
  // El contacto es solo para el botón de WhatsApp: si falla, la página sigue sirviendo
  const studio = StudioAPI.getStudio().then(s => { contact = normalizeContact(s.contact); }).catch(() => undefined);
  try {
    data = await StudioAPI.getProposal(token || '-');
    await studio;
    render();
  } catch (e) {
    await studio;
    if (/^(NOT_FOUND|HTTP_404)$/.test(e.message)) return renderResult('Chucky_Home.png', 'Este enlace no es válido', 'Revisa que esté completo o pídenos uno nuevo.', [whatsapp()]);
    renderResult('Chucky_Home.png', 'No pudimos cargar tus horarios', 'Revisa tu conexión e intenta de nuevo.', [button('Reintentar', 'cta-btn', () => window.location.reload())]);
  }
}

window.addEventListener('hashchange', () => window.location.reload());
start();
