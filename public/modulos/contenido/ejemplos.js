// Contenido de demostración exclusivo de la vista de pruebas.
const series=[
 ['vision','Una vida a tu medida','Visualiza los cambios que deseas experimentar.','mar','vision/protagonista',
 ['Imagina un día ideal','Elige un lugar','Escucha tu deseo','Haz espacio','Busca un aliado','Da el primer paso','Celebra lo aprendido']],
 ['calma','Vuelve a tu centro','Encuentra un momento de calma en tu día.','calma','programas/coherencia-cardiaca',
 ['Respira despacio','Observa tus pensamientos','Encuentra tu ritmo','Haz una pausa','Suelta la prisa','Escucha tu cuerpo','Descansa']],
 ['abundancia','Abre espacio a la abundancia','Reconoce los recursos que ya forman parte de tu vida.','sol','programas/alineate-con-la-manifestacion',
 ['Reconoce lo que tienes','Agradece un gesto','Comparte algo tuyo','Aprende a recibir','Elige una oportunidad']],
 ['hogar','Mi hogar, mi refugio','Dedica tres días a crear un rincón para ti.','hogar','vision/esencial',
 ['Imagina tu espacio','Elige un rincón','Disfruta tu refugio']]
];
const preguntas=[
 ['¿Cómo te gustaría sentirte al comenzar el día?', '¿Qué ves desde la ventana de ese lugar?', '¿Qué elegirías aunque nadie lo supiera?', '¿Qué podrías dejar de hacer para dedicar tiempo a tu deseo?', '¿Con quién compartirías tu idea?', '¿Qué puedes hacer en diez minutos?', '¿Qué quieres conservar de esta semana?'],
 ['¿Cómo cambia tu respiración cuando bajas el ritmo?', '¿Qué pensamiento vuelve una y otra vez?', '¿En qué momento del día te sientes en calma?', '¿Dónde podrías reservar cinco minutos para ti?', '¿Qué puede esperar hasta mañana?', '¿En qué parte del cuerpo notas tensión?', '¿Qué te ayuda a desconectar al final del día?'],
 ['¿Qué tienes hoy que un día deseaste?', '¿Qué gesto reciente te hizo sentir acompañada?', '¿Qué talento disfrutas compartiendo?', '¿Qué ayuda te gustaría aceptar?', '¿Qué oportunidad vas a explorar esta semana?'],
 ['¿Qué pequeño detalle te hace sentir en casa?', '¿Qué puedes mover para hacer tu rincón más acogedor?', '¿Qué momento del día quieres pasar en ese lugar?']
];
export const ejemplos=series.map(([id,titulo,subtitulo,escena,src,temas],i)=>{
 const dias=temas.map((tema,j)=>{
   const pregunta=preguntas[i][j];
   return {titulo:tema,resumen:tema+'. '+pregunta,actividades:[
    {tipo:'lectura',titulo:'Una pausa para ti',texto:subtitulo+' Cierra los ojos un momento y vuelve a la intención de hoy. '+tema+'.'},
    {tipo:'ejercicio',titulo:'Escribe en tu diario',texto:pregunta+' Escribe lo primero que venga a tu mente y elige una acción para hoy.'}
   ]};
 });
 return {tipo:'reto',id:'muestra-'+id,titulo,subtitulo,descripcion:subtitulo+' Cada día encontrarás una lectura breve y una propuesta de escritura para llevarla a tu vida.',escena,
   portada:(src.startsWith('vision')?'/modulos/':'/assets/')+src+'.webp',dias,acceso:'gratis',
   destacado:i===0,nuevo:i<2,progresivo:i===0,duracionDias:dias.length,avance:dias.map(d=>d.resumen)};
});
