/**
 * `globalSetup` de Jest: la suite corre con el reloj del proceso en Asia/Tokio (UTC+9, sin horario de
 * verano), lejos de Bogotá (UTC−5) y de UTC. Lo que se le muestra al viajero se lee en hora de Bogotá
 * (`src/core/utils/bogota-time.ts`, T20): si una vista leyera los campos locales de un `Date` (la zona
 * del teléfono), aquí daría otra hora y otro día, también en una máquina que está en Bogotá. Corre en
 * el proceso principal antes de crear los workers, que heredan la variable; con `--runInBand` las
 * pruebas usan ese mismo proceso. (`process.env.TZ` asignado dentro de una prueba no sirve: Jest le
 * da a cada archivo una copia de `process.env`.)
 */
module.exports = () => {
  process.env.TZ = 'Asia/Tokyo';
};
