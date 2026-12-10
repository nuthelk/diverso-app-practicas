import type { Href } from 'expo-router';

/** Lo que se usa del router de Expo para `goTo`. */
export interface GoToRouter {
  canDismiss: () => boolean;
  dismissAll: () => void;
  replace: (href: Href) => void;
}

/**
 * Navega a [route] dejando la pila SOLO con ella (no se apila encima). Lo usan el
 * resultado del pago (`/reserva/:id`, `/reservas`), la confirmación y la vuelta del WebView: así
 * «atrás» no devuelve al checkout ni a un pago ya resuelto.
 */
export function goTo(router: GoToRouter, route: string): void {
  if (router.canDismiss()) router.dismissAll();
  router.replace(route as Href);
}
