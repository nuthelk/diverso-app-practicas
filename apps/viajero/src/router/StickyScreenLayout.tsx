import { useState, type ReactNode } from 'react';

/**
 * Lo que el guard pinta en lugar de la pantalla de acceso. Las demás pantallas se cambian por el
 * fondo vacío en cuanto el guard las saca; la de acceso no carga datos protegidos y, una vez a la
 * vista, se queda montada hasta que la navegación la quita (D-l). Así, al entrar, la pantalla
 * siguiente aparece con su fundido ENCIMA del abanico: si el login pasara al fondo vacío al soltar
 * la pausa, quedarían cuadros sin nada mientras Explorar se monta.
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
