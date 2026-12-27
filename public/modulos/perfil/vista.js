import { usuaria, identificar, salirCuenta } from '../cuenta.js';
import { navegar, seccionActiva } from '../navegacion.js';
import { editarDeseo } from '../inicio/vista.js';

const root = document.getElementById('cuenta').attachShadow({ mode: 'open' });
root.append(document.getElementById('plantilla-perfil').content.cloneNode(true));
const $ = selector => root.querySelector(selector);
const all = selector => [...root.querySelectorAll(selector)];
const icons={
back:'M15 5l-7 7 7 7',close:'M5 5l14 14M19 5 5 19',person:'M5 21v-2a7 7 0 0 1 14 0v2M15.5 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',mail:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM3 6l9 7 9-7',lock:'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM7 10V7a5 5 0 0 1 10 0v3M12 14v3',
heart:'M12 21S2 14.6 2 8.5A5.5 5.5 0 0 1 12 5a5.5 5.5 0 0 1 10 3.5C22 14.6 12 21 12 21Z',
panel:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM11 3v18M3 14h8m0-5h10',audio:'M3 15v-3a9 9 0 0 1 18 0v3M5 13h2v8H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2ZM19 13h-2v8h2a2 2 0 0 0 2-2v-4a2 2 0 0 0-2-2Z',sun:'M1 18h22M4 21h16M6 16a6 6 0 1 1 12 0M12 3v3M3.5 7.5 6 10M20.5 7.5 18 10M1 14h2M21 14h2',
next:'M9 5l7 7-7 7',check:'M5 12l4.6 4.5L19 7'};
function icon(name){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+(name==='settings'?'<circle cx="12" cy="12" r="3.3"/><path d="M9.8 2.5h4.4l.6 2.3 2.1 1.3 2.4-.6 2.2 3.8-1.8 1.8v2l1.8 1.7-2.2 3.8-2.4-.5-2.1 1.2-.6 2.2H9.8l-.6-2.2-2.1-1.2-2.4.5-2.2-3.8 1.8-1.7v-2L2.5 9.3l2.2-3.8 2.4.6 2.1-1.3z"/>':'<path d="'+icons[name]+'"/>')+'</svg>'}
all('[data-i]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.i)));
all('.rows button').forEach(el=>el.insertAdjacentHTML('beforeend',icon('next')));
const dlg=$('dialog');
const form=$('#form-cuenta'), nombre=$('#nombre'), correo=$('#correo'), clave=$('#clave');
function reveal(on){
 clave.type=on?'text':'password';
 $('.eye').setAttribute('aria-pressed',String(on));
 $('.eye').setAttribute('aria-label',on?'Ocultar contraseña':'Mostrar contraseña');
}
$('.eye').onclick=()=>reveal(clave.type==='password');
function error(input,message=''){
 const hint=$('#'+input.id+'Error');
 hint.textContent=message;
 hint.hidden=!message;
 input.setAttribute('aria-invalid',String(!!message));
}
form.oninput=e=>error(e.target);
form.onsubmit=async e=>{
 e.preventDefault();
 correo.value=correo.value.trim();
 error(nombre,!nombre.disabled&&!nombre.value.trim()?'Escribe tu nombre.':'');
 error(correo,!correo.value?'Escribe tu correo.':correo.validity.typeMismatch?'Revisa el formato del correo.':'');
 error(clave,!clave.value.trim()?'Escribe una contraseña.':!nombre.disabled && [...clave.value].length<15?'Usa al menos 15 caracteres.':'');
 $('#errorCuenta').hidden=true;
 const invalid=form.querySelector('[aria-invalid=true]');
 if(invalid){invalid.focus();return}
 if (form.inert) return;
 form.inert = true;
 $('#crear').textContent = 'Un momento…';
 try {
   await identificar(!nombre.disabled,nombre.value.trim(),correo.value,clave.value);
 } catch (causa) {
   $('#errorCuenta').textContent=causa.message;
   $('#errorCuenta').hidden=false;
   $('#crear').textContent=nombre.disabled?'Iniciar sesión':'Crear mi cuenta';
   form.inert=false;
   clearSecret();
 }
};
function clearSecret(){clave.value='';reveal(false)}
window.addEventListener('pagehide',clearSecret);

const claveVista='nieves.perfil.vista';
let modo=usuaria ? 'perfil' : null, anterior='inicio';
if (usuaria) {
  nombre.value=usuaria.nombre;
  correo.value=usuaria.correo;
  document.getElementById('titulo-inicio').textContent='Hola, '+usuaria.nombre;
} else {
  try { if (sessionStorage.getItem(claveVista)==='invitada') modo='invitada'; } catch {}
}
function recordar(vista) {
  modo=vista;
  try { sessionStorage.setItem(claveVista,vista); } catch {}
}

function entrar(vista) {
  clearSecret();
  if (vista === 'invitada') form.reset();
  recordar(vista);
  document.getElementById('titulo-inicio').textContent = nombre.value.trim() ? 'Hola, ' + nombre.value.trim() : 'Inicio';
  navegar('inicio', true);
  window.scrollTo(0, 0);
}

function mostrar(destino) {
  dlg.close();
  clearSecret();
  if (destino === 'volver') return navegar(anterior, true);
  if (destino === 'invitada') return entrar('invitada');
  if (destino === 'salir') {
    salirCuenta().catch(error=>{ $('#estadoCuenta').textContent=error.message; });
    return;
  }
  if (destino === 'bienvenida') form.reset();
  const acceso = destino === 'acceso';
  const vista = acceso ? 'registro' : destino;
  all('section').forEach(el => el.hidden = el.id !== vista);
  if (vista === 'registro') {
    $('#errorCuenta').hidden=true;
    clave.autocomplete=acceso ? 'current-password' : 'new-password';
    clave.placeholder=acceso ? 'Tu contraseña' : 'Mínimo 15 caracteres';
    [nombre, correo, clave].forEach(campo => error(campo));
    $('#regTitle').textContent = acceso ? 'Inicia sesión' : 'Crea tu cuenta';
    $('#regText').textContent = acceso ? 'Retoma tu práctica donde la dejaste.' : 'Guarda tus deseos, tu diario y tus avances en un mismo lugar.';
    nombre.disabled = $('#nombreCampo').hidden = acceso;
    $('#crear').textContent = acceso ? 'Iniciar sesión' : 'Crear mi cuenta';
    $('#question').textContent = acceso ? '¿Es tu primera vez aquí?' : '¿Ya tienes cuenta?';
    $('#alternate').textContent = acceso ? 'Crea tu cuenta' : 'Inicia sesión';
    $('#alternate').dataset.go = acceso ? 'registro' : 'acceso';
    $('#registro header button').dataset.go = modo ? 'perfil' : 'bienvenida';
  }
  if (vista === 'perfil') {
    const invitada = modo === 'invitada';
    $('#datos').hidden = invitada;
    $('#guest').hidden = !invitada;
    $('#estadoCuenta').textContent = invitada ? 'Modo invitada · Los datos de este navegador son compartidos.' : 'Cuenta de pruebas · '+usuaria.correo;
    $('#hello').textContent = nombre.value.trim() ? 'Hola, ' + nombre.value.trim() : 'Bienvenida';
    $('[data-pop="Mi deseo"] small').textContent = document.getElementById('mi-deseo').textContent || 'Escribir mi deseo';
  }
  window.scrollTo(0, 0);
}

function detalles(opcion) {
  if (opcion === 'Mi deseo') {
    navegar('inicio');
    return editarDeseo();
  }
  const enlaces = { 'Mi Panel Visionario': 'panel', 'Conoce a Nieves': 'descubre', Notificaciones: 'notificaciones' };
  if (enlaces[opcion]) return navegar(enlaces[opcion]);
  const caja = $('#detail');
  caja.replaceChildren();
  $('#modalHeading').textContent = opcion;
  if (opcion === 'Ajustes') {
    const lista = document.createElement('div');
    lista.className = 'rows';
    caja.append(lista);
    const opciones = ['Notificaciones', 'Privacidad y seguridad', 'Ayuda y contacto'];
    if (modo === 'perfil') opciones.unshift('Mis datos', 'Mi suscripción');
    for (const texto of opciones) {
      const boton = document.createElement('button');
      boton.dataset.pop = boton.textContent = texto;
      boton.insertAdjacentHTML('beforeend', icon('next'));
      lista.append(boton);
    }
    const salir = document.createElement('button');
    salir.className = 'cta secondary';
    salir.dataset.go = modo === 'perfil' ? 'salir' : 'acceso';
    salir.textContent = modo === 'perfil' ? 'Cerrar sesión' : 'Iniciar sesión';
    caja.append(salir);
  } else {
    const textos = {
      'Mis datos': [nombre.value.trim(), correo.value].filter(Boolean).join('\n') || 'Invitada',
      'Privacidad y seguridad': usuaria ? 'Tus datos se guardan en tu cuenta de pruebas. Cierra sesión al terminar en un dispositivo compartido.' : 'Los datos de invitada se guardan en este navegador. Quien use este perfil podrá verlos.',
      'Mis meditaciones favoritas': 'Próximamente podrás guardar aquí tus meditaciones favoritas.',
      'Mis manifestaciones': 'Próximamente podrás registrar aquí tus manifestaciones.',
      'Mi suscripción': 'Vista previa gratuita',
      'Ayuda y contacto': 'Próximamente podrás consultar las preguntas frecuentes y contactar con el equipo de Nieves.'
    };
    const texto = document.createElement('p');
    texto.textContent = textos[opcion];
    caja.append(texto);
    if (!$('main [data-pop="'+opcion+'"]')) caja.insertAdjacentHTML('beforeend','<button class="link" data-pop="Ajustes">Volver a ajustes</button>');
  }
  if (!dlg.open) dlg.showModal();
}

root.addEventListener('click', evento => {
  const boton = evento.target.closest('button');
  if (!boton) return;
  if (boton.dataset.go) mostrar(boton.dataset.go);
  else if (boton.dataset.pop) detalles(boton.dataset.pop);
  else if (boton.id === 'cerrar') dlg.close();
});

function actualizar() {
  const seccion = seccionActiva();
  if (seccion === 'perfil') mostrar(modo ? 'perfil' : 'bienvenida');
  else {
    anterior = seccion;
    dlg.close();
    clearSecret();
  }
}
document.getElementById('contenido').addEventListener('cambioseccion', actualizar);
actualizar();
