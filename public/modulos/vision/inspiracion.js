import { nodo, boton } from '../contenido/vista-reto.js';

const busquedas = {
  'Dinero y riqueza': [['Libertad financiera','Financial freedom'],['Ahorro e inversión','Savings and investing']],
  'Éxito profesional': [['Negocio propio','Business owner'],['Hablar en público','Public speaking']],
  'Amor y pareja': [['Pareja feliz','Happy couple'],['Paseo juntos','Walking together']],
  'Salud y vitalidad': [['Movimiento al aire libre','Outdoor exercise'],['Vida saludable','Healthy living']],
  'Hogar': [['Casa junto al mar','Seaside home'],['Salón luminoso','Sunlit living room']],
  'Viajes y experiencias': [['Viaje en velero','Sailing trip'],['Aventura en la montaña','Mountain adventure']],
  'Identidad y crecimiento personal': [['Mujer segura de sí misma','Confident woman'],['Escribir un diario','Journaling']],
  'Espiritualidad': [['Meditación al amanecer','Sunrise meditation'],['Calma en la naturaleza','Peace in nature']]
};

const destinos = {
  Pexels: q=>'https://www.pexels.com/search/'+q+'/',
  Unsplash: q=>'https://unsplash.com/s/photos/'+q.replaceAll('%20','-'),
  'Google Imágenes': q=>'https://www.google.com/search?tbm=isch&q='+q,
  Pinterest: q=>'https://www.pinterest.com/search/pins/?q='+q
};

export function selector(titulo,opciones) {
  const campo = nodo('select');
  campo.setAttribute('aria-label',titulo);
  opciones.forEach(nombre=>campo.add(new Option(nombre,nombre)));
  return campo;
}

function inspiracion(caja,guardar) {
  const categoria = selector('Categoría de inspiración',Object.keys(busquedas));
  const propuestas = nodo('div','','v-opciones');
  const buscar = nodo('input');
  buscar.type = 'search';
  buscar.setAttribute('aria-label','Buscar imágenes');
  const enlaces = nodo('div','','v-opciones');
  const estado = nodo('small');
  estado.setAttribute('role','status');
  categoria.onchange = ()=>{
    propuestas.replaceChildren();
    const palabras = busquedas[categoria.value].flat();
    buscar.value = palabras[0];
    for (const texto of palabras) propuestas.append(boton(texto,()=>{ buscar.value = texto; },''));
  };
  categoria.onchange();
  for (const [nombre,url] of Object.entries(destinos)) {
    enlaces.append(boton(nombre,async()=>{
      const termino = buscar.value.trim();
      if (!termino) return buscar.focus();
      // Reservar la pestaña en el gesto de la usuaria. Navegar solo al confirmar IndexedDB.
      const nueva = window.open('about:blank','_blank');
      if (nueva) nueva.opener = null;
      try {
        await guardar();
        const destino = url(encodeURIComponent(termino));
        estado.textContent = 'Borrador guardado en este dispositivo.';
        if (nueva) nueva.location.replace(destino);
        else window.location.assign(destino);
      } catch {
        nueva?.close();
        estado.textContent = 'No se pudo guardar. Comprueba el espacio disponible antes de salir.';
      }
    },''));
  }
  caja.append(categoria,propuestas,buscar,enlaces,estado,
    nodo('small','Descarga una imagen que puedas usar y añádela desde «Mis fotografías».'));
}

function instrucciones(caja) {
  const escena = nodo('textarea');
  escena.rows = 3;
  escena.placeholder = 'Describe lo que quieres ver…';
  escena.setAttribute('aria-label','Tu escena');
  const opciones = {
    'Quiero aparecer en la imagen':'Inclúyeme en la escena. Usa mi fotografía adjunta como referencia y conserva mis rasgos.',
    'Ver la escena en primera persona':'Muestra lo que vería a través de mis propios ojos, en primera persona.',
    'Representar mi deseo sin aparecer':'Representa mi deseo sin incluirme en la escena.'
  };
  const mirada = selector('Perspectiva',Object.keys(opciones));
  const indicacion = nodo('small');
  const resultado = nodo('textarea');
  resultado.readOnly = true;
  resultado.rows = 5;
  resultado.setAttribute('aria-label','Instrucción para copiar');
  const copiar = boton('Copiar instrucción',async()=>{
    try {
      await navigator.clipboard.writeText(resultado.value);
      copiar.textContent = 'Instrucción copiada';
    } catch {
      resultado.focus();
      resultado.select();
      copiar.textContent = 'Copia el texto seleccionado';
    }
  });
  function generar() {
    indicacion.textContent = mirada.selectedIndex===0
      ? 'Adjunta tu fotografía en la herramienta externa que elijas.' : '';
    resultado.value = 'Crea una fotografía realista para mi panel visionario. '+escena.value.trim()+
      '\n'+opciones[mirada.value]+' Usa luz natural, una composición limpia y sin texto.';
    resultado.hidden = copiar.hidden = !escena.value.trim();
    copiar.textContent = 'Copiar instrucción';
  }
  escena.oninput = mirada.onchange = generar;
  generar();
  caja.append(nodo('small','Prepara una instrucción para utilizarla en una herramienta externa.'),escena,mirada,indicacion,resultado,copiar);
}

export function opcionesFotos(caja,subir,guardar) {
  const contenido = nodo('div','','v-contenido');
  const opciones = nodo('div','','v-opciones');
  opciones.append(boton('Mis fotografías',subir),
    boton('Buscar inspiración',()=>{contenido.replaceChildren();inspiracion(contenido,guardar);},''),
    boton('Crear imágenes con inteligencia artificial',()=>{contenido.replaceChildren();instrucciones(contenido);},''));
  caja.append(opciones,contenido);
}
