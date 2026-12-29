import { seguridad, salirCuenta } from '../cuenta.js';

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
      ['todas','Cerrar todas las sesiones'],
      ['eliminar','Eliminar mi cuenta']
    ])lista.append(boton(titulo,()=>formulario(accion,titulo),''));
    zona.replaceChildren(elemento('p','Tus datos se guardan en tu cuenta de pruebas. Guarda una clave de recuperación antes de cerrar sesión.'),lista,boton('Volver a ajustes',volver));
  };
  function formulario(accion,titulo) {
    const form=elemento('form');
    const aviso=elemento('p');
    aviso.setAttribute('role','alert');
    const mensajes={
      respaldo:'La nueva clave sustituye a la anterior. Guárdala fuera de la aplicación para recuperar tu cuenta si olvidas tu contraseña.',
      cambiar:'Usa al menos 15 caracteres. Se cerrarán todas tus sesiones y se anulará la clave de recuperación anterior.',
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
    const actual=accion!=='todas' && campo('Contraseña actual','password','current-password');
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
        const codigo=await seguridad(accion,actual.value,nueva?.value,confirmar?.value);
        if(codigo)zona.replaceChildren(elemento('p','Guarda esta clave ahora. Solo se muestra una vez. No la compartas.'),elemento('code',codigo),boton('Ya la he guardado',menu,'cta'));
      }catch(error){aviso.textContent=error.message;}
      finally{form.reset();form.inert=false;}
    };
    zona.replaceChildren(form);
    form.querySelector('input,button')?.focus();
  }
  menu();
}
