/**
 * contact.js — Datos de contacto y textos de la portada que Pamela edita en la app.
 *
 * Llegan en GET /public/studio:
 *   contact       → { phone, instagram?, tiktok?, address }
 *   landing.intro → { title, text }   (segunda sección, junto al video)
 *
 * UN solo dato llena todos los lugares donde aparece: portada, pie de página, WhatsApp,
 * comprobante PDF y calendario. El mapa se arma con la dirección, así nunca se contradicen.
 *
 * En el HTML:  data-contact="phone"            → enlace; se oculta si Pamela dejó vacío ese dato
 *              data-contact-text="address"      → texto que se reemplaza
 * Lo que está escrito en el HTML solo se ve mientras cargan los datos.
 */
import { $ } from '../utils/dom.js';

/** "@usuario" → "usuario"; solo letras, números, punto y guion bajo (no puede colarse un enlace) */
const handle = v => { const u = String(v || '').trim().replace(/^@/, ''); return /^[a-z0-9._]{1,30}$/i.test(u) ? u : ''; };
/** Teléfono de México → 10 dígitos, o '' si no lo es */
const phone10 = v => { const d = String(v || '').replace(/\D/g, '').slice(-10); return d.length === 10 ? d : ''; };

/** Deja los datos listos para usarse en toda la página */
export function normalizeContact(raw) {
  const c = raw || {};
  const phone = phone10(c.phone), instagram = handle(c.instagram), tiktok = handle(c.tiktok), address = String(c.address || '').trim();
  return {
    address,
    phoneText: phone && `(+52) ${phone}`,
    instagramText: instagram && '@' + instagram,
    tiktokText: tiktok && '@' + tiktok,
    links: {
      phone: phone && `tel:+52${phone}`,
      whatsapp: phone && `https://wa.me/52${phone}`,
      instagram: instagram && `https://www.instagram.com/${instagram}`,
      tiktok: tiktok && `https://www.tiktok.com/@${tiktok}`,
      map: address && `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
    }
  };
}

export function renderContact(contact) {
  const texts = { phone: contact.phoneText, instagram: contact.instagramText, tiktok: contact.tiktokText, address: contact.address };
  const labels = { whatsapp: `WhatsApp ${contact.phoneText}`, instagram: `Instagram ${contact.instagramText}`, tiktok: `TikTok ${contact.tiktokText}`, map: `Ubicación: ${contact.address}` };
  document.querySelectorAll('[data-contact]').forEach(link => {
    const key = link.dataset.contact;
    link.hidden = !contact.links[key];
    if (link.hidden) return;
    link.href = contact.links[key];
    if (link.hasAttribute('aria-label')) link.setAttribute('aria-label', labels[key]);
  });
  document.querySelectorAll('[data-contact-text]').forEach(n => { n.textContent = texts[n.dataset.contactText]; });
}

/** Título y texto de la segunda sección. {anticipo} se cambia por el anticipo actual; un renglón nuevo se respeta. */
export function renderIntro(intro, depositText) {
  if (!intro) return;
  const fill = v => String(v || '').trim().split('{anticipo}').join(depositText);
  [['introTitle', intro.title], ['introText', intro.text]].forEach(([id, value]) => {
    $(id).textContent = fill(value);
    $(id).hidden = !fill(value);
  });
}
