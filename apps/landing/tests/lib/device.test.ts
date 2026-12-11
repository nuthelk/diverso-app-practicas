import { describe, expect, it } from 'vitest';
import { detectDevice } from '@/lib/device';

const USER_AGENTS = {
  chromeAndroid:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
  samsungInternet:
    'Mozilla/5.0 (Linux; Android 13; SAMSUNG SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/24.0 Chrome/117.0.0.0 Mobile Safari/537.36',
  iphoneSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  // iPadOS 13+ se anuncia como un Mac: lo delata la pantalla táctil.
  ipadOsSafari:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
  windowsChrome:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  macSafari:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
};

describe('detectDevice', () => {
  it('reconoce Chrome en Android', () => {
    expect(detectDevice(USER_AGENTS.chromeAndroid, 5)).toBe('android');
  });

  it('reconoce Samsung Internet como Android', () => {
    expect(detectDevice(USER_AGENTS.samsungInternet, 5)).toBe('android');
  });

  it('reconoce Safari en iPhone', () => {
    expect(detectDevice(USER_AGENTS.iphoneSafari, 5)).toBe('ios');
  });

  it('reconoce Safari en iPadOS, que se anuncia como Macintosh, por su pantalla táctil', () => {
    expect(detectDevice(USER_AGENTS.ipadOsSafari, 5)).toBe('ios');
  });

  it('reconoce Chrome en Windows como computador', () => {
    expect(detectDevice(USER_AGENTS.windowsChrome, 0)).toBe('desktop');
  });

  it('reconoce Safari en un Mac de verdad (0 puntos táctiles) como computador', () => {
    expect(detectDevice(USER_AGENTS.macSafari, 0)).toBe('desktop');
  });
});
