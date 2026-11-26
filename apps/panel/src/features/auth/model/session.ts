/** Guard de sesión (equivale al redirect global de go_router): a dónde mandar, o null si no hace falta. */
export function sessionRedirect(path: string, userId: string | null | undefined): string | null {
  const isPublic = path === '/login' || path === '/starter' || path.startsWith('/legal/');
  if (!userId && !isPublic) return '/login';
  if (userId && path === '/login') return '/starter';
  return null;
}
