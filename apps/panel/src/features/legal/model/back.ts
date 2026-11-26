export type BackDestination = 'back' | '/dashboard' | '/login';

/**
 * A dónde lleva «Volver» en un documento legal. Los enlaces de las autorizaciones abren el documento en una pestaña
 * nueva, que no tiene historial al que volver (`history.length` es 1): ahí se va al resumen con sesión o a iniciar
 * sesión sin ella.
 */
export function backDestination(historyLength: number, signedIn: boolean): BackDestination {
  if (historyLength > 1) return 'back';
  return signedIn ? '/dashboard' : '/login';
}
