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
 '¿Cómo te gustaría sentirte al comenzar el día?',
 '¿Qué pequeño detalle te hace sentir en casa?',
 '¿Qué te gustaría hacer hoy por ti?',
 '¿A qué puedes decir que no para hacerle sitio a tu deseo?',
 '¿Qué persona podría acompañarte en este paso?',
 '¿Qué acción puedes realizar en los próximos diez minutos?',
 '¿Qué has descubierto esta semana que quieres conservar?'
];
export const ejemplos=series.map(([id,titulo,subtitulo,escena,src,temas],i)=>{
 const dias=temas.map((tema,j)=>{
   const pregunta=preguntas[(i+j)%preguntas.length];
   return {titulo:tema,resumen:tema+'. '+pregunta,actividades:[
    {tipo:'lectura',titulo:'Una pausa para ti',texto:subtitulo+' Cierra los ojos un momento y vuelve a la intención de hoy. '+tema+'.'},
    {tipo:'ejercicio',titulo:'Escribe en tu diario',texto:pregunta+' Escribe lo primero que venga a tu mente y elige una acción para hoy.'}
   ]};
 });
 return {tipo:'reto',id:'muestra-'+id,titulo,subtitulo,descripcion:subtitulo+' Cada día encontrarás una lectura breve y una propuesta de escritura para llevarla a tu vida.',escena,
   portada:(src.startsWith('vision')?'/modulos/':'/assets/')+src+'.webp',dias,acceso:'gratis',
   destacado:i===0,nuevo:i<2,progresivo:i===0,duracionDias:dias.length,avance:dias.map(d=>d.resumen)};
});
