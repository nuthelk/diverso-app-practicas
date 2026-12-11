import { fireEvent, screen, within } from '@testing-library/react-native';

import { PlanCardList } from '@/features/catalog/components/PlanCardList';

import { renderWithTheme } from '../../../ui/support/render-with-theme';
import { cardPlan, wednesday } from '../../../ui/components/plan/plan-fixtures';

jest.mock('@/features/plan/navigation/open-plan', () => ({
  ...jest.requireActual('@/features/plan/navigation/open-plan'),
  useOpenPlan: () => jest.fn(),
}));

/**
 * Lista de tarjetas `PlanListCard` que comparten los resultados de Explorar y las listas de planes
 * (`FinalPlanesAgencia`): en orden, con la salida de cada ítem, la variante de la tarjeta, comparar
 * opcional, las primeras escalonadas y rejilla en pantallas anchas.
 */

const plans = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => cardPlan({ id, title: `Plan ${id}` }));
const entries = plans.map((plan) => ({ plan }));
const cardIds = () => screen.getAllByTestId(/^plan-list-card-[a-z]$/).map((c) => c.props.testID);

test('una tarjeta por plan, en el orden recibido', async () => {
  await renderWithTheme(<PlanCardList entries={[entries[2]!, entries[0]!, entries[1]!]} gridWidth={null} animationKey="k" />);

  expect(cardIds()).toEqual(['plan-list-card-c', 'plan-list-card-a', 'plan-list-card-b']);
});

test('cada tarjeta muestra la salida de su ítem (la del fin de semana) o la próxima', async () => {
  await renderWithTheme(
    <PlanCardList entries={[{ plan: plans[0]!, departure: wednesday }, { plan: plans[1]! }]} gridWidth={null} animationKey="k" />,
  );

  expect(within(screen.getByTestId('plan-list-card-a')).getByText('mié, 2 dic: 23 cupos')).toBeOnTheScreen();
  expect(within(screen.getByTestId('plan-list-card-b')).getByText('dom, 29 nov: 22 cupos')).toBeOnTheScreen();
});

test('la variante de agencia muestra solo la duración', async () => {
  await renderWithTheme(<PlanCardList entries={entries.slice(0, 1)} variant="agency" gridWidth={null} animationKey="k" />);

  expect(screen.getByText('2 días / 1 noche')).toBeOnTheScreen();
  expect(screen.queryByText(/Guatapé,/)).toBeNull();
});

test('sin `onToggleCompare` no hay botón de comparar', async () => {
  await renderWithTheme(<PlanCardList entries={entries.slice(0, 2)} gridWidth={null} animationKey="k" />);

  expect(screen.queryByRole('button', { name: /^Agregar a comparar: / })).toBeNull();
});

test('con `onToggleCompare`, cada tarjeta compara su plan y marca las elegidas', async () => {
  const onToggleCompare = jest.fn();
  await renderWithTheme(
    <PlanCardList entries={entries.slice(0, 2)} compareIds={['b']} onToggleCompare={onToggleCompare} gridWidth={null} animationKey="k" />,
  );

  expect(screen.getAllByRole('button', { name: /^Agregar a comparar: / })).toHaveLength(1);
  expect(screen.getAllByRole('button', { name: /^Quitar de comparar: / })).toHaveLength(1);
  await fireEvent.press(screen.getByRole('button', { name: /^Agregar a comparar: / }));
  expect(onToggleCompare).toHaveBeenCalledWith(plans[0]);
});

test('entran escalonadas solo las 6 primeras (las que se ven al llegar)', async () => {
  await renderWithTheme(<PlanCardList entries={entries} gridWidth={null} animationKey="k" />);

  expect(screen.getByTestId('plan-list-item-a').props.entering).toBeDefined();
  expect(screen.getByTestId('plan-list-item-f').props.entering).toBeDefined();
  expect(screen.getByTestId('plan-list-item-g').props.entering).toBeUndefined();
});

test('con ancho de rejilla va en columnas', async () => {
  await renderWithTheme(<PlanCardList entries={entries.slice(0, 3)} gridWidth={900} animationKey="k" />);

  expect(screen.getByTestId('grid')).toBeOnTheScreen();
  expect(cardIds()).toEqual(['plan-list-card-a', 'plan-list-card-b', 'plan-list-card-c']);
});
