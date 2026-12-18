import { seccionActiva } from '../navegacion.js';
import { boton, nodo, portada, vistaReto } from './vista-reto.js';

const lista = document.getElementById('retos-catalogo');
const lectura = document.getElementById('reto-lectura');
const aviso = nodo('p');
aviso.setAttribute('role', 'status');
const api = '/api/contenido/catalogo';
let catalogo;

async function pedir(ruta) {
  const respuesta = await fetch(ruta);
  const datos = await respuesta.json();
  if (!respuesta.ok) throw new Error(datos.error || 'No se pudo abrir el contenido.');
  return datos;
}

function cerrar() {
  lectura.hidden = true;
  lectura.replaceChildren();
  lista.hidden = false;
}

async function abrir(id) {
  aviso.textContent = '';
  try {
    const reto = await pedir(api + '/' + id);
    if (seccionActiva() !== 'retos') return;
    vistaReto(lectura, reto, {
      imagen: reto.portada,
      resolverAudio(idAudio) {
        const audio = catalogo.find(item => item.id === idAudio);
        return audio && {
          ...audio,
          reproducir: async () => audio.audio || (await pedir(api + '/' + idAudio + '/reproducir')).url
        };
      }
    });
    lectura.prepend(boton('Volver a Retos', cerrar));
    lista.hidden = true;
    lectura.hidden = false;
    window.scrollTo(0, 0);
  } catch (causa) {
    aviso.textContent = causa.message;
  }
}

async function actualizar() {
  if (seccionActiva() !== 'retos') {
    for (const audio of lectura.querySelectorAll('audio')) audio.pause();
    return;
  }
  if (!lectura.hidden) return;
  lista.replaceChildren(nodo('p', 'Cargando retos…'));
  try {
    catalogo = await pedir(api);
    lista.replaceChildren(aviso);
    aviso.textContent = '';
    for (const reto of catalogo.filter(item => item.tipo === 'reto')) {
      const tarjeta = nodo('article', '', 'panel-inicio');
      if (reto.portada) tarjeta.append(portada(reto.portada));
      tarjeta.append(nodo('h2', reto.titulo), nodo('p', `${reto.duracionDias} días${reto.acceso === 'premium' ? ' · Premium' : ''}`),
        nodo('p', reto.descripcion, 'texto-contenido'), boton('Abrir reto', () => abrir(reto.id)));
      lista.append(tarjeta);
    }
    if (!lista.querySelector('article')) aviso.textContent = 'Próximamente';
  } catch {
    lista.replaceChildren(nodo('p', 'Los retos no están disponibles en este momento.'), boton('Reintentar', actualizar));
  }
}

document.getElementById('contenido').addEventListener('cambioseccion', actualizar);
actualizar();
