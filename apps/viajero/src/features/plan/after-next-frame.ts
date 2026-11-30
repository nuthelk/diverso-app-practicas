/**
 * Corre [callback] en el próximo cuadro (`requestAnimationFrame`), no en el commit de ahora: lo que se
 * monte ahí no frena el cuadro que tiene que aparecer ya (la foto de la ficha empezando a crecer, L28).
 * Devuelve cómo cancelarlo. Módulo aparte para que las pruebas puedan retener ese cuadro.
 */
export function afterNextFrame(callback: () => void): () => void {
  const id = requestAnimationFrame(() => callback());
  return () => cancelAnimationFrame(id);
}
