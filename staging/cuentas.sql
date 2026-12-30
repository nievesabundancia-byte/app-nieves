CREATE TABLE IF NOT EXISTS cuentas (
  id TEXT PRIMARY KEY, nombre TEXT NOT NULL, correo TEXT UNIQUE NOT NULL,
  sal TEXT NOT NULL, verificador TEXT NOT NULL, creada INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sesiones (
  huella TEXT PRIMARY KEY, cuenta TEXT NOT NULL REFERENCES cuentas(id) ON DELETE CASCADE,
  vence INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sesiones_vence ON sesiones(vence);
CREATE TABLE IF NOT EXISTS intentos (
  clave TEXT PRIMARY KEY, hasta INTEGER NOT NULL, total INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS intentos_hasta ON intentos(hasta);
CREATE TABLE IF NOT EXISTS progreso (
  cuenta TEXT NOT NULL REFERENCES cuentas(id) ON DELETE CASCADE,
  clave TEXT NOT NULL, valor TEXT NOT NULL, version TEXT NOT NULL,
  PRIMARY KEY(cuenta, clave)
);
CREATE TABLE IF NOT EXISTS codigos_correo (
  correo TEXT, uso TEXT, huella TEXT, vence INTEGER, PRIMARY KEY(correo,uso)
);
CREATE TABLE IF NOT EXISTS accesos_temporales (
  huella TEXT PRIMARY KEY, proveedor TEXT NOT NULL, navegador TEXT NOT NULL,
  nonce TEXT NOT NULL, correo TEXT, nombre TEXT, vence INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS accesos_vence ON accesos_temporales(vence);
CREATE TABLE IF NOT EXISTS identidades (
  proveedor TEXT NOT NULL, sujeto TEXT NOT NULL,
  cuenta TEXT NOT NULL REFERENCES cuentas(id) ON DELETE CASCADE,
  PRIMARY KEY(proveedor,sujeto)
);
