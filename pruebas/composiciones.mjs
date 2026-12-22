import assert from 'node:assert/strict';
import { casillas, ocupada, recorteCentrado } from '../public/modulos/vision/casillas.js';
import { estilos } from '../public/modulos/vision/composiciones.js';
import { organizar } from '../public/modulos/vision/lienzo.js';
import { esquinas } from '../public/modulos/vision/gestos.js';
import { cambiarFormato, anchoPanel, exportar } from '../public/modulos/vision/formatos.js';

for (const cantidad of [1, 2, 3, 6, 10, 14]) {
  for (const ratios of [[1], [.6], [1.6], [.65, 1.56, 1, 1.86, .75]]) {
    const fotos = new Map(Array.from({length:cantidad}, (_,i) =>
      [String(i), {width:ratios[i % ratios.length], height:1}]));
    const distribuciones = new Set();
    for (const estilo of Object.keys(estilos)) {
      const elementos = [...fotos.keys()].map(foto=>({foto}));
      organizar(elementos,estilo,fotos);
      assert.equal(elementos.length,cantidad);
      distribuciones.add(JSON.stringify(elementos.map(e=>[e.x,e.y,e.w,e.h,e.giro])));
      if (cantidad>=3) {
        const area = elementos.reduce((s,e)=>s+e.w*e.h,0);
        assert(area > 1080*1920*.5, estilo+' deja demasiado espacio libre');
      }
      const panel = {elementos, formato:'movil'};
      for (const formato of ['movil','ordenador','a4','movil']) {
        cambiarFormato(panel,formato);
        for (const e of elementos) {
          assert(Math.abs(e.w/e.h - fotos.get(e.foto).width)<1e-6);
          for (const {x,y} of esquinas(e)) {
            assert(x>=-.01 && x<=anchoPanel(formato)+.01 && y>=-.01 && y<=1920.01);
          }
        }
      }
    }
    if (cantidad>=3) assert.equal(distribuciones.size,4);
  }
}

// Las zonas se calculan sobre el lienzo, independientemente de la pantalla.
for (const formato of ['movil','ordenador','a4']) {
  const ancho = anchoPanel(formato);
  for (const [tipo,n] of Object.entries({vision:7,identidad:3,deseo:5,bagua:9})) {
    const zonas = casillas(tipo,ancho);
    assert.equal(zonas.length,n);
    for (const c of zonas) {
      assert(c.x>0 && c.y>0 && c.x+c.w<ancho && c.y+c.h<1920);
      assert(ocupada(c,[{...c,foto:'foto'}]));
      assert(!ocupada(c,[{...c,foto:'codigo',codigo:'a'},{...c,texto:'Una intención'}]));
      for (const otra of zonas) {
        if (otra===c) continue;
        assert(c.x+c.w<=otra.x || otra.x+otra.w<=c.x || c.y+c.h<=otra.y || otra.y+otra.h<=c.y);
        assert(!ocupada(c,[{...otra,foto:'foto'}]));
      }
      for (const [width,height] of [[1200,600],[640,1500],[800,800]]) {
        const r = recorteCentrado(c,{width,height});
        assert(r.x>=0 && r.y>=0 && r.x+r.w<=1 && r.y+r.h<=1);
        assert(Math.abs(r.w*width/(r.h*height)-c.w/c.h)<1e-8);
        assert.equal(r.x+r.w/2,.5);
        assert.equal(r.y+r.h/2,.5);
      }
    }
  }
}

// Una sesión caducada no debe llegar a la codificación del PNG.
globalThis.fetch = async()=>Response.json({premium:false},{status:403});
assert.equal(await exportar({toBlob:()=>assert.fail('Descarga sin permiso')},'Panel'),false);
console.log('Plantillas, proporciones, límites del lienzo y bloqueo de descarga correctos.');
