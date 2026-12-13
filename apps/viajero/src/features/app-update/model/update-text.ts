import type { UpdateFailure } from './update-rules';

/** Textos del aviso de versión nueva (lo que ve la persona). */
export const UPDATE_TITLE = 'Hay una versión nueva';
export const UPDATE_BUTTON = 'Actualizar';
export const POSTPONE_BUTTON = 'Más tarde';
export const RETRY_BUTTON = 'Reintentar';
export const UPDATE_ERROR_TEXT = 'No se pudo descargar la actualización.';
export const MANDATORY_TEXT = 'Para seguir usando Diverso necesitas instalar esta versión.';
export const INSTALLING_TEXT = 'Abriendo el instalador…';
/** Nombre del velo de la hoja (es un botón): equivale a «Más tarde». */
export const UPDATE_DISMISS_LABEL = 'Recordármelo más tarde';

export const versionText = (version: string) => `Versión ${version}`;
export const downloadingText = (percent: number) => `Descargando… ${percent}%`;

/** «Versión de la app», en Perfil. */
export const VERSION_SECTION_TITLE = 'Versión de la app';
export const INSTALLED_VERSION_LABEL = 'Versión instalada';
export const SEARCH_BUTTON = 'Buscar actualización';
export const UP_TO_DATE_TEXT = 'Ya tienes la versión más reciente.';
export const UNSUPPORTED_TEXT = 'La app solo se actualiza desde aquí en Android.';
export const INSTALL_PROGRESS_TEXT = 'Instalando…';
export const INSTALL_HINT = 'Confirma en la ventana de Android. Diverso se cierra para actualizarse.';

export const updateFailureText: Record<UpdateFailure, string> = {
  check: 'No pudimos buscar la actualización. Revisa tu conexión a internet e intenta de nuevo.',
  download: 'No pudimos descargar la actualización. Revisa tu conexión y el espacio libre del celular, e intenta de nuevo.',
  installer: 'No pudimos abrir el instalador de Android. Intenta de nuevo.',
  'not-installed':
    'La actualización no se instaló. Si Android te pidió permiso, permite que Diverso instale apps y vuelve a intentarlo.',
};
