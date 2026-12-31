/**
 * studio-api.js — ÚNICA puerta de entrada a los datos del estudio.
 *
 * ─ MODO DEMO (CONFIG.apiUrl vacío): usa dev/demo-data.js. Las reservas y los
 *   códigos usados se recuerdan solo en este navegador (localStorage).
 * ─ MODO NUBE (CONFIG.apiUrl con dirección): llama al servidor. El servidor valida
 *   códigos y disponibilidad, guarda la cita y avisa a la artista en la app.
 *
 * El resto de la página nunca sabe de dónde vienen los datos: solo llama estas funciones.
 *
 * Contrato del servidor (endpoints públicos, sin datos de otras clientas):
 *   GET  /public/studio                          → { settings, contact, artists, landing }
 *        landing = { services: [{ id, title, text }], policies: [...] } (solo las visibles, en orden)
 *   GET  /public/availability?artistId=&from=&to= → { busy: [{ date:'YYYY-MM-DD', blockId }] }
 *   POST /public/payment-waivers/validate         { code, phone } → { valid, reason?, binding? }
 *        binding 'client' → el servidor exige que el celular coincida (y limita intentos)
 *        binding 'open'   → no revisa datos; solo que exista y no se haya usado
 *   POST /public/bookings                         { …, client: { firstName, lastName, phone, instagram? }, waiverCode? } → { folio, imageToken, calendarUrl? }, o { imageToken, payment: { token, checkoutUrl, expiresAt } } si falta pagar
 *        phone es OBLIGATORIO (el servidor lo vuelve a validar); instagram es opcional.
 *        422 { error: 'WAIVER_used' | 'WAIVER_not_found' | 'WAIVER_other_client' } · 409 SLOT_TAKEN · 503 PAYMENTS_UNAVAILABLE
 *   GET  /public/payments/{token}                → { status, checkoutUrl?, expiresAt?, booking? } · POST …/cancel libera el horario
 *        status: pending | inReview | confirmed | late | declined | expired | cancelled. booking solo si confirmed.
 *   POST /public/bookings/{imageToken}/images     (archivo, campo "file") → 204. Una imagen por petición, durante la primera hora.
 *   GET  /public/proposals/{token} · POST …/choose { start } · POST …/decline   → horarios propuestos a una clienta
 *        calendarUrl = enlace https al .ics de la cita, con un token imposible de adivinar.
 */
import { CONFIG } from '../config.js';
import { isoDate, sortedBlocks } from '../utils/format.js';

const base = String(CONFIG.apiUrl || '').replace(/\/+$/, '');
const demo = !base;
const LS_BOOKINGS = 'ccs_demo_bookings';
const LS_USED = 'ccs_demo_used_waivers';

let demoData = null;
/** Carga los datos de prueba solo si hacen falta (import dinámico) */
async function getDemo() {
  if (!demoData) demoData = (await import('../../dev/demo-data.js')).default;
  return demoData;
}

const lsGet = k => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { return []; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* almacenamiento no disponible */ } };
const digits = v => String(v || '').replace(/\D/g, '').slice(-10);

async function http(path, opts = {}) {
  // Con archivos, el navegador escribe solo el Content-Type (lleva el separador)
  const hasFile = opts.body instanceof FormData;
  const res = await fetch(base + path, {
    ...opts,
    credentials: 'omit', // la web pública no usa cookies de sesión
    headers: hasFile ? {} : { 'Content-Type': 'application/json' }
  });
  if (!res.ok) {
    // El servidor explica el motivo en { error: 'CÓDIGO' }
    const body = await res.json().catch(() => null);
    throw new Error(res.status === 429 ? 'TOO_MANY_ATTEMPTS' : (body && body.error) || 'HTTP_' + res.status);
  }
  return res.status === 204 ? null : res.json();
}

/** Sin cuerpo = consultar; con cuerpo = responder */
async function proposal(token, action = '', body) {
  if (demo) throw new Error('NOT_FOUND');
  return http(`/public/proposals/${encodeURIComponent(token)}${action}`, body ? { method: 'POST', body: JSON.stringify(body) } : {});
}

function demoBusy(D, artistId) {
  const blocks = sortedBlocks(D.settings.blocks);
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const seeded = (D.demoBusy || []).filter(b => b.artistId === artistId).map(b => {
    const day = new Date(t); day.setDate(day.getDate() + b.dayOffset);
    while (!D.settings.workDays.includes(day.getDay())) day.setDate(day.getDate() + 1); // igual que la app
    const blk = blocks[b.block];
    return blk ? { date: isoDate(day), blockId: blk.id } : null;
  }).filter(Boolean);
  const booked = lsGet(LS_BOOKINGS).filter(b => b.artistId === artistId).map(b => ({ date: b.date, blockId: b.blockId }));
  return seeded.concat(booked);
}

function demoValidate(D, code, phone) {
  const w = (D.demoWaivers || []).find(x => x.code === code);
  if (!w) return { valid: false, reason: 'not_found' };
  if (lsGet(LS_USED).includes(code)) return { valid: false, reason: 'used' };
  // Independiente: no depende de ningún dato de la clienta.
  if (w.binding === 'open') return { valid: true, binding: 'open' };
  // Ligado: debe coincidir el celular (últimos 10 dígitos).
  const samePhone = !!w.phone && !!phone && digits(w.phone) === digits(phone);
  if (!samePhone) return { valid: false, reason: 'other_client' };
  return { valid: true, binding: 'client' };
}

export const StudioAPI = Object.freeze({
  isDemo: demo,

  /** Ajustes + artistas activas */
  async getStudio() {
    if (!demo) return http('/public/studio');
    const D = await getDemo();
    // El servidor real solo manda las cards visibles; aquí se imita ese filtro.
    const visibleOnly = list => (list || []).filter(c => c.visible !== false);
    const landing = D.landing ? { services: visibleOnly(D.landing.services), policies: visibleOnly(D.landing.policies), videos: D.landing.videos || null, intro: D.landing.intro || null } : null;
    return { settings: D.settings, contact: D.contact, artists: D.artists, landing };
  },

  /** Bloques ocupados de una artista entre dos fechas → [{ date:'YYYY-MM-DD', blockId }] */
  async getBusy(artistId, from, to) {
    if (!demo) {
      const q = new URLSearchParams({ artistId, from: isoDate(from), to: isoDate(to) });
      const r = await http(`/public/availability?${q}`);
      return r.busy || [];
    }
    return demoBusy(await getDemo(), artistId);
  },

  /** Revisa un código sin cobro para esta clienta (sin gastarlo) */
  async validateWaiver(code, phone) {
    if (!demo) return http('/public/payment-waivers/validate', { method: 'POST', body: JSON.stringify({ code, phone }) });
    return demoValidate(await getDemo(), code, phone);
  },

  /** Crea la cita. Si trae waiverCode, el código se gasta en este momento (un solo uso). */
  async createBooking(payload) {
    if (!demo) return http('/public/bookings', { method: 'POST', body: JSON.stringify(payload) });
    const D = await getDemo();
    if (payload.waiverCode) {
      const v = demoValidate(D, payload.waiverCode, payload.client.phone);
      if (!v.valid) throw new Error('WAIVER_' + v.reason);
      lsSet(LS_USED, lsGet(LS_USED).concat(payload.waiverCode));
    }
    const all = lsGet(LS_BOOKINGS);
    if (all.some(b => b.artistId === payload.artistId && b.date === payload.date && b.blockId === payload.blockId)) throw new Error('SLOT_TAKEN');
    lsSet(LS_BOOKINGS, all.concat({ artistId: payload.artistId, date: payload.date, blockId: payload.blockId }));
    // Folio con números aleatorios criptográficos (no adivinables)
    const rnd = crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().padStart(6, '0').slice(-6);
    return { folio: 'CCS-' + rnd };
  },

  /** ¿Ya se pagó? Lo responde el servidor después de preguntarle a Mercado Pago */
  async getPayment(token) { return http(`/public/payments/${encodeURIComponent(token)}`); },
  async cancelPayment(token) { return http(`/public/payments/${encodeURIComponent(token)}/cancel`, { method: 'POST' }); },

  /**
   * Horarios propuestos a una clienta (enlace que recibe por WhatsApp; ver js/proposal.js)
   * → { status: open | chosen | declined | expired | cancelled | …, clientName, service, artistName, appointment: { start, end }, options: [{ start, end }], expiresAt }
   */
  async getProposal(token) { return proposal(token); },
  async chooseProposal(token, start) { return proposal(token, '/choose', { start }); },
  async declineProposal(token) { return proposal(token, '/decline', {}); },

  /** Envía UNA imagen de referencia de la cita recién creada. En modo demo no hay a dónde enviarla. */
  async addReferenceImage(imageToken, file) {
    if (demo) return;
    const body = new FormData();
    body.append('file', file);
    await http(`/public/bookings/${encodeURIComponent(imageToken)}/images`, { method: 'POST', body });
  }
});
