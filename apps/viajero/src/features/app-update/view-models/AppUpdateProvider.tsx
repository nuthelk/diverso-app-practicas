import { createContext, useContext, type ReactNode } from 'react';

import { useAppUpdateViewModel, type AppUpdateViewModel } from './useAppUpdateViewModel';

const AppUpdateContext = createContext<AppUpdateViewModel | null>(null);

/**
 * Dueño único de la actualización de la app. El aviso de la raíz (`AppUpdateView`) y la sección del Perfil
 * (`AppVersionView`) leen el mismo estado: una sola descarga, y lo que empieza en uno no se repite en el otro.
 */
export function AppUpdateProvider({ children }: { children: ReactNode }) {
  return <AppUpdateContext.Provider value={useAppUpdateViewModel()}>{children}</AppUpdateContext.Provider>;
}

/** El estado y las acciones de la actualización. Cambia con cada avance de la descarga. */
export function useAppUpdate(): AppUpdateViewModel {
  const vm = useContext(AppUpdateContext);
  if (vm === null) throw new Error('useAppUpdate() necesita un <AppUpdateProvider> arriba (raíz de la app).');
  return vm;
}
