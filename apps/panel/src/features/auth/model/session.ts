/** Guard de sesión: a dónde mandar, o null si no hace falta. */
export function sessionRedirect(path: string, userId: string | null | undefined): string | null {
  const isPublic = path === '/login' || path === '/registro' || path === '/starter' || path.startsWith('/legal/');
  if (!userId && !isPublic) return '/login';
  if (userId && (path === '/login' || path === '/registro')) return '/starter';
  return null;
}
