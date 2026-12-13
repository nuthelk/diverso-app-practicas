import { Share } from 'react-native';

import { sharePlan } from '@/features/plan/device/share-plan';
import { planShareMessage } from '@/features/plan/model/share-text';
import { showSnackbar } from '@/features/shared/components/snackbar';

import { testPlan } from '../../../support/fake-catalog-repository';

jest.mock('@/features/shared/components/snackbar', () => ({ showSnackbar: jest.fn() }));

/** «Compartir plan»: abre el menú del sistema con el texto del plan y solo avisa si de verdad falló. */

afterEach(() => {
  jest.restoreAllMocks();
  jest.mocked(showSnackbar).mockClear();
});

test('abre el menú del sistema con el texto del plan', async () => {
  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
  await sharePlan(testPlan());
  expect(share).toHaveBeenCalledTimes(1);
  expect(share).toHaveBeenCalledWith({ message: planShareMessage(testPlan()) });
  expect(showSnackbar).not.toHaveBeenCalled();
});

test('cerrar el menú sin compartir no es un error (iOS lo informa)', async () => {
  jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.dismissedAction, activityType: undefined });
  await sharePlan(testPlan());
  expect(showSnackbar).not.toHaveBeenCalled();
});

test('tampoco en la web, donde cerrarlo rechaza con `AbortError`', async () => {
  jest.spyOn(Share, 'share').mockRejectedValue(Object.assign(new Error('Share canceled'), { name: 'AbortError' }));
  await sharePlan(testPlan());
  expect(showSnackbar).not.toHaveBeenCalled();
});

test('si no se puede compartir (la web sin `navigator.share`), lo avisa sin lanzar', async () => {
  jest.spyOn(Share, 'share').mockRejectedValue(new Error('Share is not supported in this browser'));
  await expect(sharePlan(testPlan())).resolves.toBeUndefined();
  expect(showSnackbar).toHaveBeenCalledWith('No pudimos abrir las opciones para compartir.');
});
