// Arma los artboards autocontenidos en design/panel-redesign/ a partir de screens/*.mjs.
// Uso: `node build.mjs` (todo + design.json) o `node build.mjs <módulo>` (solo ese módulo, sin tocar design.json).
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = dirname(here);

const ARTBOARDS = [
  { file: '01-fundamentos.html', module: 'foundations', title: '01 · Fundamentos del rediseño', tradeoff: 'Un solo acento verde sobre blanco y negro: calma y legibilidad; el estado depende de etiquetas, no del color', width: 1440, height: 1640 },
  { file: '02-login.html', module: 'auth', title: '02 · Iniciar sesión', tradeoff: 'Panel de marca con curvas de nivel junto al formulario; en celular el panel de marca desaparece', width: 1440, height: 900 },
  { file: '03-registro.html', module: 'auth', title: '03 · Crear cuenta', tradeoff: 'Explica los tres pasos antes de pedir datos; un formulario corto de tres campos', width: 1440, height: 900 },
  { file: '04-onboarding.html', module: 'auth', title: '04 · Registrar la agencia', tradeoff: 'Pantalla enfocada sin menú: la agencia no puede usar el panel hasta enviar sus datos', width: 1440, height: 1000 },
  { file: '05-resumen.html', module: 'overview', title: '05 · Resumen', tradeoff: 'El próximo pago y las salidas mandan; los planes quedan como lista compacta al final', width: 1440, height: 1440 },
  { file: '06-resumen-oscuro.html', module: 'overview', title: '06 · Resumen en modo oscuro, menú abierto', tradeoff: 'Negro suave con verde atenuado; el menú extendido empuja el contenido en vez de taparlo', width: 1440, height: 1440 },
  { file: '07-resumen-movil.html', module: 'overview', title: '07 · Resumen en el celular', tradeoff: 'El riel se vuelve barra inferior y menú deslizable; las cifras pasan a 2 × 2', width: 390, height: 2540 },
  { file: '08-planes.html', module: 'plans', title: '08 · Planes', tradeoff: 'Tarjetas con portada para reconocer cada plan; menos densas que una tabla', width: 1440, height: 1060 },
  { file: '09-fechas-y-cupos.html', module: 'plans', title: '09 · Fechas y cupos (panel lateral)', tradeoff: 'Se editan fechas sin salir de Planes; el panel tapa parte de la lista mientras está abierto', width: 1440, height: 900 },
  { file: '10-nuevo-plan.html', module: 'plans', title: '10 · Nuevo plan', tradeoff: 'Índice fijo y vista previa al lado del formulario; exige pantalla ancha para lucirse', width: 1440, height: 1910 },
  { file: '11-plan.html', module: 'plan', title: '11 · Página del plan', tradeoff: 'Cifras, ventas por mes y compradores en una vista; mucha información en poco espacio', width: 1440, height: 1370 },
  { file: '12-salida.html', module: 'plan', title: '12 · Salida y lista de viajeros', tradeoff: 'La lista de viajeros con llegada marcable es el centro; las descargas quedan como acciones secundarias', width: 1440, height: 930 },
  { file: '13-ventas.html', module: 'money', title: '13 · Ventas', tradeoff: 'Filtros en una sola fila y tabla densa; el detalle de cada reserva queda a un clic', width: 1440, height: 970 },
  { file: '14-estadisticas.html', module: 'money', title: '14 · Estadísticas (modo oscuro)', tradeoff: 'Barras grises con el período actual resaltado; se lee la tendencia sin leyendas largas', width: 1440, height: 1030 },
  { file: '15-liquidaciones.html', module: 'money', title: '15 · Liquidaciones', tradeoff: 'Lista y detalle lado a lado: se compara sin abrir otra página; en celular el detalle va debajo', width: 1440, height: 960 },
  { file: '16-cuenta-dispersiones.html', module: 'money', title: '16 · Cuenta para dispersiones', tradeoff: 'Formulario corto con la explicación al lado; nada de tarjetas vacías', width: 1440, height: 760 },
  { file: '17-resenas.html', module: 'agency', title: '17 · Reseñas', tradeoff: 'Resumen de calificaciones fijo a la izquierda y respuesta en línea en cada reseña', width: 1440, height: 1050 },
  { file: '18-perfil.html', module: 'agency', title: '18 · Perfil de la agencia', tradeoff: 'La verificación (RNT) se ve aparte de los datos editables, para que no se confundan', width: 1440, height: 760 },
  { file: '19-admin-verificacion.html', module: 'admin', title: '19 · Admin: verificación de agencias', tradeoff: 'Lista y ficha de la agencia lado a lado para decidir sin cambiar de página', width: 1440, height: 1030 },
];

const only = process.argv[2];
const modules = new Map();
let failures = 0;

for (const artboard of ARTBOARDS) {
  if (only && artboard.module !== only) continue;
  const source = join(here, 'screens', `${artboard.module}.mjs`);
  if (!existsSync(source)) {
    console.log(`omitido  ${artboard.file} (falta screens/${artboard.module}.mjs)`);
    continue;
  }
  if (!modules.has(artboard.module)) modules.set(artboard.module, (await import(pathToFileURL(source).href)).default);
  const render = modules.get(artboard.module)[artboard.file];
  if (!render) {
    console.log(`omitido  ${artboard.file} (screens/${artboard.module}.mjs no lo exporta)`);
    continue;
  }
  const html = render();
  // Regla del canvas: nada de URL externas (fuentes, imágenes, scripts).
  const external = html.match(/(?:src|href)\s*=\s*["']\s*(?:https?:)?\/\/[^"']*/gi) || html.match(/url\(\s*["']?(?:https?:)?\/\//gi) || html.match(/@import/gi);
  if (external) {
    console.error(`ERROR    ${artboard.file}: referencia externa ${external[0]}`);
    failures += 1;
    continue;
  }
  writeFileSync(join(out, artboard.file), html);
  console.log(`escrito  ${artboard.file} (${Math.round(html.length / 1024)} KB)`);
}

if (!only) {
  const artboards = ARTBOARDS.filter((artboard) => existsSync(join(out, artboard.file))).map(({ module, ...entry }) => entry);
  const manifest = {
    title: 'Rediseño total del panel de agencias',
    feature: 'odd/tasks/panel-redesign.md',
    brief: 'Panel de agencias de Diverso rediseñado desde el login: limpio, compacto, moderno, blanco y negro con modo claro y oscuro, tipografía DIN y menú lateral pequeño con iconos que se extiende.',
    artboards,
  };
  writeFileSync(join(out, 'design.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`design.json con ${artboards.length} artboards`);
}

process.exitCode = failures ? 1 : 0;
