#!/usr/bin/env bash
# Firma un APK de release con la llave de Diverso y verifica que quede solo esa firma.
#
# Uso: tools/release/sign-apk.sh <entrada.apk> <salida.apk>
#
# La llave vive FUERA del repositorio, en la carpeta $DIVERSO_SIGNING_DIR (por defecto
# C:\Users\omega\OneDrive\Documentos\Diverso-firma): diverso-release.jks y keystore.properties, con
# storePassword, keyAlias y keyPassword. Las contraseñas nunca se imprimen: pasan a apksigner por variables de entorno.
# Prueba: tools/release/sign-apk.test.sh <cualquier.apk> (usa una llave desechable).
set -euo pipefail

IN=${1:?falta el APK de entrada}
OUT=${2:?falta la ruta del APK firmado}
DIR=${DIVERSO_SIGNING_DIR:-/c/Users/omega/OneDrive/Documentos/Diverso-firma}
SDK=${ANDROID_HOME:-/c/Users/omega/AppData/Local/Android/Sdk}
APKSIGNER=$(ls "$SDK"/build-tools/*/apksigner* 2>/dev/null | sort -V | tail -1)

for f in diverso-release.jks keystore.properties; do
  [ -f "$DIR/$f" ] || { echo "No encuentro $DIR/$f" >&2; exit 1; }
done
[ -n "$APKSIGNER" ] || { echo "No encuentro apksigner en $SDK/build-tools" >&2; exit 1; }

prop() { grep -E "^$1=" "$DIR/keystore.properties" | head -1 | cut -d= -f2- | tr -d '\r' || true; }
DIVERSO_KS_PASS=$(prop storePassword)
[ -n "$DIVERSO_KS_PASS" ] || { echo "Falta storePassword en $DIR/keystore.properties" >&2; exit 1; }
# En PKCS12 la llave y el almacén comparten contraseña: keyPassword es opcional
DIVERSO_KEY_PASS=$(prop keyPassword)
DIVERSO_KEY_PASS=${DIVERSO_KEY_PASS:-$DIVERSO_KS_PASS}
export DIVERSO_KS_PASS DIVERSO_KEY_PASS
ALIAS=$(prop keyAlias)
ALIAS=${ALIAS:-diverso}

# Sin v4: el .idsig solo sirve para instalar por ADB de forma incremental
"$APKSIGNER" sign --ks "$(cygpath -w "$DIR/diverso-release.jks" 2>/dev/null || echo "$DIR/diverso-release.jks")" \
  --ks-key-alias "$ALIAS" --ks-pass env:DIVERSO_KS_PASS --key-pass env:DIVERSO_KEY_PASS \
  --v4-signing-enabled false --out "$OUT" "$IN"
unset DIVERSO_KS_PASS DIVERSO_KEY_PASS

# Debe quedar exactamente un firmante: el de Diverso
REPORT=$("$APKSIGNER" verify --verbose --print-certs "$OUT")
grep -E "Verified using v[23] scheme|Number of signers|certificate DN|certificate SHA-256 digest" <<< "$REPORT"
grep -q "^Number of signers: 1$" <<< "$REPORT" || { echo "El APK firmado no tiene exactamente un firmante" >&2; exit 1; }
