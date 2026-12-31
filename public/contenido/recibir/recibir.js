import { origen, destino, preparar, comparar, consultar, transferir } from '../traspaso.js';
const el = id => document.getElementById(id);
const informar = texto => { el('aviso').textContent = texto; };
const {port1:canal, port2:puente} = new MessageChannel();
function recibir(id, espera) {
  return new Promise((resolve,reject) => {
    const reloj = setTimeout(() => {
      canal.onmessage = null;
      reject(Error('Se perdió la conexión. Inicia de nuevo desde el panel de pruebas.'));
    },espera);
    canal.onmessage = ({data}) => {
      if (data.id !== id && id !== undefined) return;
      clearTimeout(reloj);
      canal.onmessage = null;
      if (data.error) reject(Error(data.error));
      else resolve(data);
    };
  });
}
async function solicitar(clave, etiqueta) {
  const id = crypto.randomUUID();
  const resultado = recibir(id,180000);
  canal.postMessage({id,clave,etiqueta});
  return (await resultado).archivo;
}
function terminar(texto,ok=false) {
  informar(texto);
  el('resumen').hidden = true;
  el('volver').hidden = false;
  canal.postMessage({fin:true,ok});
  canal.close();
}
function fila(lista,texto) {
  const li = document.createElement('li');
  li.textContent = texto;
  lista.append(li);
}
async function iniciar() {
  if (location.origin !== destino || !window.opener || window.top !== window)
    throw Error('Usa «Pasar a producción» desde el panel de pruebas.');
  const mensaje = recibir(undefined,30000);
  window.opener.postMessage({tipo:'nieves-recibir'},origen,[puente]);
  const {id,fichas:datos} = await mensaje;
  const fichas = preparar(id,datos);
  const principal = fichas.at(-1);
  const plan = comparar(fichas,await consultar());
  if (plan.every(p => p.paso === 'Reutilizar')) return terminar('«'+principal.titulo+'» ya está en producción. No se ha duplicado.',true);
  el('titulo').textContent = principal.titulo;
  el('descripcion').textContent = principal.descripcion;
  for (const {ficha:x,paso} of plan) {
    const tipo = x.tipo === 'audio' ? 'Audio' : 'Reto de '+x.dias.length+' días';
    fila(el('lista'),[paso,tipo,x.titulo,x.acceso==='premium'?'Premium':'Gratuito'].join(' · '));
  }
  if (principal.tipo === 'reto') {
    el('programa').hidden = false;
    for (const d of principal.dias) fila(el('programa').querySelector('ol'),d.titulo+' · '+(d.resumen || d.texto));
  }
  informar('Desde pruebas a producción. Todavía no se ha copiado nada.');
  el('resumen').hidden = false;
  el('cancelar').onclick = () => terminar('Cancelado. No se ha publicado nada.');
  el('confirmar').onclick = async () => {
    el('cancelar').disabled = el('confirmar').disabled = true;
    try {
      await transferir(fichas,solicitar,informar);
      terminar('«'+principal.titulo+'» ya está en producción.',true);
    } catch (error) {
      informar(error.message+' Puede haber borradores o audios ya publicados. Al reintentar se reutilizarán.');
      el('confirmar').textContent = 'Reintentar publicación';
      el('cancelar').textContent = 'Cerrar';
      el('cancelar').onclick = () => terminar('Comprueba las fichas en el catálogo de producción.');
      el('cancelar').disabled = el('confirmar').disabled = false;
    }
  };
}
iniciar().catch(error => terminar(error.message+' Vuelve al panel de pruebas para reintentar.'));
