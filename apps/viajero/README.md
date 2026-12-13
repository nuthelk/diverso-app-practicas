# Diverso App — viajero (Expo)

App del viajero en React Native + Expo (SDK 58, Expo Router, TypeScript `strict`).

## Instalar

```bash
cd apps/viajero
npm install
```

Para agregar dependencias usá siempre `npx expo install <paquete>` (elige la versión compatible con el SDK).

## Configurar

```bash
cp .env.example .env
```

Completá `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_KEY` (con Supabase local: `http://127.0.0.1:54331` (puerto de `supabase/config.toml`) y la key anon/publishable que imprime `supabase status`). `.env` no se versiona.

### Ayuda por WhatsApp

El WhatsApp Business de Diverso va en `SUPPORT_WHATSAPP`
(`src/core/config/diverso-config.ts`), con el indicativo: `'573001234567'` (también vale
`'+57 300 123 4567'`). Mientras sea `null`, Perfil y el detalle de la reserva no muestran ningún botón
de ayuda. No va en `.env`: es público e igual en todos los entornos. Un número mal escrito (sin el 57,
con un dígito de más) hace fallar `tests/core/config/diverso-config.test.ts`.

### Eliminar cuenta (Perfil)

Perfil › «Eliminar cuenta» revisa los bloqueos con la RPC `bloqueos_eliminacion_cuenta` (migración 0022)
y elimina con la Edge Function `cuenta-eliminar`: el Supabase al que apunta la app tiene que tener las
dos (en local, la migración aplicada y las funciones servidas). Sin ellas la hoja dice «No pudimos
revisar tu cuenta.» y no ofrece eliminar.

## Correr

```bash
npx expo start         # Expo Go / emulador (a: Android, i: iOS)
npx expo start --web --port 8080   # navegador (SPA, URLs sin #); 8080 está en la allowlist de pagos-iniciar
```

En un dispositivo (emulador, simulador o celular) la app busca el Supabase local en el PC que sirve
Metro, así que no hace falta `.env` para desarrollar.

### Build nativa (splash, ícono y todo lo que Expo Go no muestra)

Expo Go no muestra el splash ni el ícono de la app. Para verlos hace falta una development build:

```bash
npx expo run:android   # compila e instala en el emulador o el celular conectado
```

En **Windows** la parte en C++ (Reanimated, Worklets, gesture-handler) arma rutas de más de 260
caracteres y el ninja 1.10 de la CMake 3.22 del SDK no las soporta, aunque Windows tenga
`LongPathsEnabled`. Lo que funciona:

1. Instalar una CMake con ninja ≥ 1.12: `sdkmanager "cmake;3.31.6"` (no la 4.x: dejó de aceptar
   `cmake_minimum_required` antiguos que usan algunas librerías).
2. Compilar desde una ruta corta (p. ej. un `git worktree` en `C:\dv\vb`). No usar `subst`: Gradle
   mezcla `V:\` y `C:\` y falla con «different roots».
3. Después del prebuild, en `android/local.properties` (archivo local, no se versiona):
   `cmake.dir=C\:/Users/<usuario>/AppData/Local/Android/Sdk/cmake/3.31.6`.

`expo run:android` reescribe los scripts `android`/`ios` de `package.json` (`expo run:*`): revertirlo
si se quiere seguir usando Expo Go con `npm run android`. En el emulador, la build de desarrollo
llega a Metro por `localhost:8081` con `adb reverse tcp:8081 tcp:8081` (por `10.0.2.2` la descarga
del bundle falla con `ProtocolException`). iOS solo se compila en macOS (o con EAS Build).

Si el emulador no tiene lugar para instalar el APK de desarrollo («Requested internal only, but not
enough space»: trae las librerías nativas de las 4 arquitecturas, ~235 MB), se compila solo la del
emulador (`adb shell getprop ro.product.cpu.abi`, normalmente `x86_64`) y queda en ~76 MB:

```bash
cd android && ./gradlew app:assembleDebug -PreactNativeArchitectures=x86_64
adb install -r app/build/outputs/apk/debug/app-debug.apk   # -r conserva los datos (sesión, host de Metro)
```

### APK de release: firma y publicación

El APK que descarga la gente se publica en **GitHub Releases** como `diverso_<version>.apk` (por ejemplo,
`diverso_1.0.5.apk`). Es el que enlazan la landing, su código QR y el aviso de la app. Cada release lleva además **el
mismo archivo como `diverso.apk`**: los enlaces y QR repartidos hasta la 1.0.4 usan
`releases/latest/download/diverso.apk` y, sin esa copia, darían 404. Está firmado con la **llave de release de
Diverso**, no con la de depuración:

- **Dónde está la llave:** en `C:\Users\omega\OneDrive\Documentos\Diverso-firma\`, fuera del repositorio. Allí están
  `diverso-release.jks` (PKCS12, alias `diverso`) y `keystore.properties`, con la contraseña. **Nunca se versionan.**
- **Huella SHA-256 del certificado:** `88:DE:83:9A:50:41:FA:B2:07:A7:C1:0D:E5:87:3E:74:A7:5C:4F:C5:79:DB:95:48:87:A3:5E:9C:26:84:0E:22`
  (`apksigner` la muestra en minúsculas y sin `:`, `88de839a…0e22`).
- **Si la llave se pierde, no se pueden publicar actualizaciones:** quien tenga la app instalada tendría que
  desinstalarla. Guárdala con su contraseña en un gestor de contraseñas o en un USB.

Pasos para una versión nueva:

1. Sube `version` y `android.versionCode` (un entero, uno más en cada versión publicada) en `app.json`. Si `android/`
   ya existe, pon los mismos valores en `android/app/build.gradle` (`versionName` y `versionCode`): `npx expo prebuild`
   los regenera, pero borra `android/` entero, incluido `local.properties`.
2. Genera el APK release apuntando a la nube, desde `android/`, con `EXPO_PUBLIC_SUPABASE_URL`,
   `EXPO_PUBLIC_SUPABASE_KEY` (la llave publicable) y `NODE_ENV=production` en el entorno. La llave se copia del
   proyecto de Supabase (Project Settings → API Keys) o de la configuración del panel; **nunca de un APK anterior**:
   en el bytecode de Hermes las cadenas van pegadas y lo que parece la llave arrastra texto de la siguiente (así se
   publicó la 1.0.1, sin conexión). Antes de compilar, compruébala: `curl -H "apikey: $EXPO_PUBLIC_SUPABASE_KEY"
   "$EXPO_PUBLIC_SUPABASE_URL/rest/v1/plans?select=id&limit=1"` tiene que responder 200, no «Invalid API key».
   Después compila: `./gradlew app:assembleRelease -PreactNativeArchitectures=arm64-v8a` (solo arm64, como las
   versiones publicadas).
   Sale firmado con la llave de depuración. En Windows, si ninja falla con «Filename longer than 260 characters»,
   usa CMake 3.31.6 (trae ninja 1.12): `cmake.dir=<ruta del Android SDK>/cmake/3.31.6` en
   `android/local.properties`, con barras normales (`/`).
3. Fírmalo con la llave de Diverso:
   `tools/release/sign-apk.sh app-release.apk diverso_X.Y.Z.apk`. El script imprime la verificación (el DN y la huella
   del certificado, que debe ser la de arriba) y falla si no queda exactamente un firmante. `DIVERSO_SIGNING_DIR`
   cambia la carpeta de la llave. Para probar el script sin la llave real: `tools/release/sign-apk.test.sh <cualquier.apk>`.
4. Publícalo con los dos nombres: `cp diverso_X.Y.Z.apk diverso.apk` y
   `gh release create vX.Y.Z diverso_X.Y.Z.apk diverso.apk --title "Diverso X.Y.Z" --latest`.
5. Cuando el release ya esté publicado, actualiza `apps/landing/src/config/site.ts`: `VERSION`, `SIZE_MB`,
   `RELEASE_DATE` y `RELEASE_DATE_ISO` (juntas), `VERSION_CODE` (el mismo `android.versionCode` del paso 1) y
   `RELEASE_NOTES` (qué cambió, en texto corto: es lo que lee la gente en el aviso). Si la versión **tiene** que
   instalarse (p. ej. un cambio que rompe la compatibilidad con el backend), sube también `MIN_VERSION_CODE` a su
   `versionCode`: quien tenga una menor verá una pantalla que bloquea. La landing publica todo eso en
   `/version.json`; hasta que se despliegue, la app no avisa. **Hazlo después de publicar el release**: si no, el
   aviso apuntaría a un APK que todavía no existe.

Un APK firmado con otra llave no se instala encima de este: Android exige la misma firma para actualizar.

### Aviso de versión nueva (actualizar desde la app)

La app no usa Play Store ni `expo-updates`: avisa sola cuando hay un APK nuevo y lo descarga e instala sin
salir de ella. Solo en Android (en iOS y web no hace nada). Código en `src/features/app-update/`.

- **Qué consulta:** `https://diverso-landing.vercel.app/version.json` (`versionManifestUrl` en
  `src/core/config/diverso-config.ts`), con `version`, `versionCode`, `minVersionCode`, `apkUrl`, `notes` y
  `publishedAt`. Se valida estricto (enteros, textos no vacíos y `apkUrl` dentro de
  `https://github.com/nuthelk/diverso-app-practicas/releases/`); un JSON inválido, sin red o que tarde más de 10 s
  se ignora sin avisar ni fallar.
  Si el `version.json` quedara comprometido, la app solo acepta APK de los releases de este repositorio en GitHub y
  Android se niega a instalar una actualización de `com.diversoapp.viajero` firmada con otra llave.
- **Cuándo:** al abrir la app y al volver a primer plano, esto último como máximo una vez cada 6 horas. También cuando
  la persona toca «Buscar actualización» en Perfil.
- **Qué compara:** hay versión nueva si el `versionCode` remoto es mayor que el instalado (se lee del paquete
  nativo con `expo-application`: `nativeBuildVersion`). Es obligatoria si el instalado es menor que
  `minVersionCode`.
- **Qué ve la persona:** si es opcional, una hoja con «Hay una versión nueva», la versión, las notas y
  «Actualizar» / «Más tarde»; «Más tarde» oculta esa versión (`versionCode`) en el dispositivo
  (AsyncStorage) hasta que salga otra. Si es obligatoria, una pantalla que bloquea con solo «Actualizar».
- **En Perfil, «Versión de la app»** (`AppVersionView`, al final de la pantalla): la versión instalada
  (`nativeApplicationVersion`, del paquete nativo) y «Buscar actualización». Si hay una versión nueva —también la que se
  dejó para «Más tarde»— la descarga y abre el instalador ahí mismo, sin la hoja; si no hay, o si falla la búsqueda, la
  descarga o la instalación, lo dice y deja reintentar. En iOS y en la web muestra la versión y explica que solo se
  actualiza en Android. Comparte el estado con el aviso (`AppUpdateProvider`): hay una sola descarga.
- **Qué se puede medir:** la descarga informa sus bytes y la barra muestra el porcentaje real. La instalación la hace la
  pantalla de Android, que no le informa su avance a la app (y la cierra al reemplazarla): ahí la barra se mueve sin
  porcentaje y dice «Instalando…». Si el instalador se cierra y la app sigue abierta, no se instaló; Android no dice si
  fue porque la persona canceló o porque no dio permiso, así que el mensaje cubre los dos casos.
- **Cómo se instala:** descarga el APK a la caché con `expo-file-system` (con el porcentaje), lo deja como
  `diverso_<version>.apk` (reutiliza el ya descargado y borra los de versiones viejas, también los
  `diverso-<versionCode>.apk` de la 1.0.3 y la 1.0.4) y abre el instalador de
  Android con `expo-intent-launcher` (`ACTION_VIEW`, URI `content://` y permiso de lectura). Si falla, dice «No se
  pudo descargar la actualización.» con «Reintentar». `app.json` pide `REQUEST_INSTALL_PACKAGES`. Android siempre
  pide confirmar la instalación y, la primera vez, permitir «instalar apps desconocidas» desde Diverso.
- **Requiere build nativa:** `expo-application` y `expo-intent-launcher` son módulos nativos y el permiso va al
  manifiesto; una development build anterior hay que reconstruirla (`npx expo run:android`). En Expo Go no se prueba.

## Testear

```bash
npm test               # jest-expo + Testing Library; tests en tests/ (espejo de src/)
                       # integración contra Supabase local: solo con SUPABASE_SERVICE_ROLE_KEY en el entorno
npm run typecheck      # tsc --noEmit
```

## Arquitectura

Por funcionalidad (Screaming Architecture) en capas, patrón MVVM + Repository + inyección por Context.

- `src/app/` — Expo Router: solo rutas, layouts y guards; cada ruta re-exporta una pantalla.
- `src/core/` — TypeScript puro sin React (config, modelos, errores, utils, legal, comparación, servicios y repositorios).
- `src/ui/` — sistema de diseño compartido (`theme/` tokens claro/oscuro, `components/`).
- `src/features/<funcionalidad>/` — `views/` (presentación pura), `view-models/` (hooks `useXxxViewModel`) y las carpetas por rol de abajo.

  Dentro de cada funcionalidad no queda ningún archivo suelto: cada uno vive en la carpeta de su rol (se crea solo si hay archivos para ella).
  Un archivo va a la carpeta de su **export principal** y nunca se parte.

  - `components/` — piezas de interfaz (su export principal pinta).
  - `hooks/` — hooks de React que no son view models (su export principal es `use*`).
  - `model/` — TypeScript puro de la funcionalidad: reglas, formato, textos de la interfaz, tipos, filtros y valores en memoria que pasan de una pantalla a otra. Sin React que pinte, sin router ni módulos nativos.
  - `navigation/` — moverse entre pantallas y las transiciones entre ellas (llamadas al router, helpers `open*`, estado de transición).
  - `device/` — hablar con el teléfono o el sistema: portapapeles, mapas, WhatsApp/`Linking`, selector de fotos, almacenamiento local.

  No hay `utils/` ni `helpers/`. Un hook que usan varias funcionalidades vive en `features/shared/hooks/`.
- `src/router/` — tabla de rutas tipada, guard puro `sesionRedirect`, `destinoSeguro` y `volverSeguro`.
- `src/composition/` — raíz de composición: crea los repositorios una vez y los provee por Context.
- `tests/` — espejo de `src/`; el alias `@/` apunta a `src/` en TypeScript, Metro y Jest.
