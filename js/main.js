/**
 * main.js — Punto de arranque de la página.
 *
 * Orden:
 *   1. Efectos de la portada (no dependen de datos).
 *   2. Conecta los botones: el HTML ya no trae onclick="...", aquí se asigna qué hace cada uno.
 *   3. Pide los datos del estudio (StudioAPI) y dibuja el flujo de reserva.
 */
import { StudioAPI } from './api/studio-api.js';
import { state, applyStudioData, depositText } from './booking/state.js';
import { goStep, goStepSafe } from './booking/steps.js';
import { initManiCarousel, maniCarouselNav, highlightManiCards } from './booking/artists-carousel.js';
import { openCalendar, renderCal, goToday, prevMonth, nextMonth } from './booking/calendar.js';
import { openSlots } from './booking/slots.js';
import { openSlotFromLink } from './booking/slot-link.js';
import { populateServices, syncNotasField, loadSavedData, forgetSavedData, submitClientForm, resetClientForm, checkInstagram } from './booking/client-form.js';
import { handleFiles, replaceFile, resetUploads } from './booking/uploads.js';
import { resetReferences } from './booking/references.js';
import { applyWaiver, removeWaiver, resetWaiver } from './booking/waiver.js';
import { processPayment, resendWhatsapp } from './booking/payment.js';
import { resumePayment, initPaymentReturn, cancelPayment, resetPayment } from './booking/payment-return.js';
import { downloadPDF } from './booking/receipt-pdf.js';
import { addToCalendar, addToOtherCalendar, initCalendarButtons } from './booking/add-to-calendar.js';
import { initStickyHeader, initReveal, initHideOnError, initScrollHint } from './landing/effects.js';
import { initCarousels, scrollServices, scrollPolicies, goToPolicy } from './landing/carousels.js';
import { renderLanding } from './landing/landing-cards.js';
import { renderContact, renderIntro } from './landing/contact.js';
import { initStudioVideo } from './landing/studio-video.js';
import { initChucky } from './landing/chucky-runner.js';
import { initHeroVideo } from './landing/hero-video.js';
import { $, el, clear, knifeIcon } from './utils/dom.js';
import { fmt12, sortedBlocks } from './utils/format.js';

/**
 * Acciones de los botones. Cada botón del HTML dice qué hace con data-action
 * (y data-arg si necesita un dato). Un solo "escuchador" en el documento las atiende:
 * esto se llama DELEGACIÓN DE EVENTOS y permite un HTML sin código.
 */
const ACTIONS = {
  'scroll-services': arg => scrollServices(Number(arg)),
  'scroll-policies': arg => scrollPolicies(Number(arg)),
  'go-policy': arg => goToPolicy(Number(arg)),
  'go-step': arg => goStep(Number(arg)),
  'go-step-safe': arg => goStepSafe(Number(arg)),
  'mani-nav': arg => maniCarouselNav(Number(arg)),
  'to-date': () => openCalendar(),
  'cal-today': () => goToday(),
  'cal-prev': () => prevMonth(),
  'cal-next': () => nextMonth(),
  'to-slots': () => openSlots(),
  'forget-data': () => forgetSavedData(),
  'pick-images': () => $('fileInput').click(),
  'to-payment': () => submitClientForm(),
  'apply-waiver': () => applyWaiver(),
  'remove-waiver': () => removeWaiver(),
  'pay': () => processPayment(),
  'cancel-payment': () => cancelPayment(),
  'download-pdf': () => downloadPDF(),
  'resend-whatsapp': () => resendWhatsapp(),
  'add-calendar': () => addToCalendar(),
  'add-calendar-other': () => addToOtherCalendar(),
  'reset': () => resetAll()
};

function initActions() {
  document.addEventListener('click', e => {
    const target = e.target.closest('[data-action]');
    if (!target) return;
    const action = ACTIONS[target.dataset.action];
    if (action) action(target.dataset.arg);
  });
  // Teclado: los elementos con role="button" que no son <button> (área de subir imágenes, pasos)
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const target = e.target.closest('[data-action][role="button"]');
    if (!target || target.tagName === 'BUTTON') return;
    e.preventDefault();
    target.click();
  });
  // Campos que antes tenían onchange / onkeydown en el HTML
  $('fileInput').addEventListener('change', e => handleFiles(e.target.files));
  $('fileReplace').addEventListener('change', e => replaceFile(e.target.files));
  $('fServicio').addEventListener('change', syncNotasField);
  $('fInstagram').addEventListener('change', checkInstagram);
  $('fWaiver').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); applyWaiver(); } });
  initPaymentReturn();
  initCalendarButtons();
}

/** Textos que dependen de los Ajustes: anticipo y horario del pie de página */
function renderStudioTexts() {
  document.querySelectorAll('.js-deposit').forEach(n => { n.textContent = depositText(); });

  const NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const order = [1, 2, 3, 4, 5, 6, 0];
  const { workDays, blocks } = state.settings;
  const open = order.filter(d => workDays.includes(d));
  const closed = order.filter(d => !workDays.includes(d));
  const first = order.indexOf(open[0]), last = order.indexOf(open[open.length - 1]);
  const contiguous = open.length > 0 && last - first + 1 === open.length;
  const days = !open.length ? 'Cerrado'
    : contiguous && open.length > 1 ? `${NAMES[open[0]]} – ${NAMES[open[open.length - 1]]}`
      : open.map(d => NAMES[d]).join(', ');
  const bl = sortedBlocks(blocks);
  const hours = bl.length ? `${fmt12(bl[0].start)} – ${fmt12(bl[bl.length - 1].end)}` : '';

  const footer = clear($('footerHours'));
  footer.append(days, el('br'), hours);
  if (closed.length) {
    const txt = closed.map(d => NAMES[d].toLowerCase().replace(/o$/, 'os')).join(', '); // "lunes" ya es plural; "sábado" → "sábados"
    footer.append(el('br'), el('span', { className: 'footer-closed', text: txt.charAt(0).toUpperCase() + txt.slice(1) + ' cerrado' }));
  }
}

/** "+ Reservar otra cita": deja todo como al inicio */
function resetAll() {
  Object.assign(state, { selDate: null, selSlot: null, selMani: null, booking: {}, paymentDone: false });
  resetUploads();
  resetReferences();
  resetWaiver();
  resetClientForm();
  resetPayment();
  $('btnToStep2').hidden = true;
  $('slotSelectedMsg').textContent = '';
  $('maniSelIndicator').textContent = '';
  $('maniGlobalErr').classList.remove('show');
  document.querySelectorAll('.field-error').forEach(n => n.classList.remove('show'));
  document.querySelectorAll('.error-field').forEach(n => n.classList.remove('error-field'));
  $('payGlobalErr').classList.remove('show');
  loadSavedData(); // si guardó sus datos, la siguiente reserva ya viene llena
  highlightManiCards(null);
  goStep(1);
  renderCal();
}

/**
 * Imágenes de Chucky en el flujo de reserva:
 *  - [data-knife] (textos fijos del HTML) → ícono del cuchillo.
 *  - Paso 5: si Completed.png aún no está en assets/img, se vuelve al círculo con ✓.
 */
function initChuckyIcons() {
  document.querySelectorAll('[data-knife]').forEach(n => n.replaceWith(knifeIcon()));
  const like = $('successLike');
  const fallback = () => like.replaceWith(el('div', { className: 'success-circle', text: '✓' }));
  if (like.complete && like.naturalWidth === 0) fallback();
  else like.addEventListener('error', fallback, { once: true });
}

async function initBooking() {
  let data;
  try {
    data = await StudioAPI.getStudio();
    applyStudioData(data);
  } catch (e) {
    console.error(e);
    $('panel1').prepend(el('div', { className: 'global-err show', text: 'No pudimos cargar la agenda del estudio. Recarga la página o escríbenos por WhatsApp.' }));
    return;
  }
  // Cards de Servicios y Políticas (las edita Pamela en la app). Los carruseles se
  // preparan DESPUÉS de crear las cards, porque necesitan medirlas.
  renderContact(state.contact);
  renderIntro(data.landing && data.landing.intro, depositText());
  renderLanding(data.landing, depositText());
  initStudioVideo(data.landing && data.landing.videos);
  initCarousels();
  populateServices();
  renderStudioTexts();
  renderCal();
  initManiCarousel();
  loadSavedData();
  if (await resumePayment()) return; // regresa de Mercado Pago
  await openSlotFromLink(); // enlace de "se liberó un espacio"
}

initStickyHeader();
initScrollHint();
initReveal();
initHideOnError();
initChucky();
initHeroVideo();
initActions();
initChuckyIcons();
initBooking();
