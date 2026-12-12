import { createHashRouter, data, useParams, type LoaderFunctionArgs, type RouteObject } from 'react-router';
import RootLayout, { LoadingScreen } from './layouts/RootLayout';
import PanelLayout from './layouts/PanelLayout';
import FocusedLayout from './layouts/FocusedLayout';
import ErrorPage from './ErrorPage';
import HomePage from './HomePage';
import { match as isLegalDocument } from './params/doc';
import LoginPage from '@/features/auth/pages/LoginPage';
import SignUpPage from '@/features/auth/pages/SignUpPage';
import StarterPage from '@/features/auth/pages/StarterPage';
import AcceptDocumentsPage from '@/features/legal/pages/AcceptDocumentsPage';
import LegalPage from '@/features/legal/pages/LegalPage';
import AdminAgenciesPage from '@/features/admin/pages/AdminAgenciesPage';
import AdminPayoutsPage from '@/features/admin/pages/AdminPayoutsPage';
import OnboardingPage from '@/features/agencies/pages/OnboardingPage';
import AgencyProfilePage from '@/features/agencies/pages/AgencyProfilePage';
import ReviewsPage from '@/features/reviews/pages/ReviewsPage';
import OverviewPage from '@/features/overview/pages/OverviewPage';
import PlansPage from '@/features/plans/pages/PlansPage';
import PlanFormPage from '@/features/plans/pages/PlanFormPage';
import PlanInsightsPage from '@/features/plan-insights/pages/PlanInsightsPage';
import DeparturePage from '@/features/departures/pages/DeparturePage';
import SalesPage from '@/features/sales/pages/SalesPage';
import StatisticsPage from '@/features/statistics/pages/StatisticsPage';
import SettlementsPage from '@/features/settlements/pages/SettlementsPage';
import SettlementDetailPage from '@/features/settlements/pages/SettlementDetailPage';
import PayoutAccountPage from '@/features/settlements/pages/PayoutAccountPage';

/** Respuesta 404 del router: la dibuja `ErrorPage` como «No encontramos esta página». */
const notFound = () => data(null, { status: 404, statusText: 'Not Found' });

/**
 * Envoltorios de ruta: leen los parámetros de la URL con `useParams` y se los pasan a la página como props
 * (`<PlanFormPage planId={id} />`). Así las páginas no dependen del router y se prueban solo con props.
 * La `key` rehace la página al cambiar de id (otro plan, otra salida, otra liquidación) para que no arrastre el estado del anterior.
 */
export function LegalRoute() {
  const { doc } = useParams();
  return <LegalPage doc={doc ?? ''} />;
}

export function EditPlanRoute() {
  const { id } = useParams();
  return <PlanFormPage key={id ?? ''} planId={id} />;
}

export function PlanInsightsRoute() {
  const { id } = useParams();
  return <PlanInsightsPage key={id} planId={id!} />;
}

export function DepartureRoute() {
  const { id } = useParams();
  return <DeparturePage key={id} planDateId={id!} />;
}

export function SettlementDetailRoute() {
  const { id } = useParams();
  return <SettlementDetailPage key={id} id={id!} />;
}

/**
 * Árbol de rutas del panel (todas sus URLs; `routes/tree.test` las fija). Todo cuelga del layout raíz; las
 * secciones de la agencia van además dentro de `PanelLayout` (el Shell). El hijo sin ruta con `errorElement` hace que
 * un error o un 404 se dibujen DENTRO del layout raíz (con tema, guard, toast).
 */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    hydrateFallbackElement: <LoadingScreen />,
    errorElement: <ErrorPage />,
    children: [
      {
        errorElement: <ErrorPage />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'login', element: <LoginPage /> },
          { path: 'registro', element: <SignUpPage /> },
          { path: 'starter', element: <StarterPage /> },
          { path: 'consentimiento', element: <AcceptDocumentsPage /> },
          {
            // El documento es opcional y, si viene, tiene que existir (si no, 404).
            path: 'legal/:doc?',
            loader: ({ params }: LoaderFunctionArgs) => {
              if (params.doc !== undefined && !isLegalDocument(params.doc)) throw notFound();
              return null;
            },
            element: <LegalRoute />,
          },
          { path: 'admin', element: <AdminAgenciesPage /> },
          { path: 'admin/dispersiones', element: <AdminPayoutsPage /> },
          // El registro de la agencia va sin el riel: misma guarda que el panel, con la barra propia de la página.
          { element: <FocusedLayout />, children: [{ path: 'onboarding', element: <OnboardingPage /> }] },
          {
            element: <PanelLayout />,
            children: [
              { path: 'perfil', element: <AgencyProfilePage /> },
              { path: 'resenas', element: <ReviewsPage /> },
              { path: 'dashboard', element: <OverviewPage /> },
              { path: 'planes', element: <PlansPage /> },
              { path: 'planes/nuevo', element: <PlanFormPage /> },
              { path: 'planes/editar/:id?', element: <EditPlanRoute /> },
              // `planes/nuevo` y `planes/editar` ganan por ser rutas fijas: un plan nunca se llama «nuevo».
              { path: 'planes/:id', element: <PlanInsightsRoute /> },
              { path: 'salidas/:id', element: <DepartureRoute /> },
              { path: 'ventas', element: <SalesPage /> },
              { path: 'estadisticas', element: <StatisticsPage /> },
              { path: 'liquidaciones', element: <SettlementsPage /> },
              { path: 'liquidaciones/:id', element: <SettlementDetailRoute /> },
              { path: 'cuenta-dispersiones', element: <PayoutAccountPage /> },
            ],
          },
          // Cualquier otra dirección: 404 dentro del layout raíz.
          {
            path: '*',
            loader: () => {
              throw notFound();
            },
          },
        ],
      },
    ],
  },
];

/** El router del panel: por hash (`#/planes`), porque el hosting estático no devuelve index.html para otras rutas. */
export function createRouter() {
  return createHashRouter(routes);
}
