import { describe, expect, it } from 'vitest';
import { SHOWCASE } from '@/sections/hero/showcase';

const files = (glob: Record<string, unknown>) => Object.keys(glob).map((path) => path.replace(/^.*\//, '').replace(/\.\w+$/, ''));
const photos = files(import.meta.glob('/src/assets/photos/*.jpg'));
const screens = files(import.meta.glob('/src/assets/screens/*.png'));

describe('destinos del hero', () => {
  it('son cuatro, sin repetir identificador, foto ni pantalla', () => {
    expect(SHOWCASE).toHaveLength(4);
    expect(new Set(SHOWCASE.map(({ id }) => id)).size).toBe(4);
    expect(new Set(SHOWCASE.map(({ photo }) => photo)).size).toBe(4);
    expect(new Set(SHOWCASE.map(({ screen }) => screen)).size).toBe(4);
  });

  it('abre en Río Claro, que es lo que se ve sin JavaScript', () => {
    expect(SHOWCASE[0]!.id).toBe('rio-claro');
  });

  it.each(SHOWCASE.map((destination) => [destination.id, destination] as const))(
    '%s tiene su foto, su captura de la app y todos sus textos',
    (_id, { photo, screen, label, where, summary, photoAlt, screenAlt }) => {
      expect(photos).toContain(photo);
      expect(screens).toContain(screen);
      for (const text of [label, where, summary, photoAlt, screenAlt]) expect(text.trim()).not.toBe('');
    },
  );
});
