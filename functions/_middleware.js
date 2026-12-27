import { accesoPruebas } from '../servidor/staging.js';

// Solo la huella de la clave aleatoria de pruebas. Nunca guardar la clave en Git.
export const onRequest = accesoPruebas('003c93804be38d04c0bb7ab9cdb29c310d1b7fda5ad12f8383c17264eef6fc2d');
