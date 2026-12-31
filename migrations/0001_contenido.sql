CREATE TABLE IF NOT EXISTS contenido (
  id TEXT PRIMARY KEY,
  tipo TEXT NOT NULL CHECK (tipo IN ('audio', 'reto')),
  estado TEXT NOT NULL CHECK (estado IN ('borrador', 'publicado')),
  acceso TEXT NOT NULL CHECK (acceso IN ('gratis', 'premium')),
  datos TEXT NOT NULL,
  revision INTEGER NOT NULL,
  actualizado TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS contenido_catalogo ON contenido (tipo, estado, actualizado);
CREATE TABLE IF NOT EXISTS permisos_premium (
  persona TEXT PRIMARY KEY,
  hasta TEXT NOT NULL
);
