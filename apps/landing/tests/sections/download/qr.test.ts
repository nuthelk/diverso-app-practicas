import { describe, expect, it } from 'vitest';
import { qrModules, qrSvg } from '@/sections/download/qr';

const APK = 'https://diverso.app/descargas/diverso-1.0.0.apk';

describe('qrModules', () => {
  it('genera una matriz de 33×33 módulos para la URL del APK de ejemplo', () => {
    const { size, modules } = qrModules(APK);
    expect(size).toBe(33);
    expect(modules).toHaveLength(33 * 33);
  });

  it('crece para una URL larga (49×49 con 125 caracteres)', () => {
    const long = 'https://diverso.app/descargas/' + 'a'.repeat(125 - 30);
    expect(long).toHaveLength(125);
    expect(qrModules(long).size).toBe(49);
  });
});

describe('qrSvg', () => {
  const svg = qrSvg(APK);

  it('devuelve un SVG con zona de silencio blanca de 4 módulos por lado', () => {
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('viewBox="0 0 41 41"');
    expect(svg).toContain('<rect width="41" height="41" fill="#FFFFFF"/>');
  });

  it('dibuja los módulos oscuros desplazados por la zona de silencio', () => {
    // El primer módulo del patrón de posición está en (0, 0) y se dibuja en (4, 4).
    expect(svg).toMatch(/<path d="M4 4h7v1h-7z/);
    expect(svg).toContain('fill="#0B1A13"');
  });

  it('es decorativo para lectores de pantalla (la etiqueta va en el contenedor)', () => {
    expect(svg).toContain('aria-hidden="true"');
    expect(svg).toContain('focusable="false"');
  });

  it('es determinista', () => {
    expect(qrSvg(APK)).toBe(svg);
  });
});
