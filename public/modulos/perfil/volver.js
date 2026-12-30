const parametros=new URLSearchParams(location.hash.slice(1));
history.replaceState(null,'',location.pathname);
const boton=document.querySelector('button');
const estado=document.querySelector('[role=status]');
const proveedor=parametros.get('proveedor');
async function terminar(){
  boton.disabled=true;
  estado.textContent='Comprobando tu acceso…';
  try{
    const r=await fetch('/api/cuenta/confirmar',{
      method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({proveedor,state:parametros.get('state'),code:parametros.get('code')}),
      signal:AbortSignal.timeout(25000)
    });
    const datos=await r.json();
    if(!r.ok || !datos.ok){
      boton.hidden=true;
      estado.textContent=datos.error||'Vuelve a solicitar el enlace.';
      return;
    }
    try{sessionStorage.removeItem('nieves.perfil.vista');}catch{}
    if('BroadcastChannel' in window)new BroadcastChannel('nieves-sesion').postMessage('cambio');
    location.replace('/#inicio');
  }catch{
    estado.textContent='No pudimos confirmar el acceso. Vuelve a la app y comprueba tu conexión.';
    boton.hidden=true;
  }
}
if(!parametros.get('state')) estado.textContent='Acceso cancelado o enlace caducado. Vuelve a la app para intentarlo de nuevo.';
else if(['google','apple'].includes(proveedor)) terminar();
else {
  estado.textContent=proveedor==='muestra'?'Ejemplo de pruebas. Se creará una cuenta nueva con datos ficticios. Al cerrar sesión perderás el acceso.':
    'Si pediste este enlace, pulsa el botón para continuar. Solo puedes usarlo una vez.';
  boton.hidden=false;
  boton.onclick=terminar;
}
