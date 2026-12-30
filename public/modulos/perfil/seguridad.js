import { actualizarNombre, copiasCuenta, seguridad, salirCuenta, resumenCuenta, usuaria, usuarioVisible } from '../cuenta.js';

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
    lista.append(boton('Copias de seguridad',()=>mostrarCopias(zona,menu),''));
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
    const privacidad=elemento('details');
    privacidad.append(elemento('summary','Cómo se guardan mis datos'),
      elemento('p','Guardamos tu perfil, tus avances, tus preferencias, el diario y las imágenes de tu panel en Cloudflare para que puedas consultarlos al entrar con tu cuenta. Los datos de invitada se quedan en el navegador.'),
      elemento('p','Una copia puede contener textos y fotos que hayas quitado después. Al eliminar tu cuenta se borran tus datos y las copias de la app. El proveedor puede conservar temporalmente copias técnicas de la base de datos.'));
    zona.replaceChildren(elemento('p',ayuda()),privacidad,lista,boton('Volver a ajustes',volver));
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
      eliminar:'Se borrarán tu cuenta y sus datos, incluidos el diario, el panel, las fotos, los avances y las copias de la app. Se cerrarán todas tus sesiones. No podrás recuperar la cuenta.'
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
  const editor=elemento('div');
  const editar=boton('Editar mi nombre',()=>{
    const anterior=usuaria.nombre;
    const form=elemento('form');
    const label=elemento('label','Nombre que verás en la app');
    const campo=elemento('input');
    campo.autocomplete='given-name';
    campo.maxLength=28;
    campo.required=true;
    campo.value=anterior;
    label.append(campo);
    const aviso=elemento('p');
    aviso.setAttribute('role','alert');
    form.append(label,elemento('p','Tu forma de iniciar sesión se mantendrá igual.'),aviso,
      elemento('button','Guardar nombre','cta'),boton('Cancelar',()=>editor.replaceChildren(editar)));
    form.onsubmit=async e=>{
      e.preventDefault();
      if(form.inert)return;
      form.inert=true;
      aviso.textContent='Guardando…';
      try{
        await actualizarNombre(campo.value,anterior);
        cuenta.textContent=usuaria.nombre+' · '+usuarioVisible();
        editor.replaceChildren(editar,elemento('p','Nombre guardado.'));
      }catch(error){aviso.textContent=error.message;}
      finally{form.inert=false;}
    };
    editor.replaceChildren(form);
    campo.select();
  });
  editor.append(editar);
  zona.append(cuenta,editor,estado);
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

function mostrarCopias(zona,volver){
  const apartados={diario:'Mi Diario',panel:'Panel Visionario',borrador:'Borrador del panel',
    retos:'Retos',deseo:'Mi deseo',camino:'Camino ALMAS',avisos:'Preferencias de avisos'};
  const tipos={manual:'Manual',automatica:'Automática',anterior:'Antes de restaurar'};
  const campo=elemento('label','Apartado');
  const selector=elemento('select');
  for(const [id,texto] of Object.entries(apartados))selector.add(new Option(texto,id));
  campo.append(selector);
  const estado=elemento('p');
  estado.setAttribute('role','status');
  const acciones=elemento('div');
  const atras=boton('Volver a seguridad',volver);
  zona.replaceChildren(elemento('h3','Copias de seguridad'),campo,estado,acciones,
    elemento('p','Antes del primer cambio del día guardamos la versión anterior, si existe. Conservamos una copia de cada tipo por apartado.'),atras);

  async function consultar(mensaje=''){
    const seccion=selector.value;
    selector.disabled=true;
    estado.textContent='Buscando copias…';
    acciones.replaceChildren();
    try{
      const {version,hayDatos,copias}=await copiasCuenta(seccion);
      const manual=copias.find(c=>c.tipo==='manual');
      function confirmar(c){
        const texto=c?'Se sustituirá solo «'+apartados[seccion]+'» por la copia del '+fecha(c)+'. La app volverá a abrirse en tu perfil.':
          'La nueva copia sustituirá la copia manual anterior de este apartado.';
        const aceptar=boton(c?'Restaurar copia':'Sustituir copia',()=>ejecutar(c),'cta');
        acciones.replaceChildren(elemento('p',texto),aceptar,boton('Cancelar',()=>consultar()));
        aceptar.focus();
      }
      async function ejecutar(c){
        if(zona.inert)return;
        zona.inert=true;
        estado.textContent=c?'Restaurando…':'Guardando copia…';
        try{
          await copiasCuenta(seccion,c?{accion:'restaurar',version,tipo:c.tipo,copia:c.version}:
            {accion:'crear',version,copia:manual?.version??null});
          if(!c)await consultar('Copia guardada.');
        }catch(error){
          estado.textContent=error.message;
          acciones.replaceChildren(boton('Actualizar',()=>consultar()));
        }finally{zona.inert=false;}
      }
      const fecha=c=>new Date(c.fecha).toLocaleString('es-ES',{dateStyle:'medium',timeStyle:'short'});
      estado.textContent=mensaje || (copias.length?'Elige la copia que quieres recuperar.':
        hayDatos?'Aún no tienes copias.':'Cuando guardes algo aquí podrás crear una copia.');
      if(copias.length){
        const lista=elemento('div',null,'copias');
        for(const c of copias){
          const b=boton('',()=>confirmar(c),'');
          const texto=elemento('span',tipos[c.tipo]);
          texto.append(elemento('small',fecha(c)));
          b.append(texto,elemento('strong','Restaurar'));
          lista.append(b);
        }
        acciones.append(lista);
      }
      if(hayDatos)acciones.append(boton('Crear copia manual',()=>manual?confirmar():ejecutar(),'cta'));
    }catch(error){
      estado.textContent=error.message;
      acciones.append(boton('Reintentar',()=>consultar()));
    }finally{selector.disabled=false;}
  }
  selector.onchange=()=>consultar();
  consultar();
}
