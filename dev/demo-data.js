/**
 * dev/demo-data.js — CONFIGURACIÓN INICIAL del estudio mientras no exista el servidor.
 *
 *   settings → bloques, días, servicios y anticipo reales (Estudio → Ajustes en la app)
 *   landing  → textos de Servicios y Políticas (Estudio → Página web en la app)
 *   artists  → solo Pamela, la dueña, con su card animada
 *   demoBusy, demoWaivers → VACÍOS: el estudio arranca sin citas ni códigos.
 *
 * Las demás artistas se darán de alta desde la app (Estudio → Equipo) y las citas llegarán de las
 * reservas reales. Aquí NO van datos privados (teléfonos, correos, clientas): este archivo lo puede leer cualquiera.
 * Esta carpeta se borra cuando la web use el servidor (js/config.js → apiUrl).
 */
const DEMO_DATA = {
  // Igual que Estudio → Ajustes en la app
  settings: {
    workDays: [1, 2, 3, 4, 5, 6],            // 0 = domingo … 6 = sábado
    blocks: [                                 // cada bloque admite UNA cita por artista
      { id: 'blk1', start: '10:00', end: '13:00' },
      { id: 'blk2', start: '13:00', end: '15:00' },
      { id: 'blk3', start: '17:00', end: '20:00' }
    ],
    services: [
      { id: 's1', name: 'Gel (Semi) Permanente',   price: 380, durationMinutes: 60,  description: 'Diseño/color sobre uña natural' },
      { id: 's2', name: 'Rubber Balance',          price: 450, durationMinutes: 60,  description: 'Base protectora con acabado de gel' },
      { id: 's3', name: 'Extensión Acrílica',      price: 650, durationMinutes: 90,  description: 'Alargamiento de uña natural' },
      { id: 's4', name: 'Gel + Extensión',         price: 750, durationMinutes: 120, description: 'Combo gel sobre extensión acrílica' },
      { id: 's5', name: 'Retiro',                  price: 150, durationMinutes: 30,  description: 'Eliminación de cualquier material aplicado' },
      { id: 's6', name: 'Retiro + Servicio Nuevo', price: 450, durationMinutes: 90,  description: 'Retiro e inmediata aplicación' }
    ],
    depositAmount: 100
  },

  // Contacto público del estudio. Un cambio aquí se ve en la portada, el pie de página, el PDF y el calendario
  contact: {
    phone: '2298602148',                      // el mismo para llamadas y WhatsApp
    instagram: '@chuckyscharm.nails',
    tiktok: '@chuckyscharm_nails',
    address: 'Av. Clavería 180-2nd, Clavería, Azcapotzalco, 02080 Ciudad de México, CDMX'
  },

  // Forma de cada artista (la mandará el servidor):
  //   { id, name, photoUrl?, specialties: [], animation?: { webm, mp4 } }
  // Pamela es la dueña y su card es la definitiva. Las demás artistas se darán de alta desde la app.
  artists: [
    { id: 'u1', name: 'Pamela León', photoUrl: 'assets/img/Pamela_Leon_card.png', specialties: ['Gel semipermanente', 'Nail art', 'Diseño 3D'],
      animation: { webm: 'assets/video/Pamela_Leon.webm', mp4: 'assets/video/Pamela_Leon.mp4' } }
  ],

  // Bloques ocupados y códigos sin cobro: vacíos
  demoBusy: [],
  demoWaivers: [],

  // Cards de la portada que Pamela edita en la app (Estudio → Página web).
  // El orden de cada lista es el orden en la web; visible:false = guardada pero oculta.
  // En políticas, {anticipo} se cambia por el anticipo actual.
  // videos: los que Pamela sube en la app. Sin videos, la tarjeta no aparece.
  // intro: título y texto de la segunda sección (junto al video).
  landing: {
    intro: { title: '¿Lista para\nlucir increíble?', text: 'Reserva en minutos · Anticipo {anticipo} confirma tu lugar' },
    videos: null, // { horizontal, vertical }: los sube Pamela desde la app
    services: [
      { id: 'lc-s1', title: 'GEL (SEMI) PERMANENTE', text: 'Diseño/Color en Gel sobre uñita natural. Duración de 2 a 3 semanas.', visible: true },
      { id: 'lc-s2', title: 'RUBBER BALANCE', text: 'Base protectora de alto impacto con acabado gel. Fortalece y protege la uña natural.', visible: true },
      { id: 'lc-s3', title: 'EXTENSIÓN ACRÍLICA', text: 'Técnica en la cual se alarga la uñita natural. Duración de 3 a 4 semanas.', visible: true },
      { id: 'lc-s4', title: 'RETIRO', text: 'Proceso de eliminación de cualquier material aplicado en las uñitas de forma segura.', visible: true }
    ],
    policies: [
      { id: 'lc-p1', title: 'Cancelaciones', text: 'Cancela o reprograma hasta 24 horas antes sin penalización. Con menos de 24 hrs el anticipo no es reembolsable — ese tiempo estaba reservado solo para ti.', visible: true },
      { id: 'lc-p2', title: 'Anticipos', text: 'El anticipo de {anticipo} confirma tu cita. Sin él el espacio sigue disponible para otras clientas. Se descuenta del total el día del servicio.', visible: true },
      { id: 'lc-p3', title: 'Puntualidad', text: 'Tolerancia máxima de 15 minutos. Pasado ese tiempo la cita puede cancelarse sin reembolso. Si llegas tarde el diseño podría simplificarse para no afectar la siguiente cita.', visible: true }
    ]
  }
};

export default DEMO_DATA;
