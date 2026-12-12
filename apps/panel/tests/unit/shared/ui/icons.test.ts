import { describe, expect, it } from 'vitest';
import { ICONS } from '@/shared/ui/icons';

// Los de las pantallas del rediseño (`kit.mjs`, `ICONS`) más los nombres anteriores que otras pantallas siguen usando.
const REDESIGN = [
  'ticket', 'chart', 'wallet', 'store', 'flask', 'panel', 'menu', 'dots', 'download', 'upload', 'printer', 'users', 'pin',
  'search', 'filter', 'trend-up', 'trend-down', 'eye', 'eye-off', 'image', 'pencil', 'mail', 'lock', 'phone', 'message',
  'reply', 'check-circle', 'ban', 'route', 'copy', 'external', 'id', 'percent', 'card', 'mountain', 'list', 'camera', 'grip',
  'globe', 'grid', 'bank', 'file', 'alert', 'x', 'arrow-left', 'arrow-right', 'arrow-up-right', 'chevron-down', 'chevron-left',
  'chevron-right', 'shield-check', 'minus', 'user', 'clock', 'calendar', 'building',
] as const;
const PREVIOUS = [
  'plus', 'close', 'back', 'check', 'edit', 'calendar', 'clock', 'publish', 'trash', 'warning', 'info', 'offline', 'receipt',
  'building', 'map', 'shield', 'document', 'arrow', 'bank', 'chevron', 'user', 'moon', 'sun', 'logout', 'monitor', 'refresh',
  'star',
] as const;

describe('íconos', () => {
  it.each([...REDESIGN, ...PREVIOUS])('«%s» existe', (name) => {
    expect(ICONS).toHaveProperty(name);
  });

  it('cada ícono es UN solo trazo `d` válido: empieza con un movimiento y solo trae comandos y números de SVG', () => {
    for (const [name, d] of Object.entries(ICONS)) {
      expect(d, name).toMatch(/^[Mm]/);
      expect(d, name).toMatch(/^[MmLlHhVvCcSsQqTtAaZz0-9.,\s-]+$/);
    }
  });

  it('los círculos y rectángulos del kit llegan como arcos (no se pierde ninguna forma)', () => {
    expect(ICONS['check-circle']).toContain('a10 10 0 1 0'); // el círculo
    expect(ICONS.card).toContain('a2 2 0 0 1'); // el rectángulo de esquinas redondeadas
    expect(ICONS.grip.match(/M/g)).toHaveLength(6); // seis puntos
    expect(ICONS.dots.match(/M/g)).toHaveLength(3); // tres puntos
  });

  it('los nombres de antes del rediseño conservan su forma con el trazo del nuevo juego', () => {
    expect(ICONS.close).toBe(ICONS.x);
    expect(ICONS.back).toBe(ICONS['arrow-left']);
    expect(ICONS.edit).toBe(ICONS.pencil);
    expect(ICONS.warning).toBe(ICONS.alert);
  });
});
