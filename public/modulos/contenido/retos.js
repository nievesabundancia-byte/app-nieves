import { navegar, seccionActiva } from '../navegacion.js';
import { usuaria, abrirRegistro } from '../cuenta.js';
import { boton, nodo, duracion } from './vista-reto.js';
import { abrirReproductor } from './reproductor.js';
import { actividades, calendario, ficha, portadaReto } from './programa.js';

const lista=document.querySelector('#retos-catalogo');
const api='/api/contenido/catalogo';
const clave='nieves.retos.v1';
const aviso=nodo('p','','r-aviso');
aviso.setAttribute('role','status');
lista.before(aviso);
const hoy=()=>new Date().toLocaleDateString('sv-SE');
const fecha=f=>new Date(f+'T12:00').toLocaleDateString('es-ES',{day:'numeric',month:'short'});
const proximamente=r=>r.inicio && r.inicio>hoy();
const fechas=r=>[r.inicio && fecha(r.inicio),r.fin && fecha(r.fin)].filter(Boolean).join(' – ');
const avance=(r,p)=>Math.round(p.hechos.length/r.duracionDias*100);
const siguiente=(r,p)=>Math.max(0,r.dias.findIndex((_,j)=>!p.hechos.includes(j)));
const progreso=r=>r.dias?.length ? estado[r.id] : undefined;
const activos=()=>retos.filter(r=>progreso(r) && !progreso(r).fin);
const diaActual=(r,p)=>!r.progresivo && r.dias[p.dia] ? p.dia : siguiente(r,p);
let retos=[],catalogo=[],estado={},registro,ocupado=false,primero=true,vista='lista',pendiente;
const elegidos=new Map();
let premium=usuaria?.premium;
async function pedir(ruta='') {
  const res=await fetch(api+ruta,{cache:'no-store',redirect:'error'});
  const data=await res.json();
  if(!res.ok) throw Object.assign(Error(data.error||'No se pudo abrir el reto.'),{status:res.status});
  if(!ruta && res.headers.has('X-Nieves-Premium')) premium=res.headers.get('X-Nieves-Premium')==='1';
  return data;
}
function error(e) {
  aviso.textContent=e.message;
  aviso.scrollIntoView({block:'center'});
}
async function operar(fn) {
  if(ocupado) return;
  ocupado=true;
  aviso.textContent='';
  lista.inert=true;
  try { await fn(); } catch(e) { error(e); }
  finally { ocupado=false; lista.inert=false; }
}
async function guardar(r,p) {
  const copia={...estado};
  if(p) copia[r.id]=p;
  else delete copia[r.id];
  if(usuaria) estado=(await registro.escribir(copia)).valor;
  else {
    localStorage.setItem(clave,JSON.stringify(copia));
    estado=copia;
  }
  accesos();
}
function mostrar(nombre,...elementos) {
  vista=nombre;
  lista.replaceChildren(...elementos);
  if(seccionActiva()==='retos') window.scrollTo(0,0);
}
function accesos() {
  for(const enlace of document.querySelectorAll('a.retos-inicio')) {
    enlace.parentElement.querySelector('.r-continuar')?.remove();
    const [r]=activos();
    if(!r) continue;
    const p=estado[r.id];
    const c=boton('',()=>{navegar('retos');enfocar(r);},'r-continuar');
    c.append(nodo('small','Continúa tu reto'),nodo('strong',r.titulo),
      nodo('span','Día '+(diaActual(r,p)+1)+' de '+r.duracionDias+' · '+avance(r,p)+' % →'));
    enlace.before(c);
  }
  actualizarHora();
  const perfil=document.querySelector('#cuenta')?.shadowRoot?.querySelector('#historial-retos');
  if(perfil) {
    perfil.replaceChildren();
    const historial=Object.values(estado).flatMap(r=>r.historial.map(f=>[f,r.titulo])).sort((a,b)=>b[0].localeCompare(a[0]));
    if(historial.length) perfil.append(nodo('h3','Mis retos completados'));
    for(const [f,t] of historial) perfil.append(nodo('p',t+' · '+new Date(f).toLocaleDateString('es-ES')));
  }
}
function enfocar(r) {
  principal();
  lista.querySelector('[data-reto="'+r.id+'"]')?.scrollIntoView({block:'center'});
}
function portada(r,hero=false) {
  const p=progreso(r);
  const b=portadaReto(r,hero?'horizontal':'vertical',()=>presentar(r));
  const tag=p?.fin?'✓ Completado':p?'En curso · '+avance(r,p)+' %':proximamente(r)?'Próximamente':r.nuevo?'Nuevo':hero?'Reto destacado':'';
  if(tag) b.append(nodo('small',tag,'r-etiqueta'+(p?.fin?' oro':'')));
  b.append(nodo('strong',r.titulo),nodo('span',[r.duracionDias+' días',fechas(r),r.acceso==='premium'?'Premium':''].filter(Boolean).join(' · ')));
  if(hero) b.append(nodo('b','Ver reto →','r-cta'));
  return b;
}
function grupo(titulo,items) {
  if(!items.length) return;
  const cuadricula=nodo('div','','r-grid');
  for(const r of items) cuadricula.append(portada(r));
  lista.append(nodo('h2',titulo,'r-seccion'),cuadricula);
}
function principal() {
  mostrar('lista');
  const destacado=retos.find(r=>r.destacado && !progreso(r) && (!r.fin||r.fin>=hoy()));
  if(destacado) lista.append(portada(destacado,true));
  for(const r of activos()) {
    const p=estado[r.id];
    const i=elegidos.get(r.id)??diaActual(r,p);
    const caja=calendario(r,p,i,j=>operar(async()=>{
      if(!r.progresivo) await guardar(r,{...p,dia:j});
      elegidos.set(r.id,j);
      enfocar(r);
    }),()=>plan(r,i));
    caja.dataset.reto=r.id;
    const opciones=nodo('details','','r-opciones');
    const summary=nodo('summary','•••');
    summary.setAttribute('aria-label','Opciones de '+r.titulo);
    const menu=nodo('div');
    menu.append(boton('Ver programa',()=>presentar(r),''),
      boton('Recordatorio',()=>recordar(r),''),
      boton('Reiniciar reto',()=>reiniciar(r),''),
      boton('Abandonar reto',()=>abandonar(r),''));
    opciones.append(summary,menu);
    caja.prepend(opciones);
    caja.querySelector('small:not(.r-dias small)').prepend('En curso · ');
    if(p.hora) caja.append(nodo('p','Recordatorio en la app · '+p.hora));
    lista.append(caja);
  }
  grupo(activos().length||destacado?'Explora más retos':'Elige tu reto',retos.filter(r=>!progreso(r) && r!==destacado));
  grupo('Mis retos completados',retos.filter(r=>progreso(r)?.fin));
  if(!retos.length) lista.append(nodo('p','Próximamente'));
  lista.append(boton('Actualizar retos',cargar,'r-actualizar'));
}
function recordar(r) {
  const p=estado[r.id];
  const hora=nodo('input');
  hora.type='time'; hora.value=p.hora||'09:00';
  hora.setAttribute('aria-label','Hora del recordatorio');
  const ajustar=valor=>operar(async()=>{await guardar(r,{...p,hora:valor});enfocar(r);});
  mostrar('aviso',boton('Volver',()=>enfocar(r),''),nodo('h2',r.titulo),
    nodo('p','Te lo recordaremos en Inicio a partir de esta hora mientras uses la app.'),hora,
    boton('Guardar hora',()=>ajustar(hora.value)),boton('Quitar recordatorio',()=>ajustar(''),''));
}
function actualizarHora(){
  const ahora=new Date();
  const hh=ahora.toTimeString().slice(0,5);
  const r=activos().find(r=>estado[r.id].hora && estado[r.id].hora<=hh && estado[r.id].ultima!==hoy());
  document.querySelectorAll('.r-recordar').forEach(el=>el.remove());
  if(r) for(const c of document.querySelectorAll('.r-continuar')) c.before(boton('Es tu momento · '+r.titulo,()=>{navegar('retos');enfocar(r);},'r-recordar'));
}
setInterval(()=>{if(!document.hidden && seccionActiva()==='inicio') actualizarHora();},60000);
function reiniciar(r) {
  if(confirm('¿Volver al primer día? Se reiniciará tu progreso actual.')) unirse(r,0,true);
}
function abandonar(r) {
  if(!confirm('¿Abandonar este reto y descartar el avance actual?'))return;
  operar(async()=>{
    const p=estado[r.id];
    await guardar(r,p.historial.length?{...p,hechos:r.dias.map((_,j)=>j),fin:p.historial.at(-1)}:null);
    elegidos.delete(r.id);
    principal();
  });
}
function unirse(r,i=0,reinicio=false) {
  operar(async()=>{
    if(!r.dias) {
      try { Object.assign(r,await pedir('/'+r.id)); }
      catch(e) {
        if(e.status!==403)throw e;
        if(r.acceso!=='premium') throw e;
        if(premium || usuaria?.premium) throw Error('No hemos podido confirmar tu acceso Premium. Vuelve a iniciar sesión para comprobarlo.');
        premium=false;
        presentar(r);
        lista.querySelector('.r-acciones').scrollIntoView({block:'center'});
        return;
      }
    }
    if(!r.dias?.length) throw Error('Este reto aún no tiene días disponibles.');
    const previo=estado[r.id];
    const dia=!r.progresivo && r.dias[i] ? i : 0;
    if(!previo || reinicio) {
      await guardar(r,{titulo:r.titulo,hechos:[],historial:previo?.historial||[],dia});
      aviso.textContent=reinicio?'Reto reiniciado.':'Te has unido a «'+r.titulo+'».';
    } else if(previo.fin) return presentar(r);
    else if(!r.progresivo && previo.dia!==dia) await guardar(r,{...previo,dia});
    elegidos.delete(r.id);
    enfocar(r);
  });
}
async function compartir(r,logro=false) {
  const url=location.origin+'/?reto='+r.id+'#retos';
  const text=(logro?'¡He completado ':'Te invito a ')+r.titulo+' · Manifiesta con Nieves';
  try {
    if(navigator.share) await navigator.share({text,url});
    else {await navigator.clipboard.writeText(text+' '+url);alert('Enlace copiado');}
  } catch(e) { if(e.name!=='AbortError') prompt('Copia este enlace',url); }
}
function ofrecerPremium(r) {
  const panel=nodo('dialog','','r-premium');
  panel.setAttribute('aria-labelledby','titulo-premium');
  const titulo=nodo('h2','Manifiesta con Nieves Premium');
  titulo.id='titulo-premium';
  const volver=boton('Volver al reto',()=>panel.close(),'');
  panel.append(titulo,nodo('p','Disfruta de todos los días de «'+r.titulo+'», los demás retos Premium y las meditaciones exclusivas.'),
    nodo('p','Crea varios paneles visionarios y descárgalos cuando quieras.'),
    nodo('small','Vista previa · Sin cobros'),
    boton('Sí, quiero ser Premium',()=>{
      panel.replaceChildren(titulo,nodo('p','La suscripción todavía no está disponible.'),
        nodo('p','No se ha realizado ningún cobro ni se ha cambiado tu cuenta.','r-acceso'),volver);
      volver.focus();
    }),volver);
  document.querySelector('#retos').append(panel);
  panel.addEventListener('close',()=>panel.remove(),{once:true});
  panel.showModal();
}
function invitar(r) {
  const b=boton('Invitar a una amiga',()=>compartir(r),'r-invitar');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const uso=document.createElementNS(svg.namespaceURI,'use');
  uso.setAttribute('href','#icono-compartir');
  svg.setAttribute('aria-hidden','true');
  svg.append(uso);
  b.prepend(svg);
  return b;
}
function presentar(r) {
  let elegido=0;
  const previo=progreso(r);
  const inicial=previo && !previo.fin ? diaActual(r,previo) : 0;
  const c=ficha(r,{inicial,seleccionar:i=>{elegido=i;}});
  const a=c.querySelector('.r-acciones');
  const p=progreso(r);
  if(p?.fin) {
    a.append(boton('Volver a disfrutar del reto',()=>reiniciar(r)),boton('Compartir mi logro',()=>compartir(r,true),''));
    c.querySelectorAll('li').forEach((li,i)=>li.append(boton('Repasar',()=>plan(r,i),'')));
  } else if(p) a.append(boton('Continuar mi reto',()=>unirse(r,elegido)));
  else if(proximamente(r)||r.fin && r.fin<hoy()) a.append(nodo('b',proximamente(r)?'Empieza el '+fecha(r.inicio):'Inscripción cerrada'));
  else if(r.acceso==='premium' && premium===false) {
    if(usuaria?.premium) a.append(nodo('p','Vuelve a iniciar sesión para confirmar tu acceso Premium.','r-acceso'),boton('Ir a mi perfil',()=>navegar('perfil')));
    else a.append(nodo('p','Este reto forma parte de Manifiesta con Nieves Premium.','r-acceso'),
      boton('Desbloquear con Premium',()=>ofrecerPremium(r)));
  }
  else a.append(boton('Unirme al reto',()=>unirse(r,elegido)));
  if(fechas(r)) a.prepend(nodo('p',fechas(r)));
  a.append(invitar(r));
  mostrar('ficha',boton('‹ Volver a Retos',principal,''),c);
}
function diario(r,i,pregunta) {
  navegar('diario');
  document.dispatchEvent(new CustomEvent('diario-reto',{detail:{clave:r.id+'-'+i,pregunta:r.titulo+' · '+pregunta}}));
}
function plan(r,i,paso=-1) {
  const d=r.dias[i],p=estado[r.id],items=actividades(d);
  const c=nodo('article','','r-plan');
  const cerrar=()=>p.fin?presentar(r):enfocar(r);
  const volver=()=>plan(r,i);
  c.append(boton(paso<0?'‹ Volver al reto':'‹ Plan del día',paso<0?cerrar:volver,''),
    nodo('small',r.titulo),nodo('h2','Día '+(i+1)+' · '+d.titulo),nodo('p',d.resumen||''));
  const cambiar=()=>completar(r,i);
  const hecho=p.hechos.includes(i);
  const terminar=()=>boton(hecho?'Marcar como pendiente':'Completar día',cambiar,hecho?'':'accion');
  const ir=j=>plan(r,i,j);
  if(paso<0) {
    items.forEach((act,j)=>{
      const audio=catalogo.find(x=>x.id===act.audio);
      const b=boton(act.titulo||audio?.titulo||act.tipo,()=>ir(j),'r-actividad');
      b.append(nodo('small',audio?duracion(audio.duracion)+' ›':'›'));
      c.append(b);
    });
    if(items.length)c.append(boton('Continuar',()=>ir(0)));
    c.append(terminar());
  } else {
    const a=items[paso];
    c.append(nodo('h3',a.titulo||'Práctica'),nodo('p',a.texto||'','texto-contenido'));
    if(a.tipo==='audio') {
      const audio=catalogo.find(x=>x.id===a.audio);
      if(audio)c.append(boton('Escuchar · '+duracion(audio.duracion),()=>abrirReproductor({...audio,
        fuente:audio.audio|| (async()=>(await pedir('/'+a.audio+'/reproducir')).url)})));
    }
    if(a.tipo==='ejercicio') c.append(boton('Escribir en mi diario',()=>diario(r,i+'-'+paso,a.texto),'r-actividad'));
    c.append(paso+1<items.length?boton('Siguiente actividad',()=>ir(paso+1)):hecho?boton('Volver al reto',cerrar):terminar());
  }
  mostrar('plan',c);
}
function completar(r,i) {
  operar(async()=>{
    const p=structuredClone(estado[r.id]);
    delete p.dia;
    const deshacer=p.hechos.includes(i);
    if(deshacer) {
      p.hechos=p.hechos.filter(j=>j!==i);
      if(p.fin) p.historial.pop();
      delete p.fin;
      delete p.ultima;
    } else {
      p.hechos.push(i);
      p.ultima=hoy();
      if(p.hechos.length===r.dias.length) {
        p.fin=new Date().toISOString();
        p.historial.push(p.fin);
      }
    }
    await guardar(r,p);
    elegidos.delete(r.id);
    if(deshacer) enfocar(r);
    else { principal(); celebrar(r,i,p); }
  });
}
function celebrar(r,i,p) {
  const dlg=nodo('dialog','','r-fiesta');
  const nombre=usuaria?.nombre?.split(' ')[0];
  const logo=nodo('img');
  logo.src='/assets/logo-nieves-app.webp';logo.alt='Nieves';
  const cerrar=()=>dlg.close();
  const salir=fn=>()=>{cerrar();fn();};
  const fin=!!p.fin;
  const medalla=nodo('div',fin?'Reto':'Día','r-medalla');
  medalla.append(nodo('strong',fin?r.dias.length+'/'+r.dias.length:i+1),nodo('b','✓'));
  dlg.append(boton('×',cerrar,'r-cerrar'),logo,nodo('h2',r.titulo),medalla,
    nodo('h3',(fin?'¡Lo has conseguido':'¡Enhorabuena')+(nombre?', '+nombre:'')+'!'),
    nodo('p',fin?r.final||'Has completado el reto. Tómate un momento para recordar cuánto has aprendido.':
      r.dias[i].felicitacion||'Hoy has hecho un espacio para ti. Respira y reconoce tu avance.'),
    nodo('b',p.hechos.length+' de '+r.dias.length+' días completados · '+avance(r,p)+' %'));
  if(fin) dlg.append(nodo('p','Con amor, Nieves'),boton('Compartir mi logro',()=>compartir(r,true)));
  dlg.append(boton(fin?'Registrar mi experiencia':'Escribir en mi diario',salir(()=>diario(r,fin?'final':i,fin?'¿Qué ha cambiado en mí?':'Día '+(i+1)+' · ¿Qué me llevo de hoy?')),fin?'':'accion'),
    boton(fin?'Descubrir otro reto':'Volver a mi reto',salir(()=>fin?principal():enfocar(r)),fin?'accion':''),
    boton('Marcar como pendiente',salir(()=>completar(r,i)),''));
  if(fin)dlg.classList.add('r-final');
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for(let n=0;n<(fin?64:28);n++) {
      const luz=nodo('i');
      luz.style.cssText='left:'+((n*37)%100)+'%;animation-delay:'+((n*13)%21)/12+'s';
      dlg.append(luz);
    }
  }
  document.body.append(dlg);
  dlg.onclose=()=>dlg.remove();
  dlg.showModal();
}
async function cargar() {
  if(pendiente)return pendiente;
  pendiente=operar(async()=>{
    const [items,reg]=await Promise.all([pedir(),usuaria?abrirRegistro('retos'):null]);
    registro=reg;
    elegidos.clear();
    estado=usuaria?reg.valor||{}:JSON.parse(localStorage.getItem(clave)||'{}');
    catalogo=items;
    retos=items.filter(x=>x.tipo==='reto').sort((a,b)=>(a.orden||0)-(b.orden||0));
    if(document.documentElement.hasAttribute('data-pruebas')) retos.push(...(await import('./ejemplos.js')).ejemplos);
    const visibles=await Promise.all(retos.map(async r=>{
      if(!estado[r.id] || r.dias)return r;
      try { return {...r,...await pedir('/'+r.id)}; }
      catch(e) { if(e.status!==403) aviso.textContent='Hay un reto que no se pudo abrir. Actualiza para intentarlo de nuevo.';return r; }
    }));
    retos=visibles.filter(Boolean);
    primero=false;
    accesos();
    actualizarHora();
    if(vista==='lista')principal();
    const invitacion=new URLSearchParams(location.search).get('reto');
    const destino=retos.find(r=>r.id===invitacion);
    if(destino && seccionActiva()==='retos'){
      history.replaceState(null,'',location.pathname+'#retos');
      presentar(destino);
    }
  }).finally(()=>{pendiente=null;});
  await pendiente;
  if(primero)lista.replaceChildren(boton('Reintentar',cargar));
}
function activar(){
  if(primero && ['retos','inicio','perfil'].includes(seccionActiva())) cargar();
  else if(usuaria && !ocupado && vista==='lista' && ['inicio','retos','perfil'].includes(seccionActiva())) cargar();
  if(!primero && seccionActiva()==='perfil')accesos();
  if(seccionActiva()==='inicio') actualizarHora();
}
document.querySelector('#contenido').addEventListener('cambioseccion',activar);
activar();
