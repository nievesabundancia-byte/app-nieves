import { stripe, pagoStripe } from '../cuenta.js';
import { opcionesSeguridad, mostrarDatos } from './seguridad.js';
import { abrirReproductor } from '../contenido/reproductor.js';
import { metodos, empezarAcceso, favoritos, usuaria, identificar, salirCuenta, solicitarCodigo, correoDisponible, recuperar, usuarioVisible } from '../cuenta.js';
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
const opciones=$('.metodos');
const datosGoogle=$('#datosGoogle');
if(datosGoogle)datosGoogle.hidden=!metodos.google;
for (const b of all('[data-proveedor]')) {
  const marca=b.dataset.proveedor;
  if(!metodos[marca]) {
    b.disabled=true;
    const aviso=document.createElement('small');
    aviso.textContent='Pendiente';
    b.append(aviso);
    continue;
  }
  b.onclick=async()=>{
    if(opciones.inert)return;
    const aviso=$('#avisoProveedor');
    opciones.inert=true;
    aviso.hidden=false;
    aviso.textContent='Preparando el acceso…';
    try{
      const {url}=await empezarAcceso(marca);
      location.assign(url);
    }catch(error){
      aviso.textContent=error.message;
      opciones.inert=false;
    }
  };
}
const solicitud=$('#solicitarEnlace');
const pedirEnlace=solicitud.querySelector('button');
const ejemplo=$('#ejemploEnlace');
if(!metodos.correo) {
  const opcion=$('[data-go="enlace"]');
  opcion.lastChild.textContent='Probar con una cuenta de ejemplo';
  $('#tituloEnlace').textContent='Prueba el acceso sin contraseña';
  $('#explicarEnlace').textContent='El envío de correo está pendiente. Puedes probar el recorrido con una cuenta ficticia nueva que solo usarás en esta sesión.';
  $('#destinoEnlace').hidden=$('#emailEnlace').disabled=true;
  pedirEnlace.textContent='Generar enlace de prueba';
}
solicitud.onsubmit=async evento=>{
  evento.preventDefault();
  if(pedirEnlace.disabled)return;
  pedirEnlace.disabled=true;
  const estado=$('#estadoEnlace');
  estado.textContent='Preparando el enlace…';
  ejemplo.hidden=true;
  try {
    const respuesta=await empezarAcceso(metodos.correo?'correo':'muestra',$('#emailEnlace').value,$('#nombreEnlace').value);
    if(respuesta.ejemplo){
      ejemplo.href=respuesta.ejemplo;
      ejemplo.hidden=false;
      estado.textContent='En tu correo verías este enlace de un solo uso. Caduca en 10 minutos.';
    }else{
      estado.textContent='Revisa tu correo. Abre el último enlace en este mismo navegador.';
      pedirEnlace.textContent='Volver a enviar';
    }
  }catch(error){estado.textContent=error.message;}
  finally{pedirEnlace.disabled=false;}
};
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
const codigo=$('#codigo');
let restablecer=false;
// Un alias de pruebas equivale a su dirección ficticia. Nunca reservar un correo real sin verificarlo.
function direccion() {
  const valor=correo.value.trim().toLowerCase();
  return !correoDisponible && /^[a-z0-9][a-z0-9._-]{2,62}$/.test(valor) ? valor+'@example.invalid' : valor;
}
if(!correoDisponible) {
  correo.type='text';
  correo.inputMode='text';
  $('label[for=correo]').textContent='Usuario o correo de prueba';
  correo.placeholder='Por ejemplo, luna27';
}
function camposCodigo(){
 const solicitar=correoDisponible && !correo.value.trim().toLowerCase().endsWith('@example.invalid');
 $('#codigoCampo').hidden=!restablecer && (nombre.disabled || !solicitar);
 $('#enviarCodigo').hidden=!solicitar;
 $('#codigoCampo label').textContent=restablecer ? (solicitar?'Código de correo o clave de recuperación':'Clave de recuperación') : 'Código de confirmación';
 codigo.disabled=$('#codigoCampo').hidden;
}
form.oninput=e=>{
 error(e.target);
 if(e.target===correo){ codigo.value='';camposCodigo();$('#mensajeCuenta').hidden=true; }
};
$('#enviarCodigo').onclick=async()=>{
 if(!correo.value || !correo.validity.valid)return error(correo,'Escribe un correo válido.');
 const boton=$('#enviarCodigo');
 boton.disabled=true;
 const mensaje=$('#mensajeCuenta');
 mensaje.hidden=false;
 mensaje.textContent='Enviando…';
 try{
   await solicitarCodigo(correo.value,restablecer?'recuperar':'registro');
   mensaje.textContent='Revisa tu correo. El código caduca en 10 minutos. Puedes solicitar otro en un minuto.';
   codigo.focus();
 } catch(e){mensaje.textContent=e.message;}
 finally {boton.disabled=false;}
};
$('#olvido').onclick=()=>mostrar('recuperar');
form.onsubmit=async e=>{
 e.preventDefault();
 correo.value=correo.value.trim();
 error(nombre,!nombre.disabled&&!nombre.value.trim()?'Escribe tu nombre.':'');
 error(correo,!correo.value?'Escribe tu usuario o correo.':!/^.+@.+\..+$/.test(direccion())?
   (correoDisponible?'Revisa el formato del correo.':'Usa al menos tres letras o números, sin espacios.'):'');
 error(clave,!clave.value.trim()?'Escribe una contraseña.':(!nombre.disabled || restablecer) && [...clave.value].length<15?'Usa al menos 15 caracteres.':'');
 if(!nombre.disabled && !correoDisponible && correo.value.includes('@') && !direccion().endsWith('@example.invalid'))
   error(correo,'Usa una dirección de prueba como nombre@example.invalid.');
 error(codigo,!codigo.disabled && !codigo.value.trim()?'Escribe el código para continuar.':'');
 $('#errorCuenta').hidden=true;
 const invalid=form.querySelector('[aria-invalid=true]');
 if(invalid){invalid.focus();return}
 if (form.inert) return;
 form.inert = true;
 $('#crear').textContent = 'Un momento…';
 try {
   if(restablecer){
     await recuperar(direccion(),clave.value,codigo.value.trim());
     mostrar('acceso');
     $('#mensajeCuenta').hidden=false;
     $('#mensajeCuenta').textContent='Contraseña actualizada. Inicia sesión con la nueva contraseña.';
     form.inert=false;
     return;
   }
   await identificar(!nombre.disabled,nombre.value.trim(),direccion(),clave.value,codigo.value.trim());
 } catch (causa) {
   $('#errorCuenta').textContent=causa.message;
   $('#errorCuenta').hidden=false;
   $('#crear').textContent=restablecer?'Restablecer contraseña':nombre.disabled?'Iniciar sesión':'Crear mi cuenta';
   form.inert=false;
   clearSecret();
 }
};
function clearSecret(){clave.value='';codigo.value='';reveal(false)}
window.addEventListener('pagehide',clearSecret);

const claveVista='nieves.perfil.vista';
let modo=usuaria ? 'perfil' : null, anterior='inicio';
if (usuaria) {
  correo.value=usuaria.correo;
  const saludar=()=>{
    nombre.value=usuaria.nombre;
    const saludo=usuaria.nombre==='Bienvenida'?'Bienvenida':'Hola, '+usuaria.nombre;
    document.getElementById('titulo-inicio').textContent=saludo;
    $('#hello').textContent=saludo;
  };
  saludar();
  document.addEventListener('cambio-nombre',saludar);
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
  if (destino === 'bienvenida') {
    form.reset();
    solicitud.reset();
    ejemplo.hidden=true;
    ejemplo.removeAttribute('href');
    $('#estadoEnlace').textContent='';
    $('#avisoProveedor').hidden=true;
    opciones.inert=false;
  }
  const acceso = destino === 'acceso';
  restablecer=destino==='recuperar';
  const vista = acceso || restablecer ? 'registro' : destino;
  all('section').forEach(el => el.hidden = el.id !== vista);
  if (vista === 'registro') {
    $('#errorCuenta').hidden=true;
    clave.autocomplete=acceso ? 'current-password' : 'new-password';
    clave.placeholder=acceso ? 'Tu contraseña' : 'Mínimo 15 caracteres';
    $('#mensajeCuenta').hidden=true;
    $('#olvido').hidden=!acceso;
    [nombre, correo, clave,codigo].forEach(campo => error(campo));
    $('#regTitle').textContent = acceso ? 'Inicia sesión' : 'Crea tu cuenta';
    $('#regText').textContent = acceso ? 'Retoma tu práctica donde la dejaste.' : 'Guarda tus deseos, tu diario y tus avances en un mismo lugar.';
    nombre.disabled = $('#nombreCampo').hidden = acceso;
    $('#crear').textContent = acceso ? 'Iniciar sesión' : 'Crear mi cuenta';
    $('#question').textContent = acceso ? '¿Es tu primera vez aquí?' : '¿Ya tienes cuenta?';
    $('#alternate').textContent = acceso ? 'Crea tu cuenta' : 'Inicia sesión';
    $('#alternate').dataset.go = acceso ? 'bienvenida' : 'acceso';
    $('#registro header button').dataset.go = modo ? 'perfil' : 'bienvenida';
    const nota=$('#registro .note');
    nota.lastChild.textContent=correoDisponible?'Usa una contraseña exclusiva para las pruebas.':'Elige un usuario de prueba y una contraseña exclusiva. Los datos de invitada se quedan en este navegador.';
    if(acceso && !correoDisponible) nota.lastChild.textContent='Usa tu usuario o la dirección de prueba que elegiste al registrarte.';
    if(restablecer){
      nombre.disabled=$('#nombreCampo').hidden=true;
      $('#regTitle').textContent='Recupera tu cuenta';
      $('#regText').textContent=correoDisponible?'Escribe tu correo y elige una nueva contraseña.':'Escribe tu usuario y elige una nueva contraseña.';
      nota.lastChild.textContent='Usa la clave de un solo uso que guardaste en Privacidad y seguridad.'+(correoDisponible?' Si verificaste tu correo, también puedes pedir un código.':'');
      $('#crear').textContent='Restablecer contraseña';
      $('#registro header button').dataset.go='acceso';
    }
    camposCodigo();
  }
  if (vista === 'perfil') {
    const invitada = modo === 'invitada';
    $('#datos').hidden = invitada;
    $('#greet').textContent=invitada?'Qué bien que estés aquí.':usuaria.metodo==='muestra'?'Cuenta de ejemplo · Solo para esta sesión':'Tu espacio personal';
    $('#verGuardado').hidden=invitada;
    $('#guest').hidden = !invitada;
    $('#estadoCuenta').textContent = invitada ? 'Modo invitada · Los datos de este navegador son compartidos.' : 'Cuenta de pruebas · '+usuarioVisible();
    $('#hello').textContent = nombre.value.trim() && nombre.value!=='Bienvenida' ? 'Hola, ' + nombre.value.trim() : 'Bienvenida';
    $('[data-pop="Mi deseo"] small').textContent = document.getElementById('mi-deseo').textContent || 'Escribir mi deseo';
  }
  window.scrollTo(0, 0);
}

async function verFavoritas(caja) {
  const lista=document.createElement('div');
  lista.className='rows';
  lista.textContent='Cargando…';
  caja.append(lista);
  try{
    const [guardadas,res]=await Promise.all([favoritos(),fetch('/api/contenido/catalogo',{cache:'no-store'})]);
    if(!res.ok)throw Error('No se pudo cargar el catálogo.');
    const catalogo=await res.json();
    lista.replaceChildren();
    if(!guardadas.length)lista.textContent='Pulsa «Guardar en favoritas» en el reproductor para añadir una meditación.';
    for(const a of guardadas){
      const audio=catalogo.find(x=>x.tipo==='audio' && x.id===a.id);
      const b=document.createElement('button');
      b.textContent=(audio?.titulo||a.titulo)+(audio?'':' · No disponible');
      b.disabled=!audio;
      b.onclick=()=>{
        dlg.close();
        abrirReproductor({...audio,fuente:audio.audio|| (async()=>{
          const res=await fetch('/api/contenido/catalogo/'+a.id+'/reproducir',{cache:'no-store'});
          if(!res.ok)throw Error();
          return (await res.json()).url;
        })});
      };
      lista.append(b);
    }
  }catch(e){lista.textContent=e.message;}
}
function detalles(opcion,regreso) {
  if (opcion === 'Mi deseo') {
    navegar('inicio');
    return editarDeseo();
  }
  const enlaces = { 'Mi Panel Visionario': 'panel', 'Conoce a Nieves': 'descubre', Notificaciones: 'notificaciones' };
  if (enlaces[opcion]) return navegar(enlaces[opcion]);
  const caja = $('#detail');
  caja.replaceChildren();
  $('#modalHeading').textContent = opcion;
  if(opcion==='Mi suscripción' && usuaria && stripe) {
    suscripcion(caja,regreso);
  } else if(opcion==='Mis meditaciones favoritas' && usuaria) {
    verFavoritas(caja);
  } else if (opcion==='Mis datos' && usuaria) {
    mostrarDatos(caja,detalles);
  } else if (opcion==='Privacidad y seguridad' && usuaria) {
    opcionesSeguridad(caja,()=>detalles('Ajustes'));
  } else if (opcion === 'Ajustes') {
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
    salir.dataset.go = modo === 'perfil' ? 'salir' : 'bienvenida';
    salir.textContent = modo === 'perfil' ? 'Cerrar sesión' : 'Iniciar sesión';
    caja.append(salir);
  } else {
    const textos = {
      'Privacidad y seguridad': usuaria ? 'Tus datos se guardan en tu cuenta de pruebas. Cierra sesión al terminar en un dispositivo compartido.' : 'Los datos de invitada se guardan en este navegador. Quien use este perfil podrá verlos.',
      'Mis manifestaciones': 'Próximamente podrás registrar aquí tus manifestaciones.',
      'Mi suscripción': usuaria?.premium ? 'Premium de pruebas activo · Sin coste ni renovación. Solo en staging.' : 'Vista previa gratuita',
      'Ayuda y contacto': 'Próximamente podrás consultar las preguntas frecuentes y contactar con el equipo de Nieves.'
    };
    const texto = document.createElement('p');
    texto.textContent = textos[opcion];
    caja.append(texto);
    if (!$('main [data-pop="'+opcion+'"]')) caja.insertAdjacentHTML('beforeend','<button class="link" data-pop="Ajustes">Volver a ajustes</button>');
  }
  if (!dlg.open) dlg.showModal();
}

dlg.addEventListener('close',()=>{ if(!dlg.open)$('#detail').replaceChildren(); });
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

function suscripcion(caja,regreso) {
  function texto(valor) {
    const p=document.createElement('p');
    p.textContent=valor;
    caja.append(p);
    return p;
  }
  if(regreso==='cancelado') texto('Has vuelto sin terminar el pago.');
  if(regreso==='volver' && !usuaria.planStripe) texto('Aún no hemos confirmado el pago. Actualiza la página en unos instantes.');
  if(usuaria.stripeIndisponible) {
    texto('No hemos podido comprobar tu suscripción. Inténtalo más tarde.');
    return;
  }
  const fecha=segundos=>new Date(segundos*1000).toLocaleString('es-ES',{dateStyle:'long',timeStyle:'short'});
  const estado=texto(usuaria.planStripe?'Suscripción '+usuaria.planStripe+' de prueba activa en Stripe.':
    usuaria.premium?'Premium de pruebas activo. Puedes ensayar el pago sin perder tu acceso.':'Elige tu plan Premium de prueba.');
  estado.setAttribute('role','status');
  texto('Solo en staging · Sin cobros reales');
  function opcion(plan,etiqueta,accion='iniciar') {
    const b=document.createElement('button');
    b.className=accion==='cancelar'?'link':'cta';
    b.textContent=etiqueta;
    b.disabled=!stripe.disponible;
    b.onclick=async()=>{
      if(accion==='cancelar' && !confirm('¿Desactivar la renovación? Conservarás Premium hasta el '+fecha(usuaria.stripeHasta)+'. Después no se renovará.'))return;
      const hasta=usuaria.stripeHasta;
      if(accion==='reactivar') {
        if(!hasta || hasta*1000<=Date.now()) return location.reload();
        const precio=importe(stripe.planes[plan]);
        if(!confirm('¿Reactivar la renovación automática? Hoy no se cobra nada. Tu plan '+plan+' se renovará el '+fecha(hasta)+' por '+precio+'.')) return;
      }
      const botones=caja.querySelectorAll('button');
      botones.forEach(el=>el.disabled=true);
      estado.textContent=accion==='iniciar'?'Abriendo Stripe de prueba…':'Actualizando la renovación…';
      try {
        const res=await pagoStripe(plan,accion,hasta);
        if(accion!=='iniciar') {
          if(res.sinRenovacion!==(accion==='cancelar')) return location.reload();
          usuaria.stripeSinRenovacion=res.sinRenovacion;
          usuaria.stripeHasta=res.hasta;
          if(caja.contains(b)) {
            caja.replaceChildren();
            suscripcion(caja);
          }
          return;
        }
        const url=new URL(res.url);
        if(url.origin!=='https://checkout.stripe.com')throw Error('Destino de pago incorrecto.');
        location.assign(url.href);
      } catch(e) {
        estado.textContent=e.message;
        botones.forEach(el=>el.disabled=false);
      }
    };
    caja.append(b);
  }
  const importe=precio=>(precio.centimos/100).toLocaleString('es-ES',{style:'currency',currency:'EUR'});
  if(usuaria.planStripe) {
    if(usuaria.stripeSinRenovacion) {
      estado.textContent='Renovación desactivada. Tu plan '+usuaria.planStripe+' incluye Premium hasta el '+fecha(usuaria.stripeHasta)+'. No habrá más cobros.';
      if(usuaria.stripeHasta*1000>Date.now()) opcion(usuaria.planStripe,'Reactivar renovación automática','reactivar');
    } else {
      texto('Próxima renovación automática el '+fecha(usuaria.stripeHasta)+'.');
      opcion(usuaria.planStripe,'Desactivar renovación automática','cancelar');
    }
    return;
  }
  for(const [plan,precio] of Object.entries(stripe.planes)) {
    opcion(plan,(plan==='mensual'?'Mensual':'Anual')+' · '+importe(precio));
  }
  texto(stripe.disponible?'Usa solo la tarjeta ficticia 4242 4242 4242 4242, una fecha futura y tres cifras de prueba.':'Falta conectar Stripe de prueba. Los precios son de ejemplo.');
}
document.addEventListener('abrir-premium',()=>{
  if(usuaria) detalles('Mi suscripción');
  else mostrar('bienvenida');
});
const regresoStripe=new URLSearchParams(location.search).get('pago');
if(['volver','cancelado'].includes(regresoStripe) && seccionActiva()==='perfil') {
  history.replaceState(null,'','/#perfil');
  if(usuaria && stripe) {
    detalles('Mi suscripción',regresoStripe);
  }
}
