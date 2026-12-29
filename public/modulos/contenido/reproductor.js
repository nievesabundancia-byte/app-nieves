import { usuaria, abrirRegistro } from '../cuenta.js';
import { crearTranscripcion } from './transcripcion.js';

const icono = trazos => `<svg viewBox="0 0 24 24" aria-hidden="true">${trazos}</svg>`;
const iconoPlay = icono('<path d="M8 5.5v13L19 12Z" fill="currentColor" stroke="none"/>');
const iconoPausa = icono('<path d="M9 6v12m6-12v12" stroke-width="3" stroke-linecap="round"/>');

const iconoSalto = icono(`
  <path d="M8.6 3.13A9.5 9.5 0 1 0 12 2.5M14.8 0.8 12 2.5 14.5 4.9"/>
  <text x="12" y="12.4" text-anchor="middle" dy=".34em" fill="currentColor" stroke="none">10</text>
`);

// Centros de luz a lo largo de las ondas, con planos de distinta profundidad.
const luces = [
  [14, 14], [28, 10], [8, 29], [22, 24], [5, 42], [3, 56], [7, 78], [25, 90],
  [85, 9], [73, 18], [93, 24], [81, 32], [95, 48], [97, 56], [94, 84], [76, 93],
  [43, 9], [62, 32], [34, 39], [56, 59], [41, 79], [64, 87], [51, 97], [68, 51]
].map(([x, y], i) =>
  `<i style="left:${x}%;top:${y}%;--fase:-${i * 3.7}s;--ciclo:${12 + i * 7 % 13}s"></i>`
).join('');

let dialogo;
let audio;
let solicitud = 0;
let transcripcion;
let escucha;
function guardarEscucha(forzar=false) {
  const actual=escucha;
  if(!actual || !Number.isFinite(audio.duration) || !audio.duration || audio.readyState<1) return;
  const segundo=audio.ended ? 0 : Math.floor(audio.currentTime);
  if(!forzar && Math.abs(actual.datos.segundo-segundo)<15)return;
  const datos={...actual.datos,segundo,velocidad:audio.playbackRate,terminado:audio.ended};
  if(JSON.stringify(datos)===actual.ultimo)return;
  actual.datos=datos;
  actual.ultimo=JSON.stringify(datos);
  actual.registro.escribir(datos).catch(error=>{
    if(escucha!==actual)return;
    actual.ultimo=null;
    avisar('No se guardó el avance. '+error.message);
  });
}
async function prepararEscucha(id,titulo,turno) {
  const favorito=dialogo.querySelector('.favorito-audio');
  favorito.hidden=true;
  if(!usuaria || !/^[a-zA-Z0-9_-]{1,80}$/.test(id||'') || !document.querySelector('#cuenta'))return;
  const registro=await abrirRegistro('audio/'+id);
  if(solicitud!==turno)return;
  const datos={segundo:0,velocidad:1,favorito:false,terminado:false,...registro.valor,titulo:titulo.slice(0,180)};
  const actual=escucha={datos,registro};
  const velocidad=dialogo.querySelector('select');
  velocidad.value=String(datos.velocidad);
  audio.defaultPlaybackRate=audio.playbackRate=datos.velocidad;
  function pintar(){
    favorito.hidden=false;
    favorito.textContent=actual.datos.favorito?'Quitar de favoritas':'Guardar en favoritas';
    favorito.setAttribute('aria-pressed',String(actual.datos.favorito));
  }
  pintar();
  favorito.onclick=async()=>{
    favorito.disabled=true;
    actual.datos.favorito=!actual.datos.favorito;
    try{await registro.escribir(actual.datos);}
    catch(e){actual.datos.favorito=!actual.datos.favorito;if(escucha===actual)avisar(e.message);}
    finally{favorito.disabled=false;if(escucha===actual)pintar();}
  };
  if(datos.segundo>0) audio.addEventListener('loadedmetadata',()=>{
    if(escucha===actual && datos.segundo<audio.duration)audio.currentTime=datos.segundo;
  },{once:true});
}

export function reproductorAbierto() {
  return dialogo?.open ?? false;
}

function reloj(segundos) {
  const total = Math.floor(segundos);
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
}

function crearReproductor() {
  dialogo = document.createElement('dialog');
  dialogo.className = 'reproductor';
  dialogo.setAttribute('aria-labelledby', 'reproductor-titulo');
  dialogo.innerHTML = `
    <div class="reproductor-luz" aria-hidden="true"><div class="reproductor-esferas"></div>${luces}</div>
    <div class="reproductor-pantalla">
      <header class="reproductor-cabecera">
        <button type="button" class="reproductor-volver" aria-label="Cerrar reproductor">
          ${icono('<path d="m14 5-7 7 7 7M7 12h13"/>')}
        </button>
        <img class="marca" width="1995" height="461" alt="Nieves">
      </header>
      <section class="reproductor-panel">
        <div class="reproductor-ficha">
          <img class="reproductor-marca" width="504" height="569" alt="">
          <h2 id="reproductor-titulo"></h2>
          <p class="reproductor-descripcion" hidden></p>
          <p class="reproductor-tipo" hidden></p>
        </div>
        <div class="reproductor-linea">
          <span data-transcurrido>0:00</span>
          <span data-restante aria-label="Tiempo restante">−0:00</span>
        </div>
        <input type="range" min="0" max="0" step="any" value="0" aria-label="Posición de reproducción" disabled>
        <div class="reproductor-controles">
          <button type="button" class="reproductor-salto" data-salto="-10" aria-label="Retroceder 10 segundos" disabled>
            ${iconoSalto}
          </button>
          <button type="button" class="reproductor-play" aria-label="Reproducir">${iconoPlay}</button>
          <button type="button" class="reproductor-salto" data-salto="10" aria-label="Avanzar 10 segundos" disabled>
            ${iconoSalto}
          </button>
        </div>
        <label class="reproductor-velocidad">
          Velocidad
          <select aria-label="Velocidad de reproducción">
            <option value="0.75">0,75×</option>
            <option value="1" selected>1×</option>
            <option value="1.25">1,25×</option>
            <option value="1.5">1,5×</option>
            <option value="2">2×</option>
          </select>
        </label>
        <div class="acciones-transcripcion">
          <button type="button" class="ver-transcripcion" aria-controls="transcripcion" aria-expanded="false" hidden>Ver transcripción</button>
          <button type="button" class="seguir-audio" hidden>Seguir el audio</button>
        </div>
        <div id="transcripcion" role="region" aria-label="Transcripción" tabindex="0" hidden></div>
        <button type="button" class="favorito-audio" hidden>Guardar en favoritas</button>
        <p class="reproductor-aviso" role="status" hidden></p>
      </section>
      <audio preload="metadata"></audio>
    </div>`;
  dialogo.querySelector('.marca').src = new URL('../../assets/logo-nieves-app.webp', import.meta.url);
  dialogo.querySelector('.reproductor-marca').src = new URL('../../assets/logo-geometria.png', import.meta.url);
  document.body.append(dialogo);
  audio = dialogo.querySelector('audio');
  transcripcion = crearTranscripcion(dialogo, audio);

  const play = dialogo.querySelector('.reproductor-play');
  const posicion = dialogo.querySelector('input');
  const velocidad = dialogo.querySelector('select');
  const saltos = [...dialogo.querySelectorAll('[data-salto]')];
  const transcurrido = dialogo.querySelector('[data-transcurrido]');
  const restante = dialogo.querySelector('[data-restante]');

  function mostrarTiempo() {
    const total = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    const actual = Math.min(total, audio.currentTime);
    posicion.max = total;
    posicion.value = actual;
    posicion.disabled = !total;
    posicion.style.setProperty('--posicion', total ? (actual / total * 100) + '%' : '0%');
    transcurrido.textContent = reloj(actual);
    restante.textContent = total ? '−' + reloj(Math.ceil(total - actual)) : '−0:00';
    posicion.setAttribute('aria-valuetext', reloj(actual) + ' de ' + reloj(total));
    for (const salto of saltos) salto.disabled = !total;
  }

  function mostrarBoton() {
    const pausado = audio.paused || audio.ended;
    play.innerHTML = pausado ? iconoPlay : iconoPausa;
    play.setAttribute('aria-label', pausado ? 'Reproducir' : 'Pausar');
  }

  function irA(segundo) {
    if (Number.isFinite(audio.duration)) audio.currentTime = Math.min(audio.duration, Math.max(0, segundo));
    mostrarTiempo();
    transcripcion.sincronizar();
  }

  for (const evento of ['loadedmetadata', 'durationchange', 'timeupdate', 'emptied']) {
    audio.addEventListener(evento, mostrarTiempo);
  }
  for (const evento of ['play', 'pause', 'ended', 'emptied']) audio.addEventListener(evento, mostrarBoton);
  audio.addEventListener('timeupdate',()=>guardarEscucha());
  for(const evento of ['pause','ended','seeked'])audio.addEventListener(evento,()=>guardarEscucha(true));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)guardarEscucha(true);});
  window.addEventListener('pagehide',()=>guardarEscucha(true));
  audio.addEventListener('playing', () => avisar());
  audio.addEventListener('error', () => {
    if (dialogo.open) avisar('No se pudo cargar el audio. Cierra el reproductor y vuelve a abrirlo.');
  });
  posicion.addEventListener('input', () => irA(posicion.valueAsNumber));
  velocidad.addEventListener('change', () => {
    const ritmo = Number(velocidad.value);
    audio.defaultPlaybackRate = ritmo;
    audio.playbackRate = ritmo;
    guardarEscucha(true);
  });
  for (const salto of saltos) salto.addEventListener('click', () => irA(audio.currentTime + Number(salto.dataset.salto)));
  play.addEventListener('click', () => {
    if (audio.paused || audio.ended) reproducir(solicitud);
    else audio.pause();
  });

  function cerrar() {
    solicitud++;
    guardarEscucha(true);
    escucha=undefined;
    audio.pause();
    transcripcion.cargar();
    dialogo.close();
  }
  dialogo.querySelector('.reproductor-volver').addEventListener('click', cerrar);
  dialogo.addEventListener('cancel', evento => { evento.preventDefault(); cerrar(); });
  document.getElementById('contenido')?.addEventListener('cambioseccion', () => {
    if (dialogo.open) cerrar();
  });
}

function avisar(mensaje = '') {
  const aviso = dialogo.querySelector('.reproductor-aviso');
  aviso.textContent = mensaje;
  aviso.hidden = !mensaje;
}

function reproducir(turno) {
  if (!audio.getAttribute('src')) return;
  avisar();
  audio.play().catch(error => {
    if (dialogo.open && turno === solicitud && error.name !== 'AbortError' && !audio.error) {
      avisar('Pulsa reproducir para escuchar el audio.');
    }
  });
}

export async function abrirReproductor({ id, titulo, descripcion, practica, fuente }) {
  if (!dialogo) crearReproductor();
  if (dialogo.open) return;
  const turno = ++solicitud;
  const play = dialogo.querySelector('.reproductor-play');
  dialogo.querySelector('h2').textContent = titulo;
  for (const [clase, valor] of [['descripcion', descripcion], ['tipo', practica]]) {
    const campo = dialogo.querySelector('.reproductor-' + clase);
    campo.textContent = valor?.trim() || '';
    campo.hidden = !campo.textContent;
  }
  avisar();
  dialogo.showModal();

  try {
    if(usuaria){
      play.disabled=true;
      audio.removeAttribute('src');
      audio.load();
      try{await prepararEscucha(id,titulo,turno);}
      catch{if(turno===solicitud)avisar('No se pudo recuperar el avance de este audio.');}
      if(turno!==solicitud)return;
    }
    if (typeof fuente === 'function') {
      audio.removeAttribute('src');
      audio.load();
      play.disabled = true;
      avisar('Preparando audio…');
      fuente = await fuente();
    }
    if (!dialogo.open || turno !== solicitud) return;
    if (!fuente) throw new Error();
    if (audio.getAttribute('src') !== fuente || audio.error) {
      audio.src = fuente;
      audio.load();
    }
    reproducir(turno);
    transcripcion.cargar(id);
  } catch {
    if (dialogo.open && turno === solicitud) avisar('No se pudo abrir el audio. Inténtalo de nuevo.');
  } finally {
    if (turno === solicitud) play.disabled = false;
  }
}
