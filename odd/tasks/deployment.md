# Despliegue del panel y la landing, y publicación del APK

Primer despliegue público: el panel de agencias y la landing en Vercel, y el APK de la app del viajero, firmado con una
llave de release propia y publicado en GitHub Releases. Rama `chore/deploy-vercel` (sale de `main` con el PR #22).

## Specs

- S1 Pedido (L1): «ahora necesito un PR par amain y ademas de eso necesito empezar a desplegar al menos el panel y la
  landing».
- S2 Decisiones de la persona usuaria (L2):
  - «Conectado a GitHub (recomendado)»: dos proyectos de Vercel enlazados al repo; cada fusión a main publica en
    producción y cada PR recibe una vista previa.
  - «Subdominios gratis de vercel.app».
  - «GitHub Releases (recomendado)» para el APK.
  - «Crear una llave de release ya (recomendado)», guardada en `C:\Users\omega\OneDrive\Documentos\Diverso-firma\`.
  - «Quitar el correo por ahora»: la landing no muestra correo de contacto.
  - El PR #22 lo fusionó la persona usuaria.
- S3 Sin secretos en el repositorio ni en los registros: la llave, su contraseña y las llaves de Supabase nunca se
  imprimen ni se versionan. El panel solo lleva la URL y la llave publicable de Supabase, que son públicas.

## Tasks

| ID | Specs | Qué | Ruta | Estado | Commit |
|---|---|---|---|---|---|
| T1 | S2, S3 | Llave de release y APK de `main` firmado con ella (verificado con apksigner) | parent | hecho | `f0668d0` |
| T2 | S2 | GitHub Release v1.0.0 con `diverso.apk`; URL estable `releases/latest/download/diverso.apk` | parent | hecho | — (GitHub) |
| T3 | S2, S3 | Proyecto de Vercel del panel (raíz `apps/panel`, variables de Supabase), conectado a GitHub y en producción | parent | hecho | — (Vercel) |
| T4 | S2 | Landing: configuración real (APK, panel, dominio, fecha, tamaño, legales, sin correo) y proyecto de Vercel conectado | parent | hecho | `704bb7b` (PR #23) |
| T5 | S1–S3 | Verificación de punta a punta en producción y documentación (README de despliegue y de firma) | parent + verify | hecho | `8783161` (PR #23) |

## Log

- L1 (pedido original, textual): «ahora necesito un PR par amain y ademas de eso necesito empezar a desplegar al menos
  el panel y la landing». El PR quedó como #22; luego la persona usuaria pidió además, textual: «tambien necesito un
  boton que me lleve al panel de agencias, algo como "iniciar sesion"» (hecho en el #22).
- L2 (respuestas de la persona usuaria): las de S2, más «ya lo fusione» sobre el PR #22.
- L3 (hallazgos previos): Vercel CLI 65.16 con sesión de `nuthelk`; repo público; el panel no usa enlaces por correo de
  Supabase Auth (no hace falta cambiar la configuración de Auth en producción); el panel tiene páginas legales públicas
  `#/legal/privacidad` y `#/legal/terminos-agencias`; `keytool` (JBR de Android Studio) y `apksigner` (build-tools 37)
  disponibles; el APK release hoy sale firmado con la llave de depuración.
- L4 (T1, evidencia): llave `diverso-release.jks` (PKCS12, RSA 4096, alias `diverso`, 10 000 días) en la carpeta que
  eligió la persona usuaria; la contraseña, aleatoria de 32 caracteres, solo está en `keystore.properties` junto a
  la llave. APK release de `9fc452d` (verificación del bundle: URL de la nube y llave publicable, sin llave secreta ni
  `service_role`) firmado con `tools/release/sign-apk.sh`: `apksigner verify` da v2 y v3 válidas, 1 firmante, huella
  del certificado `88de839a…0e22`. El `.gitattributes` fija los `.sh` en LF (con CRLF bash no corre el script).
- L5 (T2, evidencia): release `v1.0.0` en <https://github.com/nuthelk/diverso-app-practicas/releases/tag/v1.0.0>,
  apuntando a `9fc452d`. `releases/latest/download/diverso.apk` responde 200,
  `application/vnd.android.package-archive`, 34 678 623 bytes, y lo descargado tiene el mismo SHA-256 que el firmado
  (`4cd9cb9a…a942bc`).
- L6 (T3, evidencia): proyectos `diverso-panel` (`prj_lSOrFG44…`) y `diverso-landing` (`prj_DLH79nQL…`) creados por la
  API de Vercel, conectados a `nuthelk/diverso-app-practicas` con rama de producción `main`. El panel tiene
  `VITE_SUPABASE_URL` y `VITE_SUPABASE_KEY` (llave publicable, comprobado el prefijo `sb_publishable_` sin imprimirla)
  cifradas para producción y vista previa. Despliegue de producción `dpl_EfYxCvHX…` Ready en
  <https://diverso-panel.vercel.app>. En el navegador: `#/legal/terminos-viajeros` y `#/legal/privacidad` abren sin
  sesión; `#/` lleva al login, y `ecoandes@demo.com` entra al Resumen con datos de la nube (39 salidas en diciembre).
  La landing no se desplegó todavía: `main` aún tiene los marcadores, y producción sale al fusionar este PR.
- L7 (T4, evidencia): `src/config/site.ts` con APK, panel, dominio, fecha (11 de diciembre de 2026) y tamaño (34,7 MB);
  términos y privacidad son las páginas públicas del panel; `CONTACT_EMAIL = null` quita el correo del pie y del FAQ.
  `npm test` 50/50, `astro check` 0 errores, build completo; el HTML no tiene marcadores ni `mailto:`, y el canonical,
  `og:url` y `og:image` usan `https://diverso-landing.vercel.app`. A 360 px no hay desbordes: la fecha ocupa dos
  líneas, igual que el requisito de Android de la misma fila.
- L8 (T5, verificación independiente, `Risk: item 2`): `gentle-ai-verify` dio S1–S3 y T1–T5 aprobados, sin secretos en
  git ni en el bundle del panel (el único `sb_secret_` es la comprobación de prefijo de supabase-js), y con una llave
  desechable el script no imprime la contraseña. Dejó tres avisos sobre `sign-apk.sh`: el patrón del DN no coincidía
  con apksigner 37, no exigía un solo firmante y sin `keystore.properties` daba un error crudo de `grep`; además quedaba
  un `.idsig`. Se agregó `tools/release/sign-apk.test.sh` (llave desechable): en rojo, 3 de 7 fallaron (certificado,
  `.idsig`, mensaje sin `keystore.properties`); con el arreglo, 7/7. Con la llave real: 1 firmante, DN de Diverso,
  huella `88de839a…0e22`, sin `.idsig`.
- L9 (cierre): la persona usuaria fusionó el PR #23 (`cc0ad4b`). Vista previa `dpl_7mY47U1u…` READY en `8783161`, y su
  HTML servido (leído con `vercel curl`, porque las vistas previas piden sesión de Vercel) traía la configuración real.
  Producción: <https://diverso-landing.vercel.app> responde 200, sin marcadores ni `mailto:`, con 2 enlaces al APK, el
  canonical real, «Iniciar sesión» y `og-diverso.jpg` (200, `image/jpeg`). Quedan como trabajo aparte los avisos de la
  revisión sobre `sign-apk.sh` (comparar la huella esperada, mensaje sin `apksigner`, bit de ejecución).
