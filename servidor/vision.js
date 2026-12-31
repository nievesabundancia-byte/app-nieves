// Solo contenido aprobado. Los ID de audio pertenecen al catálogo publicado.
export const audios = {
  bienvenida: null, deseo: null, imagenes: null, composicion: null, decretos: null,
  express: null, profunda: null
};
export const decretos = []; // { id, texto, etiquetas: string[], acceso: 'gratis' | 'premium' }
export const codigos = [];  // { id, titulo, archivo, acceso } en MEDIA_PRIVADA/vision/

export function recursos(premium,env) {
  const permitido = item => item.acceso === 'gratis' || premium;
  return {
    audios: { ...audios, profunda: premium ? audios.profunda : null },
    decretos: decretos.filter(permitido),
    codigos: codigos.filter(permitido).map(({id,titulo})=>({id,titulo})),
    suscripcion: env.VISION_SUSCRIPCION_URL?.startsWith('https://') ? env.VISION_SUSCRIPCION_URL : null
  };
}
