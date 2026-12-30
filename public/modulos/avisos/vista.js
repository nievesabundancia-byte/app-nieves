import { usuaria, abrirRegistro } from '../cuenta.js';
import { modalidades } from '../diario/modalidades.js';

const opciones = [
  ['diseno', 'Diseña tu día', '08:00', modalidades.diseno.icono],
  ['carta', 'Tu carta diaria', '09:00', 'M4 5h12v16H4zM8 2h12v16M8 13h4m-2-2v4'],
  ['practica', 'Tu práctica de hoy', '10:00', 'M3 15v-3a9 9 0 0 1 18 0v3M3 14h4v7H5a2 2 0 0 1-2-2zM21 14h-4v7h2a2 2 0 0 0 2-2z'],
  ['diario', 'Escribe en tu diario', '20:00', modalidades.libre.icono],
  ['reflexion', 'Reflexión diaria', '22:00', modalidades.reflexion.icono],
  ['audio', 'Nuevos audios', null, 'M9 17V5l12-3v13M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0'],
  ['reto', 'Nuevos retos', null, 'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M9 15l2 2 4-4']
];
const formulario = document.querySelector('#avisos');
const estado = document.querySelector('#estado-avisos');
const permiso = document.querySelector('#aviso-permiso');
const clave = 'nieves.avisos.v1';
let guardado, registro;
try {
  if (usuaria) {
    registro = await abrirRegistro('avisos');
    guardado = registro.valor;
  } else guardado = JSON.parse(localStorage.getItem(clave));
} catch {
  estado.textContent = 'No se pudieron leer tus preferencias.';
}

for (const [id, nombre, hora, icono] of opciones) {
  const fila = document.createElement('div');
  fila.className = 'fila-aviso';
  fila.innerHTML = `
    <label for="aviso-${id}"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icono}"/></svg>${nombre}</label>
    ${hora ? `<input type="time" required aria-label="Hora de ${nombre}" name="hora-${id}">` : ''}
    <input type="checkbox" role="switch" name="${id}" id="aviso-${id}">`;
  const activar = fila.querySelector('[role=switch]');
  activar.checked = !!guardado?.[id]?.activo;
  if (hora) {
    const campo = fila.querySelector('[type=time]');
    campo.value = guardado?.[id]?.hora || hora;
    campo.disabled = !activar.checked;
    activar.onchange = () => { campo.disabled = !activar.checked; };
  }
  formulario.querySelector(hora ? '#avisos-diarios' : '#avisos-nuevos').append(fila);
}

function informar() {
  permiso.textContent = 'Tus horarios se guardan en ' + (usuaria ? 'tu cuenta' : 'este dispositivo') + '. El envío de avisos aún está pendiente de activación.';
}
informar();
let revision=0, editando=false;
formulario.oninput = () => { revision++; editando=true; estado.textContent = ''; };
document.getElementById('contenido').addEventListener('cambioseccion',async ()=>{
  const turno=++revision;
  if(!usuaria || editando || document.getElementById('notificaciones').hidden)return;
  try {
    const actual=await abrirRegistro('avisos');
    if(turno!==revision)return;
    registro=actual;
    for(const [id,,hora] of opciones) {
      const campo=formulario.elements[id];
      campo.checked=!!actual.valor?.[id]?.activo;
      if(hora) {
        const tiempo=formulario.elements['hora-'+id];
        tiempo.value=actual.valor?.[id]?.hora || hora;
        tiempo.disabled=!campo.checked;
      }
    }
    estado.textContent='';
  } catch {
    if(turno===revision)estado.textContent='No se pudieron actualizar tus preferencias.';
  }
});
formulario.onsubmit = async evento => {
  evento.preventDefault();
  const turno=++revision;
  const preferencias = {};
  for (const [id, , hora] of opciones) {
    preferencias[id] = { activo: formulario.elements[id].checked };
    if (hora) preferencias[id].hora = formulario.elements['hora-' + id].value || hora;
  }
  try {
    if (usuaria) {
      if (!registro) throw new Error('Recarga para recuperar tus preferencias.');
      await registro.escribir(preferencias);
      if(turno!==revision)return;
      editando=false;
      estado.textContent = 'Preferencias guardadas en tu cuenta.';
      return;
    }
    localStorage.setItem(clave, JSON.stringify(preferencias));
    estado.textContent = 'Preferencias guardadas en este dispositivo.';
  } catch (error) {
    estado.textContent = usuaria ? error.message : 'No se pudo guardar. Comprueba el almacenamiento del navegador.';
  }
};

navigator.serviceWorker?.addEventListener('message', evento => {
  if (['#diario', '#inicio', '#cartas', '#retos'].includes(evento.data?.aviso)) {
    location.hash = evento.data.aviso;
  }
});
