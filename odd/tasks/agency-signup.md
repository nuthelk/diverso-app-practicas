# Registro de agencias desde el panel

Una agencia nueva hoy no puede crear su cuenta: el panel solo tiene «Entrar» y la landing la manda a ese login. Se
agrega el registro en el panel, que desemboca en el onboarding y la verificación del RNT que ya existen. Rama
`feat/agency-signup`, sale de `main` (`cc0ad4b`).

## Specs

- S1 Pregunta de la persona usuaria (L1): «no tenemos un formulario de registro en este momento para las agencias ni
  boton de registro entonces como podrian registrarse».
- S2 Decisión (L2), opción elegida textual: «Registro propio en el panel (Recomendado)»: «Pantalla «Crear cuenta» en
  el panel (#/registro), enlace desde el login, y «Quiero publicar» de la landing lleva ahí. Después sigue el onboarding
  que ya existe y tu verificación del RNT. Incluye cerrar el panel a cuentas de viajero y limitar a una agencia por
  cuenta.»
- S3 Decisión (L2), opción elegida textual: «Sin confirmación por ahora (Recomendado)»: «La cuenta entra de inmediato;
  el filtro real es tu verificación del RNT antes de publicar.» En la nube ya está así (`mailer_autoconfirm: true`,
  L3): no se cambia la configuración de Auth.
- S4 «Crear cuenta» en `#/registro` (pública, como `#/login`): nombre, correo y contraseña (mínimo 6 caracteres, como
  Supabase y la app del viajero). Crea la cuenta con rol de agencia y sigue al onboarding. Si el correo ya existe,
  lo dice y ofrece iniciar sesión. Si Supabase pidiera confirmar el correo (sin sesión), avisa que revise su correo.
  Enlaces cruzados entre `#/login` y `#/registro`.
- S5 «cerrar el panel a cuentas de viajero» (S2): una cuenta de viajero no entra al panel ni puede inscribir una
  agencia (la base lo impide aunque se salte la interfaz); el panel le explica por qué.
- S6 «limitar a una agencia por cuenta» (S2): la base impide una segunda agencia del mismo dueño; el onboarding lo
  explica en vez de mostrar un error genérico.
- S7 «Quiero publicar» de la landing lleva a `#/registro`; «Iniciar sesión» sigue llevando al login.

## Tasks

| ID | Specs | Qué | Ruta | Estado | Commit |
|---|---|---|---|---|---|
| T1 | S5, S6 | Migración `0032`: una agencia por dueño (índice único) y solo rol `agencia` inscribe agencias (RLS), con pruebas SQL | worker | hecho | `bee28c1` |
| T2 | S3–S6 | Panel: `#/registro`, enlaces con el login, bloqueo de cuentas de viajero y mensajes del onboarding, con pruebas | worker | hecho | `cb700d4` |
| T3 | S7 | Landing: «Quiero publicar» a `#/registro`, con prueba | parent | hecho | `11ef0a0` |
| T4 | S2–S7 | Verificación independiente, revisión, PR y migración en la nube (con OK de la persona usuaria) | parent + verify | en curso | este commit |

## Log

- L1 (pedido original, textual): «no tenemos un formulario de registro en este momento para las agencias ni boton de
  registro entonces como podrian registrarse».
- L2 (respuestas de la persona usuaria): «Registro propio en el panel (Recomendado)» y «Sin confirmación por ahora
  (Recomendado)», con las descripciones citadas en S2 y S3.
- L3 (exploración, solo lectura):
  - `handle_new_user` (`0002:376-410`) toma `rol` de `raw_user_meta_data` y solo acepta `viajero` o `agencia`
    (por defecto `viajero`); admin solo desde `raw_app_meta_data`.
  - El onboarding (`OnboardingPage`, `useAgencyRegistration`) inserta en `agencies`; la RLS `agencies_insert_own`
    (`0001:346-348`) no mira el rol; `owner_user_id` solo tiene índice simple (`0001:43`); `numero_rnt` es único.
  - `useStarterDestination` manda a toda cuenta sin agencia a `/onboarding`, también a las de viajero.
  - En la nube: `disable_signup: false`, `mailer_autoconfirm: true`; 12 agencias, 9 sin dueño, ninguna cuenta con dos
    agencias, ningún dueño con rol distinto de `agencia`: el índice único y la regla de rol no chocan con los datos.
- L4 (T1, evidencia): `0032_agency_signup.sql` crea el índice único `agencies_owner_user_id_key` (reemplaza a
  `agencies_owner_idx`) y recrea `agencies_insert_own` con la condición de rol. Prueba SQL nueva: en rojo, antes de la
  migración, falló «una segunda agencia del mismo dueño se rechaza — no lanzó 23505»; después, 13 OK (incluye las dos
  regresiones que propuso el verificador: el viajero no se cambia el rol, 42501, y `rol: admin` en los metadatos queda
  como viajero). Toda la suite SQL pasa (1586 OK); el fixture de `0004_dispersiones` suelta las agencias demo dentro de
  su transacción, porque ahora un dueño tiene una sola agencia.
- L5 (T2, evidencia): `#/registro` (`SignUpPage`, `AuthLayout` compartido con el login), `signUp` en
  `features/auth/model/auth.ts` con `nombre` y `rol: 'agencia'`, bloqueo de viajeros en `useStarterDestination` y en
  `PanelLayout` (`usePanelAccess`, `TravelerAccountNotice`), mensajes de la base en `shared/api/errors.ts`. En rojo
  fallaron 22 pruebas por la razón esperada; en verde, `npm test` 2206/2206, `check` y `build` limpios. Si el perfil no
  se puede leer, el panel no bloquea (la RLS protege los datos): decisión documentada en `ARQUITECTURA.md`.
- L6 (T3, evidencia): `SIGNUP_URL = ${PANEL_URL}/#/registro`; prueba nueva en rojo (`SIGNUP_URL` indefinida) y luego
  52/52; en `dist/index.html` «Quiero publicar» va a `https://diverso-panel.vercel.app/#/registro` e «Iniciar sesión»
  al panel.
- L7 (T4, verificación independiente, `Risk: items 1 y 2`): `gentle-ai-verify` dio S1–S7 y T1–T3 aprobados. De punta a
  punta contra la base local, por las API reales: el registro devuelve sesión y `rol = agencia`; la primera agencia da
  201, la segunda 409/23505 `agencies_owner_user_id_key`; el RNT repetido da 23505 `agencies_numero_rnt_key`; el
  viajero que inscribe una agencia da 42501; `rol: admin` en los metadatos queda `viajero`; el correo repetido da 422
  `user_already_exists`. Avisos no bloqueantes: `#/consentimiento` y `#/admin*` están fuera de `PanelLayout` (la base
  protege sus datos) y hay conteos viejos en la tabla de pruebas del README (0002 y panel), anteriores a este cambio.
- L8 (instrucción de la persona usuaria, textual): «Cierra todo, incluida la nube» («Agrego las 2 pruebas, paso la
  revisión, subo la rama, abro el PR y aplico la migración 0032 en producción (antes de fusionar, para que el panel
  nuevo salga con la regla ya activa).»), y luego «prosigue».

