// Cada área puede incorporar un audio (ruta desde public/) y un decreto aprobado.
export const areas = {
  abundancia: {
    nombre: 'Dinero y abundancia',
    practica: 'Escribe qué significaría para ti sentirte más tranquila con el dinero. Elige un pequeño paso que puedas dar hoy.'
  },
  amor: {
    nombre: 'Amor',
    practica: 'Piensa en cómo te gustaría sentirte en tus relaciones. Elige un gesto de cuidado hacia ti o hacia alguien cercano.'
  },
  salud: {
    nombre: 'Salud',
    practica: 'Tómate un momento para notar cómo te sientes. Elige una forma sencilla de cuidarte hoy que encaje con lo que necesitas.'
  },
  exito: {
    nombre: 'Éxito',
    practica: 'Define qué sería un avance para ti hoy. Dedica cinco minutos a empezar el paso más pequeño.'
  }
};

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
