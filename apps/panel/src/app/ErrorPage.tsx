import { useMemo } from 'react';
import { isRouteErrorResponse, useRouteError } from 'react-router';
import { useAuth } from '@/features/auth/model/auth';
import { errorMessage } from '@/shared/api/errors';
import Logo from '@/shared/ui/Logo';
import { handleError } from './handle-error';

/**
 * Página de error del router (su `errorElement`). Es el contenedor: lee el error de la ruta con
 * `useRouteError`, decide su estado HTTP (404 si la ruta no existe; 500 si algo falló al dibujar o cargar), lo registra
 * con `handleError` y le pasa a `ErrorScreen` lo que hay que mostrar.
 */
export default function ErrorPage() {
  const error = useRouteError();
  const status = isRouteErrorResponse(error) ? error.status : 500;
  // Se registra una vez por error (no en cada dibujo). Una respuesta de error del router (p. ej. el 404) trae su texto
  // en `data` o en `statusText`; cualquier otro error se pasa tal cual.
  const handled = useMemo(() => {
    const raw = isRouteErrorResponse(error) ? (error.data ?? { message: error.statusText }) : error;
    return handleError({ error: raw, status });
  }, [error, status]);
  return <ErrorScreen status={status} error={handled} />;
}

/** Lo que se ve: título, explicación legible y a dónde ir (con sesión, al resumen; sin sesión, a iniciar sesión). */
export function ErrorScreen({ status, error }: { status: number; error: { message: string } | null }) {
  const { userId } = useAuth();
  const notFound = status === 404;
  const signedIn = !!userId;

  // Sin texto útil (o el «Internal Error» genérico) no se le dice nada a quien lo lee: se usa un mensaje general.
  const message = (() => {
    if (notFound) return 'La dirección no existe o cambió de lugar. Revisa que esté bien escrita o vuelve al inicio.';
    const raw = error?.message;
    if (!raw || raw === 'Internal Error') return 'Ocurrió un error inesperado. Intenta de nuevo; si sigue pasando, vuelve al inicio.';
    return errorMessage(error);
  })();

  return (
    <main className="grid min-h-screen place-items-center px-6 py-12">
      <div className="aparecer flex max-w-md flex-col items-center text-center">
        <Logo size={40} className="text-helecho" />
        <p className="etiqueta-seccion mt-5">Error {status}</p>
        <h1 className="mt-2 text-pagina text-balance">{notFound ? 'No encontramos esta página' : 'Algo salió mal'}</h1>
        <p className="mt-3 text-cuerpo text-tinta-2">{message}</p>
        <div className="mt-7 flex flex-wrap justify-center gap-2">
          {signedIn ? (
            <a className="btn btn-primario" href="#/dashboard">
              Ir al resumen
            </a>
          ) : (
            <a className="btn btn-primario" href="#/login">
              Iniciar sesión
            </a>
          )}
          {!notFound && (
            <button type="button" className="btn btn-secundario" onClick={() => location.reload()}>
              Reintentar
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
