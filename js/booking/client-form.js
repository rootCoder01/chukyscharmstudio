/**
 * client-form.js — Paso 3 (parte de abajo): datos de la clienta, servicio y notas.
 */
import { state } from './state.js';
import { goStep, renderSummary } from './steps.js';
import { renderWaiverState } from './waiver.js';
import { $, el } from '../utils/dom.js';
import { fmtMoney } from '../utils/format.js';
import { normalizeInstagram, phoneDigits, phoneError, setFieldErr } from '../utils/validation.js';

const SAVED_CLIENT_KEY = 'ccs_datos_clienta';

/** Llena el selector de servicios con los de Ajustes (+ "Otro" al final) */
export function populateServices() {
  const sel = $('fServicio');
  const otro = sel.querySelector('option[value="otro"]');
  sel.querySelectorAll('option[data-dynamic]').forEach(o => o.remove());
  state.settings.services.forEach(sv => {
    const label = `${sv.name}${sv.description ? ' — ' + sv.description : ''} · ${fmtMoney(sv.price)}`;
    sel.insertBefore(el('option', { text: label, attrs: { value: sv.id }, dataset: { dynamic: '1' } }), otro);
  });
}

/** Con "Otro" se invita a describir el servicio en las notas (no es obligatorio) */
export function syncNotasField() {
  const otro = $('fServicio').value === 'otro';
  $('lblNotas').textContent = otro ? 'Describe el servicio que deseas (Recomendado)' : 'Notas para la manicurista (Opcional)';
  $('fNotas').placeholder = otro ? 'Ej: Pedicure, reparación de una uña, diseño especial...' : 'Describe el diseño que deseas, longitud, acabado...';
}

/**
 * "Guardar mis datos": nombre, apellido, celular e Instagram en este navegador,
 * SOLO si la clienta marca la casilla. Nunca se guardan datos de pago ni tokens.
 */
export function loadSavedData() {
  let d = null;
  try { const raw = localStorage.getItem(SAVED_CLIENT_KEY); if (raw) d = JSON.parse(raw); } catch (e) { d = null; }
  if (!d || typeof d !== 'object') return;
  $('fNombre').value = String(d.nombre || '');
  $('fApellido').value = String(d.apellido || '');
  $('fTel').value = String(d.tel || '');
  $('fInstagram').value = String(d.instagram || '');
  const pre = $('fPrefix');
  if (d.prefix && [...pre.options].some(o => o.value === d.prefix)) pre.value = d.prefix;
  $('fGuardar').checked = true;
  $('savedDataNote').classList.add('show');
}

function persistClientData(nombre, apellido, prefix, tel, instagram) {
  const keep = $('fGuardar').checked;
  try {
    if (keep) localStorage.setItem(SAVED_CLIENT_KEY, JSON.stringify({ nombre, apellido, prefix, tel, instagram }));
    else localStorage.removeItem(SAVED_CLIENT_KEY);
  } catch (e) { /* almacenamiento no disponible (modo incógnito) */ }
}

export function forgetSavedData() {
  try { localStorage.removeItem(SAVED_CLIENT_KEY); } catch (e) { /* nada que borrar */ }
  ['fNombre', 'fApellido', 'fTel', 'fInstagram'].forEach(id => { $(id).value = ''; });
  $('fPrefix').value = '+52';
  $('fGuardar').checked = false;
  $('savedDataNote').classList.remove('show');
}

/** Instagram es opcional: si no se reconoce solo se avisa, NUNCA impide continuar */
export function checkInstagram() {
  setFieldErr('fInstagram', 'errInstagram', normalizeInstagram($('fInstagram').value) === null);
}

/** Lleva la pantalla al primer dato que falta, para que se vea qué corregir */
function goToProblem(id) {
  const n = $(id);
  n.scrollIntoView({ behavior: 'smooth', block: 'center' });
  if (n.matches('input,select')) n.focus({ preventScroll: true });
}

/**
 * Paso 3 → 4. Solo son obligatorios: horario, nombre, apellido, celular y tipo de servicio.
 * Instagram, notas e imágenes son opcionales y no detienen el avance.
 */
export function submitClientForm() {
  const nombre = $('fNombre').value.trim();
  const apellido = $('fApellido').value.trim();
  const prefix = $('fPrefix').value;
  const telError = phoneError($('fTel').value, prefix);
  const tel = phoneDigits($('fTel').value, prefix);
  const instagram = normalizeInstagram($('fInstagram').value) || ''; // si no se reconoce, se continúa sin él
  const servicio = $('fServicio').value;
  const gErr = $('formGlobalErr');
  const fail = (msg, id) => { gErr.textContent = msg; gErr.classList.add('show'); goToProblem(id); };

  if (!state.selSlot) return fail('Te falta elegir un horario (arriba, en esta misma página).', 'slotsGrid');
  let ok = true;
  setFieldErr('fNombre', 'errNombre', !nombre); if (!nombre) ok = false;
  setFieldErr('fApellido', 'errApellido', !apellido); if (!apellido) ok = false;
  // Celular: SIEMPRE obligatorio. Es el único medio para confirmar la cita.
  if (telError) $('errTel').textContent = telError;
  setFieldErr('fTel', 'errTel', !!telError); if (telError) ok = false;
  setFieldErr('fServicio', 'errServicio', !servicio); if (!servicio) ok = false;
  if (!ok) {
    const missing = [[!nombre, 'fNombre'], [!apellido, 'fApellido'], [telError, 'fTel'], [!servicio, 'fServicio']].find(([bad]) => bad);
    return fail('Por favor corrige los campos marcados.', missing[1]);
  }
  if (!state.selDate || !state.selSlot) return fail('La fecha y horario ya no están disponibles. Regresa al paso 1.', 'slotsGrid');
  gErr.classList.remove('show');

  persistClientData(nombre, apellido, prefix, tel, instagram);
  Object.assign(state.booking, {
    nombre, apellido, instagram,
    tel: prefix + ' ' + tel,
    notas: $('fNotas').value,
    avisos: $('fAvisos').checked, // permiso para el WhatsApp de "se liberó un espacio"
    slot: state.selSlot,
    servicio,
    servicioLabel: state.serviceLabels[servicio] || servicio
  });
  renderWaiverState();
  renderSummary('citaSummary4P', [
    ['Servicio', state.booking.servicioLabel],
    ['Clienta', `${nombre} ${apellido}`],
    ['Teléfono', state.booking.tel],
    ...(instagram ? [['Instagram', instagram]] : [])
  ]);
  goStep(4);
}

/** Vuelve a llenar el paso 3 con lo que ya había escrito (al regresar de pagar) */
export function fillClientForm(d) {
  const [prefix, ...tel] = d.tel.split(' ');
  $('fNombre').value = d.nombre;
  $('fApellido').value = d.apellido;
  $('fPrefix').value = prefix;
  $('fTel').value = tel.join(' ');
  $('fInstagram').value = d.instagram;
  $('fNotas').value = d.notas;
  $('fAvisos').checked = !!d.avisos;
  $('fServicio').value = d.servicio;
  syncNotasField();
}

export function resetClientForm() {
  ['fNombre', 'fApellido', 'fTel', 'fInstagram', 'fNotas'].forEach(id => { $(id).value = ''; });
  $('fServicio').value = '';
  syncNotasField();
  $('fGuardar').checked = false;
  $('fAvisos').checked = false; // el permiso se pide en cada reserva, nunca viene marcado
  $('savedDataNote').classList.remove('show');
  $('formGlobalErr').classList.remove('show');
}
