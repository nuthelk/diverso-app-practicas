# Landing page de Diverso

Página pública para promocionar la app del viajero y que la persona descargue el APK para Android. Rama
`feat/landing-page` (sale de `main` en deafce8). Sitio estático hecho con Astro en `apps/landing/` (ver L4).

## Specs

Las Specs S1 a S6 son el brief de la persona usuaria, textual (L1).

### S1 · El producto

«Diverso conecta a viajeros del Valle de Aburrá con agencias de turismo antioqueñas VERIFICADAS (Registro Nacional de Turismo y Cámara de Comercio).
El problema que resuelve: los viajeros sí encuentran agencias, pero no confían en ellas ni en lo que publican, y por eso no compran.
La promesa central es la CONFIANZA y la TRANSPARENCIA:
- Solo agencias verificadas con RNT vigente.
- Ficha estandarizada en cada plan: precio final (sin cobros sorpresa), itinerario, qué incluye y punto de encuentro.
- Cupos en tiempo real: lo que ves disponible es lo que hay.
- Comparador de hasta 3 planes según cuántas personas viajan.
- Reserva y pago dentro de la app con Wompi (tarjeta, PSE, Nequi, Daviplata, Bancolombia).
- Cancelación clara: cada plan dice su ventana (24, 48 o 72 horas) y el reembolso se calcula solo.
- Reseñas verificadas: solo opina quien de verdad viajó.
- Categorías: aventura, naturaleza, cultura, gastronomía, relax y urbano.»

Objetivo: «El objetivo principal de la página es que la persona DESCARGUE LA APP PARA ANDROID. Quiero un diseño
editorial, cálido y con una idea visual propia; que no parezca una plantilla de startup. Toda la página va en español
de Colombia, tuteando.»

### S2 · Identidad visual (respétala; es la de la app)

«Concepto de marca: «Bosque de niebla». Montañas antioqueñas al amanecer, bruma, verde profundo, aire limpio.
Paleta clara:
- Fondo niebla #F2F5F2 · superficie #FFFFFF · tonal #E3EAE5 · borde #DDE5DF
- Tinta principal #10261D · párrafos #3E5048 · texto secundario #4F5F57
- Marca (CTA, enlaces) #0E6E4F · CTA presionado #0A5039
- Menta (insignias de confianza, estados positivos) #CFEBDD con texto #0A4A37
- Monte oscuro para bandas de contraste #1D382A con texto #E8F0E4
- Único acento cálido, en 1 o 2 detalles como mucho: heliconia #B5361E
- Estrellas de reseñas #9C6208
Paleta oscura (para modo oscuro automático con prefers-color-scheme): fondo #0E1613, superficie #16211C, tinta #E7EFEA, marca #5CC79E, menta #1E4536.
Tipografía: Manrope (Google Fonts), pesos 400 a 800. Titulares grandes en 800 con interletrado ligeramente negativo; cuerpo en 400/500 con interlineado amplio.
Logo: un colibrí en silueta, de trazo caligráfico, en pleno vuelo (te lo doy como PNG/SVG). Es el símbolo de la marca: úsalo con intención.
Fotografía: fotos reales de Antioquia: la Piedra del Peñol, las calles de zócalos de colores de Guatapé y la iglesia blanca de Santa Fe de Antioquia. Tratamiento cálido y natural; nada de stock genérico de turistas posando.
Textura: curvas de nivel topográficas finas (como un mapa de montaña) en verde musgo #6A8C4B a muy baja opacidad, como fondo de algunas secciones.
Bordes redondeados generosos (16 a 24 px), sombras muy suaves, mucho aire entre secciones.»

### S3 · La idea creativa: «la niebla se levanta»

«- HERO: la pantalla abre cubierta por capas de niebla (gradientes y desenfoque en SVG o CSS). Al cargar, y luego con el scroll o el movimiento del mouse, la niebla se aparta con parallax suave y deja ver la foto del Peñol al amanecer. De la bruma sube un teléfono Android con la pantalla «Explorar» de la app. Es la metáfora de la marca: Diverso despeja la incertidumbre.
- EL COLIBRÍ GUÍA: la silueta del logo vuela por un trazo SVG fino que se dibuja con el scroll y une las secciones. En cada sección clave «se posa» junto al titular. Debe ser sutil y elegante, nunca infantil.
- MICROINTERACCIONES: las tarjetas de plan se inclinan levemente con el cursor (efecto 3D), las insignias de «Verificada RNT» brillan una vez al entrar en pantalla y los números de las ventanas de cancelación cuentan hacia arriba.
- Respeta prefers-reduced-motion: con esa preferencia activa, todo se ve estático y completo, sin perder información.»

### S4 · Secciones, en este orden

«1. NAVEGACIÓN fija y translúcida (fondo con blur): colibrí + «Diverso» a la izquierda; enlaces «Cómo funciona», «Confianza», «Agencias»; botón pequeño «Descargar».
2. HERO
   - Titular: «Antioquia, sin letra pequeña.»
   - Subtítulo: «Planes de agencias verificadas, con precio final, cupos reales y reseñas de quien sí viajó.»
   - CTA principal: botón grande «Descargar para Android», con ícono de Android y debajo, en texto pequeño: «APK · versión {VERSION} · {TAMAÑO} MB».
   - CTA secundario (enlace de texto): «Ver cómo funciona».
3. TRES PILARES DE CONFIANZA, como tarjetas grandes con ícono de línea:
   «Agencias verificadas» (RNT y Cámara de Comercio) · «Precio final, sin sorpresas» · «Reseñas de quien viajó».
   Al pasar el mouse, cada tarjeta se voltea y muestra un ejemplo de la app (la insignia «Verificada RNT», una ficha de precio, una reseña con estrellas).
4. CÓMO FUNCIONA, en 4 pasos sobre una línea de recorrido (el colibrí la sigue): Explora → Compara → Reserva y paga → Viaja y cuenta cómo te fue.
5. LA APP POR DENTRO: un carrusel horizontal de mockups Android con capturas reales (dejaré los espacios marcados): Explorar, Ficha del plan, Comparador, Pago con Wompi y Mis reservas. Cada captura lleva una leyenda de una línea.
6. COMPARADOR INTERACTIVO (la sorpresa de la página): un mini-demo con 3 planes de EJEMPLO (rotulados claramente como ejemplo) y un selector de «¿Cuántos viajan?» de 1 a 6 personas. Al moverlo, el precio total de cada plan se recalcula con animación y se resalta el de mejor precio. Así se demuestra la transparencia en lugar de solo prometerla.
7. DESTINOS Y CATEGORÍAS: mosaico tipo bento con las fotos de Guatapé, el Peñol y Santa Fe de Antioquia + chips de las 6 categorías.
8. CANCELACIÓN CLARA: una línea de tiempo visual con las ventanas de 72, 48 y 24 horas antes de la salida, explicada en una frase: «Cada plan te dice desde el inicio hasta cuándo puedes cancelar y cuánto te devuelven».
9. PARA AGENCIAS: banda ancha en monte oscuro #1D382A: «¿Tienes una agencia con RNT? Publica tus planes en Diverso» + botón «Quiero publicar» que lleva a {URL_PANEL}.
10. DESCARGA (la sección más trabajada de la página):
   - Botón grande «Descargar para Android» → {APK_URL}, con el atributo download.
   - En computador: un código QR grande que apunta a {APK_URL}, con el texto «Escanéalo con tu celular Android».
   - Detección de dispositivo: en Android, el botón queda arriba y destacado; en iPhone se muestra «Muy pronto en iPhone» y no se ofrece el APK; en computador, el QR va primero.
   - Guía de instalación en 3 pasos ilustrados: 1) Descarga el archivo. 2) Ábrelo y, si Android lo pide, permite instalar desde esta fuente. 3) Abre Diverso y crea tu cuenta.
   - Datos del archivo en tipografía pequeña: versión, tamaño, fecha y requisito mínimo de Android ({VERSION}, {TAMAÑO}, {FECHA}, {ANDROID_MIN}).
11. PREGUNTAS FRECUENTES en acordeón: ¿Es seguro instalar el APK? · ¿Por qué todavía no está en Google Play? (respuesta: es una versión piloto) · ¿Me van a cobrar de verdad? · ¿Cómo cancelo una reserva? · ¿Cómo sé que una agencia es confiable?
12. FOOTER: colibrí, «Hecho en Antioquia», enlaces a Términos y condiciones y a Política de tratamiento de datos (Ley 1581 de 2012), contacto, y crédito de las fotos.»

### S5 · Reglas de honestidad (obligatorias)

«- La app es una versión piloto y LOS PAGOS ESTÁN EN MODO DE PRUEBA: no se cobra dinero real. Muéstralo como un aviso amable y visible (una píldora o banda delgada cerca del CTA y la respuesta clara en las preguntas frecuentes), nunca escondido.
- NO uses la insignia oficial «Disponible en Google Play»: la app todavía no está en la tienda. Diseña un botón propio.
- NO inventes testimonios, nombres de usuarios, cifras («+10.000 viajeros»), calificaciones ni logos de medios o aliados. Donde haga falta un dato real, deja un marcador visible tipo {DATO}.
- Los planes y precios del comparador deben decir «Ejemplo».»

### S6 · Requisitos técnicos

«- Mobile-first: casi todos llegarán desde el celular. Que se vea impecable en 360 px y que escale con elegancia hasta 1440 px.
- Accesibilidad AA: contraste mínimo 4,5:1 en texto, foco visible, textos alternativos en todas las fotos, HTML semántico y botones de 44 px o más.
- Rendimiento: imágenes en WebP con lazy loading, sin librerías pesadas (animaciones con CSS, SVG y un poco de JS; GSAP solo si de verdad hace falta). Meta: Lighthouse 90 o más en móvil.
- SEO y redes: title, meta description, Open Graph con imagen 1200×630 (colibrí + foto del Peñol), favicon del colibrí e idioma es-CO.
- Modo claro y oscuro automáticos con la paleta de arriba.
- Pon al inicio del código, como variables fáciles de cambiar: APK_URL, VERSION, TAMAÑO, FECHA, ANDROID_MIN y URL_PANEL.
- ~~Entrégala como una sola página autocontenida (HTML + CSS + JS, o React + Tailwind), lista para publicar en un hosting estático.~~»

Corrección de la persona usuaria (L4): «estas creando un solo index html, hazlo con astro». Entrega: un proyecto Astro
con salida estática (`npm run build` → `dist/`), listo para publicar en un hosting estático. Las variables
APK_URL, VERSION, TAMAÑO, FECHA, ANDROID_MIN y URL_PANEL siguen juntas y fáciles de cambiar, ahora en un archivo de
configuración del proyecto.

Pedido de la persona usuaria (L6): «ten buenas practicas y divide muy bien los archivos entre carpetas».

## Tasks

| ID | Specs | Qué | Ruta | Estado | Commit |
|---|---|---|---|---|---|
| T1 | S2, S6 | Recursos: fotos de Unsplash en alta en WebP (varios anchos), colibrí recortado, favicons e imagen Open Graph 1200×630 | parent | hecho (ver L3) | ver L3 |
| T2 | S1–S6 | La página completa: las 12 secciones, interacciones, modo claro/oscuro, accesibilidad y rendimiento. Primero como `index.html` único (L5); reabierta por L4: proyecto Astro con un componente por sección | worker | en curso | — |
| T3 | S3, S4, S6 | Verificación: 360 y 1440 px, modo oscuro, movimiento reducido, contraste, peso de la página, enlaces | verify | hecho (ver L7) | — |
| T4 | S3, S4, S6, L6 | Corregir los defectos de L7 y volver a verificarlos | worker + verify | hecho (ver L8) | ver git log |

## Log

- L1 (pedido original, textual): las secciones S1 a S6 de arriba y, al final, «debemos de crear una landing page para
  promocionar nuestro producto».
- L2 (decisiones del orquestador, sin consulta porque no cambian el producto):
  - Ubicación `apps/landing/` (estática, sin build): `index.html` con CSS y JS en línea, más `assets/`.
  - Fotos: las mismas tres de Unsplash que ya usa el login de la app (`apps/viajero/assets/login/README.md`, con
    autor y licencia), pero bajadas en alta resolución, porque los recortes de 600 × 800 no sirven para un hero.
  - Colibrí: el PNG de la marca (`apps/viajero/assets/logo_diverso.png`, silueta negra con transparencia) usado como
    máscara CSS, para que tome el color de la marca en claro y en oscuro. No hay SVG en el repositorio.
  - Variables con datos reales donde se conocen: `VERSION` 1.0.0 (`app.json`), `ANDROID_MIN` Android 7.0 (`minSdk 24`
    de React Native), `TAMAÑO` 33 (el APK release arm64 que ya se instala). `APK_URL`, `FECHA` y `URL_PANEL` quedan
    como marcadores visibles.
  - Capturas del carrusel: espacios marcados, como pide S4.5. La pantalla del teléfono del hero es una recreación en
    HTML de «Explorar», con planes de ejemplo.
  - No se usa el canvas de diseño: el brief define una sola idea creativa y pide el producto final.
- L3 (T1, hecho): fotos de 2400 px bajadas del enlace oficial de Unsplash (200, `image/jpeg`); el Peñol y Santa Fe
  son verticales (2400 × 3600) y Guatapé horizontal (2400 × 1600). WebP calidad 74: el hero en el celular pesa
  57 KB (480 px) a 146 KB (800 px). La foto del Peñol es de día: el amanecer es un tratamiento de color. Open Graph
  revisado a ojo (banda monte oscuro con el colibrí y el titular, degradado suave hacia la foto). Créditos y licencia
  en `apps/landing/assets/README.md`.
- L4 (corrección de la persona usuaria, textual, durante T3): «estas creando un solo index html, hazlo con astro».
  Se reescribe la última línea de S6 y se reabre T2. Decisiones del orquestador:
  - Astro 7 (Node 24 instalado; Astro pide ≥ 22.23.4), salida estática, npm como el resto del monorepo.
  - Un componente `.astro` por sección y piezas reutilizables (botón de descarga, teléfono, colibrí). Configuración en
    `src/config.ts`. CSS con tokens globales y estilos por componente; scripts en TypeScript que Astro empaqueta.
  - Fotos fuente en `src/assets/photos/` (JPG de 1600 a 2000 px, el Peñol con el recorte sobre la roca) servidas con
    `<Picture>` de `astro:assets` en AVIF y WebP con `srcset`. Los WebP hechos a mano de T1 dejan de usarse.
  - Manrope autoalojada con `@fontsource-variable/manrope`: es la misma fuente de Google Fonts, pero sin pedirla a un
    tercero (mejor rendimiento y privacidad).
- L5 (T2, primera versión, sin commit): `index.html` único de 109 KB, revisado en el navegador a 1280 y 360 px en
  oscuro. Funciona: comparador (con 4 viajeros el Plan B sale «No alcanza: quedan 3 cupos» y gana el Plan C con
  $ 660.000; la región viva lo anuncia), detección de dispositivo (6 UA reales), QR (decodificado con zxing: 33×33
  para una URL de 47 caracteres y 49×49 para una de 125), pilares que se voltean y ventanas que cuentan. Se
  corrigieron: la etiqueta «Ejemplo» encima del título en el teléfono, el trazo del colibrí que cruzaba el
  contenido (ahora solo vive en el margen izquierdo si mide ≥ 72 px y se posa junto al antetítulo de cada sección), la
  línea de recorrido de «Cómo funciona» y el botón de descarga en dos líneas a 360 px. Es la base de la versión Astro.
- L6 (pedido de la persona usuaria, textual, durante T2): «ten buenas practicas y divide muy bien los archivos entre
  carpetas». Contexto: la primera versión Astro (31 pruebas, `astro check` y build limpios) tenía `formatCOP` dentro
  del comparador aunque lo usan tres secciones, piezas de una sola sección en `components/ui/` y `src/scripts/`
  mezclando lógica pura con código del DOM. Decisión del orquestador (estructura por sección, como las `features/`
  de las apps):
  - `src/sections/<sección>/`: todo lo que usa una sola sección (su componente, sus piezas, su modelo y su script).
  - `src/components/ui/`: piezas que usan dos o más secciones; `src/components/site/`: el marco de la página
    (navegación, pie, colibrí guía).
  - `src/lib/`: TypeScript puro sin DOM, con pruebas; `src/scripts/`: comportamiento del navegador que comparten varias
    secciones. Nombres: `*.client.ts` corre en el navegador y toca el DOM; `*.ts` es lógica pura.
  - `src/config/site.ts` para las variables; `tests/` es espejo de `src/`; un `README.md` de la app explica la
    estructura, los comandos, la configuración, cómo agregar las capturas y cómo publicar.
  - Se borran la versión de un solo archivo (`index.html`, sin commit) y los WebP hechos a mano (`assets/img/`).
- L7 (T3, verificador independiente): S1, S2, S4, S5 aprobadas; S3, S6 y L6 parciales. Lighthouse móvil 97 / 100 / 100 /
  100 (LCP 2,5 s, CLS 0, 217 KiB). Comparador, dispositivos (Android, iPhone, iPadOS, computador), FAQ y página sin
  JS correctos. Defectos: (1) a 360 px el colibrí tapa los círculos 1–3 de «Cómo funciona»; (2) contraste AA en el
  hero a 360 px en claro: «Ver cómo funciona» 3,97:1 y «APK · versión…» 4,47:1; (3) banda de niebla con canto recto
  mientras se abre; (4) chips del teléfono cortados (1440) o ausentes (360); (5) tarjetas que se voltean al enfocar
  con Tab y Enter las devuelve; (6) sin JS, a 360 px la navegación fija mide 151 px y tapa contenido;
  (7) `scripts/dom.ts` usa el DOM sin ser `*.client.ts`; (8) `public/colibri-*.png` con nombre en español; detalles: QR
  sin JS, script en línea del hero, tarjeta de precio a 360 px, palabra sola en la píldora, título de pasos en iPhone,
  miniaturas más grandes de lo que se ven (~42 KiB).
- L8 (T4): los 12 defectos corregidos y re-verificados por el verificador independiente, sin regresiones. Lighthouse
  móvil 99 / 100 / 100 / 100 (LCP 2,2 s, CLS 0, 176 KiB). Contraste del hero a 360 px ≥ 6,03:1 en claro, oscuro y
  movimiento reducido. El QR se genera al construir (decodifica al `APK_URL` configurado) y el JS del navegador baja a
  11 KB. Prueba de estructura nueva (`tests/structure.test.ts`): ningún `*.ts` puro usa el DOM. Aviso del verificador
  aplicado: `.topo` usa `overflow: clip` (con `hidden` la sección se desplazaba por dentro con `scrollIntoView`).
  Queda como está, a propósito: sin JavaScript un iPhone también ve la oferta del APK (la detección necesita JS).
  `npm test` 50/50, `astro check` 0 errores.
- L9 (pedido de la persona usuaria, textual): «llenemos las capturas de pantalla, eliminemos cualquier cosa que diga que
  la app es de prueba o esta en prueba o que es todo de ejemplo, ponlo como si ya estuviera lista». Capturas: hechas
  con la app real en web contra la nube (cuenta demo, 390 × 844 ×3, sin pagar ni crear datos) en
  `src/assets/screens/` y servidas con `<Picture>`; la ficha y el pago usan «Experiencia barista y catación premium»,
  el único plan cuya portada coincide con su título. El resto del pedido choca con S5 (honestidad) mientras los pagos
  sigan en el sandbox de Wompi: queda pendiente de la decisión de la persona usuaria.
- L10 (decisión de la persona usuaria): «Tono de lanzamiento, una mención honesta (recomendado)». Reemplaza a S5 en lo
  que choca: sin «piloto» ni rótulos de «Ejemplo»; el teléfono del hero usa la captura real de Explorar; los pilares
  muestran «Así se ve en la app» y la reseña es solo la interfaz (sin nombre, cita ni conteo); el comparador lleva una
  sola línea de «precios ilustrativos». Mientras los pagos sigan en el sandbox quedan solo dos menciones: la línea
  «Por ahora los pagos de la app no cobran dinero real.» junto al botón de Descarga y la respuesta de «¿Me van a
  cobrar de verdad?». El README dice que se borran cuando haya pagos reales. Revisado en el navegador a 1280 px: el
  teléfono muestra la captura y la línea de Descarga se ve. La captura `payment.png` conserva el aviso de modo de prueba
  de la propia app.
- L11 (pedido de la persona usuaria, textual): «tambien necesito un boton que me lleve al panel de agencias, algo como
  "iniciar sesion"». Enlace «Iniciar sesión» a `PANEL_URL` en la navegación, con el nombre accesible «Iniciar sesión en
  el panel de agencias»: botón secundario junto a «Descargar» desde 720 px y dentro del menú en el celular. Revisado
  a 1280 y 360 px, sin desborde.
