/**
 * El valor de un `<input type="number">` para el borrador: vacío → `null`, si no el número
 * (`+valor`). Así «vaciar el campo» sigue significando «sin valor» para las validaciones del modelo.
 */
export function numberFromInput(value: string): number | null {
  return value === '' ? null : +value;
}
