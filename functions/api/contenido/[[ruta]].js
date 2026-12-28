import { contenido } from '../../../servidor/contenido.js';
export const onRequest = context => contenido(context);
