/**
 * config.js — Configuración de la web.
 *
 * apiUrl:
 *   En tu computadora (localhost) → el backend que corre ahí mismo, en el puerto 8080.
 *   En la web que muestra el propio backend (puerto 8080, para probar desde el celular) → ese mismo backend.
 *   En la página publicada        → '' = MODO DEMO, con dev/demo-data.js, hasta que el backend esté en la nube.
 *
 * Al publicar el backend (fase 6):
 *   1. Escribe su dirección en CLOUD_API ('https://…').
 *   2. Agrégala a "connect-src", "img-src" y "media-src" de la CSP (index.html y staticwebapp.config.json).
 *   3. En el servidor, pon la dirección de esta web en ALLOWED_ORIGINS.
 *   4. Borra la carpeta dev/ antes de publicar.
 *
 * Aquí NUNCA van secretos (contraseñas, llaves privadas): este archivo lo puede leer cualquiera.
 */
const CLOUD_API = '';
const { hostname, port, origin, search } = window.location;
const isThisComputer = ['localhost', '127.0.0.1'].includes(hostname);

function apiUrl() {
  if (port === '8080') return origin;
  // Agrega ?demo a la dirección para ver el modo demo en tu computadora, sin backend.
  return isThisComputer && !new URLSearchParams(search).has('demo') ? 'http://localhost:8080' : CLOUD_API;
}

export const CONFIG = Object.freeze({
  apiUrl: apiUrl(),
  // El servidor aún no envía WhatsApp (fase 5). Mientras sea false, la página no dice que lo mandó.
  sendsWhatsapp: false
});
