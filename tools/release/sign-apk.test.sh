#!/usr/bin/env bash
# Prueba de tools/release/sign-apk.sh con una llave desechable: nunca toca la llave real de Diverso.
#
# Uso: tools/release/sign-apk.test.sh <cualquier.apk>
# Necesita keytool ($KEYTOOL, por defecto el de Android Studio) y apksigner en el SDK de Android.
set -euo pipefail

IN=${1:?falta un APK de entrada}
HERE=$(cd "$(dirname "$0")" && pwd)
KEYTOOL=${KEYTOOL:-"/c/Program Files/Android/Android Studio/jbr/bin/keytool.exe"}
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
FAILS=0
pass() { echo "ok   $1"; }
fail() { echo "FAIL $1"; FAILS=$((FAILS + 1)); }
winpath() { cygpath -w "$1" 2>/dev/null || echo "$1"; }

# Llave desechable con una contraseña aleatoria
PW=$(od -An -N16 -tx1 /dev/urandom | tr -d ' \n')
mkdir "$T/key"
"$KEYTOOL" -genkeypair -storetype PKCS12 -keystore "$(winpath "$T/key/diverso-release.jks")" -alias diverso \
  -keyalg RSA -keysize 2048 -validity 1 -storepass "$PW" -keypass "$PW" -dname "CN=Prueba" >/dev/null 2>&1
printf 'storeFile=diverso-release.jks\nstorePassword=%s\nkeyAlias=diverso\nkeyPassword=%s\n' "$PW" "$PW" \
  > "$T/key/keystore.properties"

# Firma: un solo firmante, con su certificado a la vista, y la contraseña nunca en la salida
if DIVERSO_SIGNING_DIR="$T/key" bash "$HERE/sign-apk.sh" "$IN" "$T/out.apk" > "$T/log" 2>&1; then
  pass "firma con la llave (exit 0)"
else
  fail "firma con la llave (exit $?)"
fi
if grep -q "Number of signers: 1" "$T/log"; then pass "un solo firmante"; else fail "un solo firmante"; fi
if grep -q "certificate DN: CN=Prueba" "$T/log"; then pass "muestra el certificado"; else fail "muestra el certificado"; fi
if grep -qF "$PW" "$T/log"; then fail "no imprime la contraseña"; else pass "no imprime la contraseña"; fi
if [ -e "$T/out.apk.idsig" ]; then fail "no deja un .idsig"; else pass "no deja un .idsig"; fi

# Errores con mensaje claro cuando falta la llave o su archivo de propiedades
mkdir "$T/empty"
if DIVERSO_SIGNING_DIR="$T/empty" bash "$HERE/sign-apk.sh" "$IN" "$T/x.apk" > "$T/log" 2>&1; then
  fail "sin llave: falla"
elif grep -q "No encuentro .*diverso-release.jks" "$T/log"; then
  pass "sin llave: falla con mensaje claro"
else
  fail "sin llave: falla con mensaje claro"
fi
mkdir "$T/noprops"
cp "$T/key/diverso-release.jks" "$T/noprops/"
if DIVERSO_SIGNING_DIR="$T/noprops" bash "$HERE/sign-apk.sh" "$IN" "$T/x.apk" > "$T/log" 2>&1; then
  fail "sin keystore.properties: falla"
elif grep -q "No encuentro .*keystore.properties" "$T/log"; then
  pass "sin keystore.properties: falla con mensaje claro"
else
  fail "sin keystore.properties: falla con mensaje claro"
fi

[ "$FAILS" -eq 0 ] && echo "Todo bien" || { echo "$FAILS prueba(s) fallaron"; exit 1; }
