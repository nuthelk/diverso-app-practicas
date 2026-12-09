# Diverso — reglas del repositorio

## Idioma del código: inglés

**Nunca se escribe código en español.** Todo el código se escribe en **inglés**: componentes, funciones, hooks, variables, estados, props, tipos,
interfaces, clases, enums (sus claves), constantes, parámetros, nombres de archivos y carpetas, clases y
tokens de CSS, atributos `data-*`, `testID`s y valores internos de estado (`'loading'`, no `'cargando'`).

Quedan en **español** solo:

- Los **comentarios** y la documentación (`README.md`, `ARQUITECTURA.md`, `docs/`, `odd/`).
- La **información de la app**: los textos que ve la persona usuaria (etiquetas, mensajes, errores, `aria-label`)
  y las descripciones de los tests (`describe`/`it`).
- Lo que es **contrato externo** y no se puede renombrar desde el cliente: columnas, tablas, RPC, edge functions y
  valores de enums de Supabase (`'pendiente_pago'`), las URLs públicas (`#/planes`, `/agencias`, el parámetro
  `desde`, `/pago/resultado`) y los valores ya guardados en el dispositivo (se leen los viejos y se migran).

La traducción del modelo de la base al del código vive en un solo lugar (el mapeo fila ↔ modelo de cada `api/`),
no repartida por la interfaz.

Si encuentras un identificador en español, renómbralo con el servicio de lenguaje de TypeScript («Rename Symbol»),
nunca con buscar y reemplazar a ciegas: un reemplazo de texto cambia strings que son contrato con Supabase.

Si un nombre en español parece «más claro», se traduce igual: no hay excepciones por comodidad ni por
conservar el nombre que tenía otro código.

## Commits

Conventional commits en **inglés** (`refactor(panel): rename plans feature to English`), sin líneas de
atribución de IA (`Co-Authored-By` u otras). Los commits anteriores en español quedan como están.
