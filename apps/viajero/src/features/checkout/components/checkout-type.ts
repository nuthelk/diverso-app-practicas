import { manropeFamily, type FontWeight, type TypeStyle } from '@/ui/theme';

/**
 * Un texto de los mockups del pago (`FinalCheckout`, `FinalPago`, `FinalConfirmacion`) con su tamaño,
 * peso e interlínea exactos: Manrope del peso (nunca `fontWeight`, ver `typography.ts`), interlínea
 * natural si no se da y tracking en px (em × tamaño).
 */
export function font(fontSize: number, weight: FontWeight, lineHeight?: number, letterSpacing = 0): TypeStyle {
  return {
    fontSize,
    fontFamily: manropeFamily(weight),
    ...(lineHeight === undefined ? null : { lineHeight }),
    letterSpacing,
  };
}
