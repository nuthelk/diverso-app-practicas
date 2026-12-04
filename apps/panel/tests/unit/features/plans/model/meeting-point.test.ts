import { describe, expect, it } from 'vitest';
import {
  COLOMBIA_VIEW,
  coordinatesFromPair,
  coordinatesText,
  isValidCoordinates,
  roundCoordinate,
  shouldFillAddress,
  toCoordinates,
  wrapLongitude,
} from '@/features/plans/model/meeting-point';

describe('coordenadas del punto de encuentro', () => {
  it('se redondean a 6 decimales (lo que guardan las columnas numeric)', () => {
    expect(roundCoordinate(6.2338349876)).toBe(6.233835);
    expect(roundCoordinate(-75.1598123456)).toBe(-75.159812);
    expect(roundCoordinate(4)).toBe(4);
  });

  it.each([
    [-75.15, -75.15],
    [180, 180],
    [-180, -180],
    [190, -170],
    [-190, 170],
    [284.85, -75.15],
    [540, -180],
  ])('la longitud %s se lleva al rango −180…180 → %s', (lng, expected) => {
    expect(wrapLongitude(lng)).toBeCloseTo(expected, 9);
  });

  it('toCoordinates normaliza la longitud, redondea y descarta lo que no es un punto', () => {
    expect(toCoordinates(6.2338349876, 284.8401876)).toEqual({ latitude: 6.233835, longitude: -75.159812 });
    expect(toCoordinates(91, -75)).toBeNull();
    expect(toCoordinates(-90.5, -75)).toBeNull();
    expect(toCoordinates(Number.NaN, -75)).toBeNull();
    expect(toCoordinates(6, Number.POSITIVE_INFINITY)).toBeNull();
  });

  it('isValidCoordinates revisa los rangos de la base (lat −90…90, lng −180…180)', () => {
    expect(isValidCoordinates({ latitude: 90, longitude: 180 })).toBe(true);
    expect(isValidCoordinates({ latitude: -90, longitude: -180 })).toBe(true);
    expect(isValidCoordinates({ latitude: 90.000001, longitude: 0 })).toBe(false);
    expect(isValidCoordinates({ latitude: 0, longitude: -180.5 })).toBe(false);
    expect(isValidCoordinates({ latitude: Number.NaN, longitude: 0 })).toBe(false);
  });

  it('coordinatesFromPair: las dos o ninguna (y acepta el numeric que llega como texto)', () => {
    expect(coordinatesFromPair(6.233835, -75.159812)).toEqual({ latitude: 6.233835, longitude: -75.159812 });
    expect(coordinatesFromPair('6.233835', '-75.159812')).toEqual({ latitude: 6.233835, longitude: -75.159812 });
    expect(coordinatesFromPair(null, null)).toBeNull();
    expect(coordinatesFromPair(undefined, undefined)).toBeNull();
    expect(coordinatesFromPair(6.2, null)).toBeNull();
    expect(coordinatesFromPair('abc', -75)).toBeNull();
  });

  it('coordinatesText las muestra con 5 decimales', () => {
    expect(coordinatesText({ latitude: 6.233841, longitude: -75.159812 })).toBe('6.23384, -75.15981');
  });

  it('sin pin, el mapa arranca mostrando Colombia', () => {
    expect(COLOMBIA_VIEW).toEqual({ center: { latitude: 4.6, longitude: -74.1 }, zoom: 6 });
  });
});

describe('shouldFillAddress · cuándo la dirección del mapa llena «Punto de encuentro»', () => {
  it('si el campo está vacío (o solo con espacios)', () => {
    expect(shouldFillAddress('', null)).toBe(true);
    expect(shouldFillAddress('   ', 'Calle 10, Guatapé')).toBe(true);
  });

  it('si lo que hay lo puso el mapa antes y nadie lo cambió', () => {
    expect(shouldFillAddress('Calle 10, Guatapé', 'Calle 10, Guatapé')).toBe(true);
  });

  it('nunca pisa lo que escribió la agencia', () => {
    expect(shouldFillAddress('Frente a la iglesia', null)).toBe(false);
    expect(shouldFillAddress('Calle 10, Guatapé (frente a la iglesia)', 'Calle 10, Guatapé')).toBe(false);
  });
});
