# Landing «La app primero»

Rediseño de la landing (`apps/landing`) para que promocione la app del viajero, con su paleta neutra nueva. Rama
`feat/landing-app-first` (worktree `.worktrees/landing-app-first`), sobre `main` en `5a29a0b`. Reemplaza el diseño
«la niebla se levanta» de `odd/tasks/landing-page.md`; las reglas de honestidad de esa tarea siguen vigentes.

## Specs

- **S1** — «quiero que me des mas diseños distintos para la landing page en un canva, necesito que sean super creativos y que no solo tenga imagenes de la piedra del peñol, si no de otros lugares iconicos, tambien de nauraleza de antioquia, rios etc»
- **S2** — «no me gustaron haz otra donde se vea tambien promocionado la app y ten en cuenta el nuevo diseño de la app, ademas no hables de reembolsos»
- **S3** — «Sí, implementarla» (respuesta a «¿Esta dirección sí va, para implementarla en la landing?», sobre la propuesta «La app primero»)

## Tasks

- [x] **T1** (S2, S3) Capturas reales de la app con la paleta nueva, en `src/assets/screens/` — worker — commit: 9fd8419
- [x] **T2** (S1, S2, S3) Tokens neutros, hero con selector de destinos, recorrido de cuatro pasos, galería con categorías, confianza, agencias, descarga y preguntas — worker — commit: 7ec5ed7, 87ea38a
- [x] **T3** (S1) Quince fotos de Antioquia con crédito obligatorio desde una sola fuente de datos — worker — commit: 7ec5ed7
- [x] **T4** (S2) Quitar cancelación, comparador y todo lo que el diseño ya no usa, con una prueba que impide que vuelvan esos textos — worker — commit: 7ec5ed7
- [ ] **T5** (S3) Revisión de la persona usuaria, commit y pull request

## Log

- **L1** — Propuestas en el canvas <https://claude.ai/artifact/PpSf9TVy48QADE7MhmeyCF>. Las seis primeras (Siete letras, Del páramo al mar, Abre la ventana, Álbum de láminas, A cuántas horas, Sin letra pequeña) se descartaron con S2. La séptima, «La app primero» (`App.dc.html`), es la aprobada en S3 y la que se implementa.
- **L2** — Decisiones de diseño que vienen del canvas: fondo blanco y tinta `#121212`, verde `#1C7A4A` solo en la acción principal, lo verificado y una sección; banda de descarga con los valores del modo oscuro de la app. **La página es clara siempre**: se quitó el modo oscuro automático del diseño anterior, porque el aprobado no lo tiene.
- **L3** — Los teléfonos muestran capturas reales, no los dibujos del canvas: así la landing no se desvía de la app y actualizarla es reemplazar imágenes. Se tomaron de la app web contra un servidor local con planes de demostración, sin tocar la nube. Como empiezan pegadas arriba, `PhoneFrame` agrega una franja donde iría la barra de estado (`statusBar`) para que las esquinas no recorten los títulos.
- **L4** — Regla de contenido (S2): la página no habla de reembolsos ni de cancelaciones. Se borraron la sección, la pregunta frecuente y las menciones sueltas (agencias, recorrido). `tests/copy.test.ts` revisa todo `src/` y también que la advertencia de que los pagos no son reales salga exactamente dos veces. Mis reservas se captura en «Historial», que muestra «Reseñar» y calza con el paso 4.
- **L5** — Fotos: Wikimedia Commons, todas CC BY-SA. El crédito visible es obligatorio, así que sale de `src/lib/photo-credits.ts`; el tipo `PhotoName` no deja usar una foto sin crédito y hay prueba de cobertura. Las dos fotos que solo se ven dentro de las capturas (Jericó y la plazuela de la Chinca) van en `SCREEN_PHOTO_CREDITS`. Salieron las tres de Unsplash.
- **L6** — Diferencias con el canvas: (a) en una columna el teléfono del recorrido va antes de los pasos, y al tocar uno vuelve a la vista, porque si no el cambio ocurría fuera de la pantalla; (b) «Iniciar sesión» del panel salió del menú, que el diseño aprobado no tenía, y quedó como «Ya tengo cuenta» junto a «Quiero publicar»; (c) en computador el código QR va antes del botón, como antes; (d) se conserva la fecha de publicación del APK y el trato a iPhone («Muy pronto en iPhone», sin APK).
- **L7** — Carga: las capas que no se ven al abrir llevan `hidden` y se liberan después de `load`. Medido en Chrome: antes de `load` solo bajan la foto y la ficha de Río Claro (en celular también la primera captura del recorrido), la foto es el LCP y el CLS es 0.
- **L8** — Verificación en Chrome (servidor de desarrollo): 1440, 768 y 375 px, y anchos límite de 360 a 1920 sin desborde; cuatro destinos, cuatro pasos, siete filtros y cuatro preguntas; foco visible con teclado; sin JavaScript (primer destino, primer paso y las doce fotos a la vista, sin botones inertes en el hero ni en los filtros); Android e iPhone; sin errores de consola. Contraste del texto sobre las fotos: 3.5:1 en el peor píxel (texto grande, mínimo 3:1). `astro check` sin errores y 101 pruebas en verde. No se corrió `astro build`.
- **L9** — `og-diverso.jpg` se rehízo con el diseño nuevo, y `favicon-32.png` y `apple-touch-icon.png` pasaron al verde `#1C7A4A`. Se borró `hummingbird-512.png`, que nadie usaba.
