/**
 * validation.js — Validaciones de formulario.
 * OJO: validar en la página es para COMODIDAD de la clienta (le avisa al momento).
 * No protege nada: el servidor debe repetir estas mismas validaciones.
 */
import { $ } from './dom.js';

/**
 * Celular (OBLIGATORIO). Cuenta DÍGITOS, no caracteres: "55 1234 5678" son 10.
 * México y EE. UU. usan exactamente 10; otros países, de 8 a 12.
 * Regresa el mensaje de error, o '' si está bien.
 */
export function phoneError(v, prefix = '+52') {
  const text = String(v).trim();
  if (!text) return 'Ingresa tu número de celular: es obligatorio para confirmar tu cita.';
  const n = phoneDigits(text, prefix).length;
  if (/[^\d\s\-().+]/.test(text)) return 'El celular solo lleva números.';
  if (prefix === '+52' || prefix === '+1') return n === 10 ? '' : 'El celular debe tener 10 dígitos (ej: 55 1234 5678).';
  return n >= 8 && n <= 12 ? '' : 'Ingresa un celular válido (8 a 12 dígitos).';
}

/** Solo dígitos; si pegó el número con la lada incluida ("+52 55…"), se la quita */
export function phoneDigits(v, prefix = '+52') {
  const d = String(v).replace(/\D/g, '');
  const code = prefix.slice(1);
  return (code === '52' || code === '1') && d.length === 10 + code.length && d.startsWith(code) ? d.slice(code.length) : d;
}

/**
 * Instagram (OPCIONAL). Acepta "usuario", "@usuario" o el enlace del perfil.
 * Regresa '@usuario', '' si lo dejó vacío, o null si no es un usuario válido.
 */
export function normalizeInstagram(v) {
  const user = String(v).trim()
    .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '')
    .replace(/[/?#].*$/, '')
    .replace(/^@/, '');
  if (!user) return String(v).trim() ? null : '';
  return /^[a-z0-9._]{1,30}$/i.test(user) ? '@' + user : null;
}

/** Marca o desmarca un campo con error y muestra su mensaje */
export function setFieldErr(inputId, errId, show) {
  const inp = $(inputId);
  const err = $(errId);
  if (inp) inp.classList.toggle('error-field', show);
  if (err) err.classList.toggle('show', show);
}
