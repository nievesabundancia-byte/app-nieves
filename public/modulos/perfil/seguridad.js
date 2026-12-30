import { seguridad, salirCuenta, resumenCuenta, usuaria, usuarioVisible } from '../cuenta.js';

function ayuda(){
  if(usuaria?.metodo==='muestra')return 'Esta cuenta de ejemplo solo está disponible durante esta sesión. Elimínala al terminar la prueba.';
  if(usuaria?.metodo)return 'Para volver a entrar, utiliza '+({apple:'Apple',google:'Google',correo:'tu correo'})[usuaria.metodo]+'.';
  return 'Para recuperar tu cuenta sin correo, genera una clave en Privacidad y seguridad.';
}

function elemento(tipo,texto,clase) {
  const el=document.createElement(tipo);
  if(texto)el.textContent=texto;
  if(clase)el.className=clase;
  return el;
}
function boton(texto,accion,clase='link') {
  const b=elemento('button',texto,clase);
  b.type='button';
  b.onclick=accion;
  return b;
}

export function opcionesSeguridad(caja,volver) {
  const zona=elemento('div');
  zona.id='cuentaExtra';
  caja.replaceChildren(zona);
  const menu=()=>{
    const lista=elemento('div',null,'rows');
    for(const [accion,titulo] of [
      ['respaldo','Generar clave de recuperación'],
      ['cambiar','Cambiar contraseña'],
      ['salir-otras','Cerrar las demás sesiones'],
      ['todas','Cerrar todas las sesiones'],
      ['eliminar','Eliminar mi cuenta']
    ]){
      if(usuaria.metodo && ['respaldo','cambiar'].includes(accion))continue;
      lista.append(boton(titulo,()=>formulario(accion,titulo),''));
    }
    zona.replaceChildren(elemento('p',ayuda()),lista,boton('Volver a ajustes',volver));
  };
  function formulario(accion,titulo) {
    const form=elemento('form');
    const aviso=elemento('p');
    aviso.setAttribute('role','alert');
    const mensajes={
      respaldo:'La nueva clave sustituye a la anterior. Guárdala fuera de la aplicación para recuperar tu cuenta si olvidas tu contraseña.',
      cambiar:'Usa al menos 15 caracteres. Se cerrarán todas tus sesiones y se anulará la clave de recuperación anterior.',
      'salir-otras':'Seguirás conectada aquí. Los demás dispositivos tendrán que iniciar sesión de nuevo.',
      todas:'También tendrás que volver a iniciar sesión en este dispositivo.',
      eliminar:'Se borrarán tu cuenta y sus datos, incluidos el diario, el panel, las fotos y los avances. Esta acción es permanente.'
    };
    form.append(elemento('h3',titulo),elemento('p',mensajes[accion]));
    function campo(texto,tipo,completar) {
      const label=elemento('label',texto);
      const input=elemento('input');
      input.type=tipo;
      input.autocomplete=completar;
      input.maxLength=128;
      input.required=true;
      label.append(input);
      form.append(label);
      return input;
    }
    const actual=!usuaria.metodo && accion!=='todas' && campo('Contraseña actual','password','current-password');
    const nueva=accion==='cambiar' && campo('Nueva contraseña','password','new-password');
    const confirmar=accion==='eliminar' && campo('Escribe ELIMINAR','text','off');
    const enviar=elemento('button',titulo,'cta'+(confirmar?' peligro':''));
    enviar.type='submit';
    form.append(aviso,enviar,boton('Cancelar',menu));
    form.onsubmit=async e=>{
      e.preventDefault();
      if(form.inert)return;
      if(nueva && (!nueva.value.trim() || [...nueva.value].length<15)){
        aviso.textContent='Usa al menos 15 caracteres.';return;
      }
      if(confirmar && confirmar.value!=='ELIMINAR'){aviso.textContent='Escribe ELIMINAR en mayúsculas.';return;}
      form.inert=true;
      aviso.textContent='Un momento…';
      try{
        if(accion==='todas')return await salirCuenta(true);
        const codigo=await seguridad(accion,actual?.value,nueva?.value,confirmar?.value);
        if(accion==='salir-otras'){
          menu();
          zona.prepend(elemento('p','Se han cerrado las demás sesiones.'));
        }
        if(codigo)zona.replaceChildren(elemento('p','Guarda esta clave ahora. Solo se muestra una vez. No la compartas.'),elemento('code',codigo),boton('Ya la he guardado',menu,'cta'));
      }catch(error){aviso.textContent=error.message;}
      finally{form.reset();form.inert=false;}
    };
    zona.replaceChildren(form);
    form.querySelector('input,button')?.focus();
  }
  menu();
}

export async function mostrarDatos(caja,abrir) {
  const zona=elemento('div');
  zona.id='resumen-cuenta';
  const cuenta=elemento('p',usuaria.nombre+' · '+usuarioVisible());
  const estado=elemento('p','Consultando tu cuenta…');
  estado.setAttribute('role','status');
  zona.append(cuenta,estado);
  caja.replaceChildren(zona);
  try {
    const d=await resumenCuenta();
    estado.textContent='Guardado en tu cuenta';
    const lista=elemento('dl');
    const guardado=v=>v?'Guardado':'Sin guardar';
    for (const [titulo,valor] of [
      ['Mi deseo',guardado(d.deseo)],
      ['Camino ALMAS',d.camino===null?'Sin empezar':d.camino+' de 10 días'],
      ['Cartas recibidas',d.cartas],['Retos con progreso',d.retos],
      ['Entradas de diario',d.entradas],['Borradores del diario',d.borradores],
      ['Panel Visionario',d.borrador?(d.panel?'Panel y borrador':'Borrador'):guardado(d.panel)],
      ['Audios guardados',d.audios],['Preferencias de avisos',d.avisos?'Guardadas':'Sin guardar'],
      ['Sesiones abiertas',d.sesiones]
    ]) lista.append(elemento('dt',titulo),elemento('dd',String(valor)));
    zona.append(lista,elemento('p',d.respaldo?'Tienes una clave de recuperación activa.':ayuda()),
      boton('Privacidad y seguridad',()=>abrir('Privacidad y seguridad'),'cta'));
  }catch(error){estado.textContent=error.message;}
  zona.append(boton('Actualizar',()=>mostrarDatos(caja,abrir)),boton('Volver a ajustes',()=>abrir('Ajustes')));
}
