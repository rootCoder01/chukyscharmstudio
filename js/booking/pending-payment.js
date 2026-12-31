/**
 * pending-payment.js — Recuerda la reserva mientras la clienta está en la página de Mercado Pago.
 *
 * Se guarda en sessionStorage: solo existe en esa pestaña y se borra al cerrarla. No hay datos de pago,
 * solo lo que ella escribió en el paso 3 y el secreto con el que se consulta SU pago.
 */
import { isoDate } from '../utils/format.js';

const KEY = 'ccs_pago_pendiente';

/** images: { sent, failed } = imágenes de referencia que llegaron y que no */
export function savePending(token, b, images = { sent: 0, failed: 0 }) {
  const data = {
    token, images,
    artistId: b.manicurista.id, date: isoDate(b.date), blockId: b.slot.key,
    client: { nombre: b.nombre, apellido: b.apellido, tel: b.tel, instagram: b.instagram, notas: b.notas, avisos: b.avisos, servicio: b.servicio, servicioLabel: b.servicioLabel }
  };
  try { sessionStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* sin almacenamiento: al regresar se usa el enlace */ }
}

export function readPending() {
  try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
}

export function forgetPending() {
  try { sessionStorage.removeItem(KEY); } catch (e) { /* nada que borrar */ }
}
