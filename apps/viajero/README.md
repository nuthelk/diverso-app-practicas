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
