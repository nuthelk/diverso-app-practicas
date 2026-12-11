import { describe, expect, it } from 'vitest';
import { PANEL_URL, SIGNUP_URL } from '@/config/site';

describe('enlaces al panel de agencias', () => {
  it('«Quiero publicar» lleva a crear la cuenta de la agencia en el panel (#/registro)', () => {
    expect(SIGNUP_URL).toBe(`${PANEL_URL}/#/registro`);
  });

  it('«Iniciar sesión» sigue llevando al panel, que abre en el login', () => {
    expect(PANEL_URL).toBe('https://diverso-panel.vercel.app');
  });
});
