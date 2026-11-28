import { useState, type ReactNode } from 'react';

/**
 * Lo que el guard pinta en lugar de una pantalla sin datos protegidos de la que saca al usuario (las
 * de acceso y el consentimiento: `isStickyScreen`). Las demás pantallas se cambian por el fondo vacío
 * en cuanto el guard las saca; estas, una vez a la vista, se quedan montadas hasta que la navegación
 * las quita (D-l). Así, al entrar, la pantalla siguiente aparece con su fundido ENCIMA del abanico:
 * si el login pasara al fondo vacío al soltar la pausa, quedarían cuadros sin nada mientras Explorar
 * se monta. Lo mismo al aceptar en «Antes de continuar» (T21): el consentimiento sigue a la vista
 * hasta que entra el destino.
 *
 * Si nunca estuvo a la vista (un enlace a `/login` con sesión) no se monta: no asoma.
 */
export function StickyScreenLayout({
  visible,
  placeholder,
  children,
}: {
  visible: boolean;
  placeholder: ReactNode;
  children: ReactNode;
}) {
  const [shown, setShown] = useState(visible);
  // Estado derivado de un render anterior (patrón de React): una vez a la vista, queda.
  if (visible && !shown) setShown(true);
  return visible || shown ? children : placeholder;
}
