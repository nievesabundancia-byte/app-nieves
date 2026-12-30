#!/bin/sh
# Ejecutar desde la raíz tras instalar las dependencias de pruebas.
set -eu
cd pruebas
printf "%s\n" "export { SignJWT, importPKCS8, createLocalJWKSet, jwtVerify, base64url } from 'jose';" |
  npm exec --yes --package=esbuild@0.25.12 -- esbuild --bundle --platform=browser --target=es2022 --format=esm --minify \
  --banner:js='// jose 6.3.1 · MIT · Ver jose-LICENSE.md y pruebas/empaquetar-jose.sh' \
  --outfile=../servidor/lib/jose.mjs
cp node_modules/jose/LICENSE.md ../servidor/lib/jose-LICENSE.md
