// Cada área puede incorporar un audio (ruta desde public/) y un decreto aprobado.
const practicaGeneral = 'Lee tu deseo. Elige un pequeño paso que dependa de ti y piensa cuándo podrías darlo.';

export const areas = {
  abundancia: {
    nombre: 'Dinero y abundancia',
    icono: 'M12 2v20m5-15h-7a3 3 0 0 0 0 6h4a3 3 0 0 1 0 6H7',
    tituloPractica: 'Un paso hacia la tranquilidad',
    duracion: '2 min aprox.',
    practica: 'Escribe qué significaría para ti sentirte más tranquila con el dinero. Elige un pequeño paso que puedas dar hoy.'
  },
  amor: {
    nombre: 'Amor y pareja',
    icono: 'M20.8 5a5 5 0 0 0-7.1 0L12 6.7 10.3 5a5 5 0 0 0-7.1 7.1L12 21l8.8-8.9a5 5 0 0 0 0-7.1Z',
    tituloPractica: 'Un gesto de cuidado',
    duracion: '2 min aprox.',
    practica: 'Piensa en cómo te gustaría sentirte en tus relaciones. Elige un gesto de cuidado hacia ti o hacia alguien cercano.'
  },
  salud: {
    nombre: 'Salud y bienestar',
    icono: 'M3 12h4l3-6 4 12 3-6h4',
    tituloPractica: 'Escucha cómo te sientes',
    duracion: '2 min aprox.',
    practica: 'Tómate un momento para notar cómo te sientes. Elige una forma sencilla de cuidarte hoy que encaje con lo que necesitas.'
  },
  exito: {
    nombre: 'Éxito y negocios',
    icono: 'M3 20h18M6 17v-5m6 5V8m6 9V4',
    tituloPractica: 'Empieza por lo pequeño',
    duracion: '5 min',
    practica: 'Define qué sería un avance para ti hoy. Dedica cinco minutos a empezar el paso más pequeño.'
  },
  hogar: { nombre: 'Hogar y bienes materiales', icono: 'm3 11 9-8 9 8M5 10v10h5v-6h4v6h5V10' },
  familia: { nombre: 'Familia y relaciones', icono: 'M10 8a3 3 0 1 0 0 .1M14 13a3 3 0 1 0 0 .1M2 20v-1a5 5 0 0 1 7-5m1 6a5 5 0 0 1 10 0' },
  belleza: { nombre: 'Belleza y confianza', icono: 'M12 3 21 9l-9 12L3 9l9-6ZM3 9h18M12 3 8 9l4 12 4-12-4-6' },
  vitalidad: { nombre: 'Magnetismo y vitalidad', icono: 'm13 2-9 12h7l-1 8 10-12h-7l1-8Z' },
  manifestar: { nombre: 'Dominar el arte de manifestar', icono: 'M12 2c0 6-4 10-10 10 6 0 10 4 10 10 0-6 4-10 10-10-6 0-10-4-10-10Z' },
  otro: { nombre: 'Otro deseo', icono: 'm4 20 1-5L16 4l4 4L9 19l-5 1ZM14 6l4 4' }
};

export { practicaGeneral };
export const meditaciones = [];

const pasos = [
  'Activa tu Poder',
  'Llama a tu Gran Visión',
  'Mueve tu Subconsciente',
  'Acción Alineada',
  'Sintoniza, Sostén y Encarna'
];

// El índice del paso puede repetirse en tantos días como haga falta.
export const dias = [
  [0, 'Vuelve a tu deseo', 'Lee lo que escribiste y pregúntate por qué es importante para ti ahora.'],
  [0, 'Reconoce tus recursos', 'Piensa en algo que ya has superado y en una cualidad que te ayudó entonces.'],
  [1, 'Imagina un día distinto', 'Describe una escena cotidiana que te ayude a imaginar cómo se vería un avance.'],
  [1, 'Aclara lo esencial', 'De esa escena, elige lo que más te importa y exprésalo en una frase.'],
  [2, 'Escucha lo que te dices', 'Observa qué pensamiento aparece cuando lees tu deseo. Puedes anotarlo tal como surge.'],
  [2, 'Ensaya otra frase', 'Escribe una manera más amable y realista de responder a ese pensamiento.'],
  [3, 'Elige un paso pequeño', 'Elige una acción que dependa de ti y que puedas empezar hoy.'],
  [3, 'Hazle espacio', 'Decide cuándo y dónde vas a dar ese paso. Reserva unos minutos.'],
  [4, 'Reconoce lo recorrido', 'Recuerda un cambio que hayas observado en estos días, por pequeño que parezca.'],
  [4, 'Decide cómo seguir', 'Elige una práctica que quieras repetir esta semana y piensa cuándo te vendría bien hacerla.']
].map(([paso, titulo, practica]) => ({ paso: pasos[paso], titulo, practica }));
