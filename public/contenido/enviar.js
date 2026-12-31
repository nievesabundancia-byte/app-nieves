import { origen, destino, preparar, necesarios, archivoParaDestino, consultar } from './traspaso.js';

// Activar solo tras desplegar la página privada de recepción en producción.
const receptorActivo = false;

export function enviar(item, biblioteca, aviso) {
  if (receptorActivo) return abrir(item,aviso);
  const dialogo = document.createElement('dialog');
  const titulo = document.createElement('h2');
  titulo.id = 'titulo-traspaso';
  titulo.textContent = 'Pasar a producción';
  dialogo.setAttribute('aria-labelledby',titulo.id);
  const lista = document.createElement('ul');
  const texto = document.createElement('p');
  try {
    for (const x of preparar(item.id,biblioteca)) {
      const li = document.createElement('li');
      li.textContent = [x.titulo, x.tipo === 'audio' ? 'Audio' : x.dias.length+' días',
        x.acceso === 'premium' ? 'Premium' : 'Gratuito'].join(' · ');
      lista.append(li);
    }
    texto.textContent = 'Vista previa. Falta activar la recepción en producción. No se ha copiado nada.';
  } catch (error) {
    texto.textContent = error.message;
  }
  const cerrar = document.createElement('button');
  cerrar.className = 'accion';
  cerrar.textContent = 'Cerrar';
  cerrar.onclick = () => dialogo.close();
  dialogo.onclose = () => dialogo.remove();
  dialogo.append(titulo,lista,texto,cerrar);
  document.body.append(dialogo);
  dialogo.showModal();
}

function abrir(item, aviso) {
  if (location.origin !== origen) return;
  const ventana = window.open(destino+'/contenido/recibir/', '_blank');
  if (!ventana) {
    aviso.textContent = 'Permite abrir la pestaña del panel de producción y vuelve a intentarlo.';
    aviso.scrollIntoView({block:'nearest'});
    return;
  }
  aviso.textContent = 'Confirma la publicación en la nueva pestaña. Mantén esta abierta.';
  aviso.scrollIntoView({block:'nearest'});
  let conectado = false;
  const fin = () => {
    window.removeEventListener('message', recibir);
    clearInterval(reloj);
  };
  const limite = Date.now()+300000;
  const reloj = setInterval(() => {
    if (ventana.closed || (!conectado && Date.now()>limite)) {
      aviso.textContent = 'Conexión cerrada. Comprueba el catálogo antes de reintentar.';
      fin();
    }
  },1500);
  async function recibir(e) {
    if (e.origin !== destino || e.source !== ventana || e.data?.tipo !== 'nieves-recibir' || conectado || !e.ports[0]) return;
    conectado = true;
    const canal = e.ports[0];
    try {
      const fichas = preparar(item.id,await consultar());
      if (fichas.at(-1).revision !== item.revision) throw Error('La ficha cambió. Actualiza la biblioteca.');
      const permitidos = necesarios(fichas);
      canal.onmessage = async ({data}) => {
        if (data.fin) {
          aviso.textContent = data.ok ? '«'+item.titulo+'» ya está en producción.' : 'Operación cerrada. Revisa el catálogo de producción.';
          canal.close();
          fin();
          return;
        }
        try {
          if (!permitidos.has(data.clave)) throw Error('Archivo ajeno a esta selección.');
          const archivo = await archivoParaDestino(data.clave,data.etiqueta);
          canal.postMessage({id:data.id,archivo});
        } catch (error) {
          canal.postMessage({id:data.id,error:error.message});
        }
      };
      canal.postMessage({id:item.id,fichas});
    } catch (error) {
      aviso.textContent = error.message;
      canal.postMessage({error:error.message});
      fin();
    }
  }
  window.addEventListener('message',recibir);
}
