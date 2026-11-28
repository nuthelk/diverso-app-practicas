import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { SearchBar, type SearchBarTone } from '@/features/catalog/components/SearchBar';
import { darkPalette, lightPalette } from '@/ui/theme';

import { renderWithTheme } from '../../../ui/support/render-with-theme';

/**
 * Buscador en píldora (`FinalExplorar` 52, `FinalFiltros` 48): lupa, campo y, con texto, el ✕ que lo
 * borra; el de superficie marca el foco con el borde de la marca.
 */

const styleOf = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

function Harness({ tone, onClear }: { tone?: SearchBarTone; onClear?: () => void }) {
  const [text, setText] = useState('');
  return (
    <SearchBar
      testID="search"
      tone={tone}
      value={text}
      onChangeText={setText}
      placeholder="Guatapé, café, parapente…"
      accessibilityLabel="Buscar planes"
      onClear={
        onClear
          ? () => {
              setText('');
              onClear();
            }
          : undefined
      }
    />
  );
}

/** La píldora es el padre del campo. */
const pill = () => (screen.getByLabelText('Buscar planes') as unknown as { parent: { props: { style?: unknown } } }).parent;

describe('SearchBar', () => {
  test('el ✕ aparece con texto y borra', async () => {
    const onClear = jest.fn();
    await renderWithTheme(<Harness onClear={onClear} />);
    expect(screen.queryByRole('button', { name: 'Borrar búsqueda' })).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Buscar planes'), 'café');
    await fireEvent.press(screen.getByRole('button', { name: 'Borrar búsqueda' }));

    expect(onClear).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Buscar planes').props.value).toBe('');
  });

  test('sin onClear no hay ✕ aunque haya texto', async () => {
    await renderWithTheme(<Harness />);

    await fireEvent.changeText(screen.getByLabelText('Buscar planes'), 'café');

    expect(screen.queryByRole('button', { name: 'Borrar búsqueda' })).toBeNull();
  });

  for (const [mode, p] of [
    ['light', lightPalette],
    ['dark', darkPalette],
  ] as const) {
    test(`${mode}: superficie con borde borderStrong; al enfocar, borde de la marca con halo`, async () => {
      await renderWithTheme(<Harness />, { mode });
      expect(styleOf(pill())).toMatchObject({ height: 52, borderRadius: 26, backgroundColor: p.surface, borderColor: p.borderStrong });

      await fireEvent(screen.getByLabelText('Buscar planes'), 'focus');

      expect(styleOf(pill()).borderColor).toBe(p.brand);
      expect(styleOf(pill()).boxShadow).toBeDefined();
    });

    test(`${mode}: el relleno (Filtros) va en background y sin borde`, async () => {
      await renderWithTheme(<Harness tone="filled" />, { mode });

      expect(styleOf(pill())).toMatchObject({ backgroundColor: p.background, borderColor: 'transparent' });
    });
  }
});
