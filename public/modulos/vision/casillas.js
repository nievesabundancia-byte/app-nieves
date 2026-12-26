// Cada fila indica su peso vertical y los anchos relativos de sus casillas.
// La guía HTML y el lienzo usan las mismas coordenadas, incluso al rotar el móvil.
const filas = {
  vision: [[1,2,2],[1.2,1,2,1],[1,2,2]],
  identidad: [[1,1],[1.2,1],[1,1]],
  deseo: [[2,1],[1,1,1],[1,1,1]],
  bagua: [[1,1,1,1],[1,1,1,1],[1,1,1,1]]
};

function repartir(longitud,pesos,separacion) {
  const margen = longitud*.03;
  const unidad = (longitud-2*margen-separacion*(pesos.length-1))/pesos.reduce((a,b)=>a+b,0);
  let inicio = margen;
  return pesos.map(peso=>{
    const medida = [inicio,unidad*peso];
    inicio += medida[1]+separacion;
    return medida;
  });
}

export function casillas(tipo,ancho) {
  const lineas = filas[tipo];
  const hueco = Math.min(ancho,1920)*.016;
  const alturas = repartir(1920,lineas.map(f=>f[0]),hueco);
  return lineas.flatMap(([, ...pesos],i)=>{
    const [y,h] = alturas[i];
    return repartir(ancho,pesos,hueco).map(([x,w])=>({x,y,w,h}));
  });
}

// Una imagen grande de fondo no debe desactivar las casillas que atraviesa.
export function ocupada(c,elementos) {
  return elementos.some(e=>e.foto && !e.codigo && e.w<=c.w*1.1 && e.h<=c.h*1.1 &&
    Math.abs(e.x+e.w/2-c.x-c.w/2)<c.w/2 && Math.abs(e.y+e.h/2-c.y-c.h/2)<c.h/2);
}

export function recorteCentrado(c,foto) {
  const escala = Math.max(c.w/foto.width,c.h/foto.height);
  const w = Math.min(1,c.w/(foto.width*escala)), h = Math.min(1,c.h/(foto.height*escala));
  return {x:(1-w)/2,y:(1-h)/2,w,h};
}
