# Chucky's Charm Studio — Web de reservas

Página de reservas para clientas: elegir manicurista, fecha en su calendario, horario, datos y anticipo
(o código sin cobro).

## Cómo probarla en tu computadora

Los archivos de JavaScript son módulos (`import`/`export`), así que **no funcionan con doble clic**
sobre `index.html`. Hace falta un servidor local:

- VS Code → extensión **Live Server** → clic derecho en `index.html` → *Open with Live Server*.
  La página trae una política de seguridad (CSP) que bloquea el script de recarga automática de
  Live Server: verás un aviso en la consola y tendrás que recargar con F5 después de guardar.
- O en una terminal dentro de esta carpeta: `npx serve .`

En tu computadora (`localhost`) la página usa el **backend local**: enciéndelo antes (`http://localhost:8080`). Para verla sin
backend, agrega `?demo` a la dirección. La página publicada sigue en modo demo hasta que el backend esté en la nube
(`CLOUD_API` en `js/config.js`).

## Estructura

| Carpeta | Contenido |
| --- | --- |
| `index.html` | Solo estructura: sin estilos ni código dentro |
| `css/` | `base` (variables, campos, botones) · `layout` (encabezado, pie) · `landing` (portada) · `booking` (reservas) |
| `js/main.js` | Arranque: conecta los botones y carga los datos |
| `js/config.js` | Dirección del servidor: local en tu computadora, `CLOUD_API` al publicar |
| `propuesta.html`, `js/proposal.js` | Página donde una clienta elige entre los horarios que le propusieron |
| `js/api/` | `StudioAPI`, la única puerta a los datos |
| `js/booking/` | Un archivo por paso del flujo de reserva |
| `js/landing/` | Efectos de la portada |
| `js/utils/` | `dom.js` (escribir en pantalla de forma segura), formatos y validaciones |
| `assets/` | Imágenes, video, tipografías y jsPDF descargados |
| `dev/` | Configuración inicial (solo la card de Pamela; sin citas ni códigos). **No se publica** cuando la web use el servidor |
| `staticwebapp.config.json` | Encabezados de seguridad para Azure Static Web Apps |

## Reglas

1. Nada de `onclick="..."` ni `style="..."` en el HTML: los botones usan `data-action` y los estilos, clases.
2. Datos de personas o del servidor siempre con `textContent` (o `el()` de `utils/dom.js`), nunca con `innerHTML`.
3. Ningún secreto en estos archivos: cualquiera los puede leer.
4. Bibliotecas y tipografías en `assets/`, no desde otros sitios.

## Códigos sin cobro (prueba)

Los genera Pamela en la app (Estudio → Cortesías). Todos son únicos y de **un solo uso**.

| Tipo | Formato | Cuándo sirve |
| --- | --- | --- |
| Ligado a una clienta | `CHK-XXXX` | Solo si en el paso 3 escribe el **mismo celular** |
| Independiente | `CHK-XXXX-XXXX` | Para cualquier persona; no revisa ningún dato (ej. sorteos) |

No hay códigos de prueba: los reales los creará el servidor.

## Datos de la clienta (paso 3)

- **Celular: obligatorio** (10 dígitos en México). Sin él no se avanza al pago. El servidor debe repetir la validación.
- Obligatorios: horario, nombre, apellido, celular y tipo de servicio. Notas e imágenes nunca detienen el avance.
- **Instagram: opcional.** Si no se reconoce el usuario se avisa, pero se puede continuar sin él. Acepta `usuario`, `@usuario` o el enlace del perfil y siempre se guarda como `@usuario`.
- Ya no se pide correo: la confirmación va por WhatsApp.

## Anticipo con Mercado Pago (paso 4)

La página **no pide datos de tarjeta**. `payment.js` pide al servidor apartar el horario 15 minutos y abre la página de Mercado Pago;
`payment-return.js` atiende el regreso: pregunta al servidor cada 3 segundos hasta que confirme, se rechace o se acabe el tiempo. Lo que
Mercado Pago agrega a la dirección (`status=approved`…) se ignora, porque cualquiera lo puede escribir. Mientras paga, su reserva se
recuerda en `sessionStorage` (`pending-payment.js`), solo en esa pestaña. No se acepta OXXO.

## Imágenes de referencia

`js/booking/references.js`. Con pago se envían antes de abrir Mercado Pago (al cambiar de página se perderían); con código sin cobro, después
de confirmar. Si alguna falla, la cita sigue adelante y se avisa.

## Horarios propuestos

`/propuesta.html#SECRETO`. El personal comparte el enlace desde la cita, en la app. El secreto va después de `#` para que el navegador no lo
mande al hosting. Vence en 24 horas y muestra si la cita ya se confirmó, se rechazó o se canceló. No funciona en modo demo.

## Enlace a un horario exacto

`js/booking/slot-link.js`. Lo usa el WhatsApp de "se liberó un espacio":
`/?artista=u1&fecha=2027-01-07&bloque=blk3`. Si sigue libre, abre el paso 3 con todo elegido; si ya se ocupó, abre el
calendario de esa manicurista con un aviso. El enlace no aparta el horario: lo gana quien primero paga el anticipo.

## Avisos de espacios liberados (paso 3)

La casilla "Avísame si se libera un espacio" nunca viene marcada. Se envía al servidor como `notifyOpenings` al reservar;
solo a quienes la marcaron se les puede mandar el WhatsApp con el enlace al horario.

## Contacto y textos de la portada

`js/landing/contact.js`. Teléfono, Instagram, TikTok y dirección llegan en `contact`; título y texto de la segunda sección, en
`landing.intro`. Un solo dato llena la portada, el pie de página, WhatsApp, el PDF y el calendario; el mapa se arma con la
dirección. Un dato vacío oculta su ícono. El horario del pie de página sale de los días y bloques de Ajustes.

## Video de la portada

`js/landing/studio-video.js`. Lo sube Pamela desde la app y llega en `landing.videos`:
`{ horizontal?, vertical? }`, cada uno `{ url, posterUrl?, width?, height? }`. Con los dos, el vertical se ve en pantallas
verticales (celular) y el horizontal en las demás; con uno solo, se ve en todas. La tarjeta toma sola la forma del video y
sin video no se muestra. En modo local se prueba poniendo la ruta de un MP4 en `landing.videos` de `dev/demo-data.js`.
Si los videos se guardan en otro dominio, hay que agregarlo a `media-src` (y a `img-src` por la portada) en la CSP.

## Agregar la cita al calendario (paso 5)

`js/booking/add-to-calendar.js`. En iPhone/Mac abre un archivo `.ics`; en Android y computadora, Google Calendar
con el evento lleno. La clienta siempre confirma con un toque: ninguna web puede escribir sola en el calendario.
Si el servidor devuelve `calendarUrl` al reservar, en iPhone se usa ese enlace.

## Imágenes de Chucky en la reserva

- `assets/img/Chuckys_Knife.png` → ícono cada vez que se elige algo (artista, horario).
- `assets/img/Completed.png` → paso 5, imagen fija (se ve mientras carga el video, si falla o con "reducir movimiento").
- `assets/video/Completed.webm` y `Completed.mp4` → paso 5, Chucky animado en loop ida y vuelta
  (WebM con transparencia para Chrome/Android; MP4 color + máscara para iPhone/Safari, igual que Chucky_Runner).
- `assets/video/Pamela_Leon.webm` y `Pamela_Leon.mp4` → frente animado de la card de Pamela (mismo método);
  `assets/img/Pamela_Leon_card.png` es su imagen fija con fondo transparente. Se configura en `animation` de cada
  artista (vendrá del servidor). La lógica común está en `js/utils/alpha-video.js`.

Si todavía no están, la página usa ✓ y el círculo verde para que nunca se vea una imagen rota.
