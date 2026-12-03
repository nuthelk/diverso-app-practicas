import { describe, expect, it } from 'vitest';
import {
  latestReply,
  REPLY_MAX_LENGTH,
  REPLY_MIN_LENGTH,
  replyCounter,
  replyForDisplay,
  replyLimitNotice,
  validateReply,
  withReplies,
  type ReviewReply,
  type ReviewWithReply,
} from '@/features/reviews/model/replies';
import type { AgencyReview } from '@/features/reviews/model/reviews';

const review = (id: string): AgencyReview => ({
  id,
  calificacion: 5,
  comentario: 'Muy bueno',
  nombre_corto: 'Laura V.',
  plan_titulo: 'Río Claro',
  created_at: '2026-11-01T10:00:00Z',
});

const reply = (partial: Partial<ReviewReply> = {}): ReviewReply => ({
  text: 'Gracias por venir',
  createdAt: '2026-11-02T15:00:00Z',
  editedAt: null,
  ...partial,
});

describe('validar la respuesta', () => {
  it('los límites son los del servidor: de 2 a 1000 caracteres', () => {
    expect(REPLY_MIN_LENGTH).toBe(2);
    expect(REPLY_MAX_LENGTH).toBe(1000);
  });

  it('vacía o solo espacios pide escribirla', () => {
    expect(validateReply('')).toBe('Escribe tu respuesta.');
    expect(validateReply('   \n ')).toBe('Escribe tu respuesta.');
  });

  it('cuenta lo recortado: un carácter rodeado de espacios no alcanza', () => {
    expect(validateReply('  a  ')).toBe('La respuesta debe tener al menos 2 caracteres.');
  });

  it('más de 1000 caracteres recortados no se aceptan', () => {
    expect(validateReply('a'.repeat(1001))).toBe('La respuesta puede tener hasta 1000 caracteres.');
  });

  it('de 2 a 1000 recortados sirve', () => {
    expect(validateReply('ok')).toBeUndefined();
    expect(validateReply('  ok  ')).toBeUndefined();
    expect(validateReply(` ${'a'.repeat(1000)} `)).toBeUndefined();
  });
});

describe('contador de la respuesta', () => {
  it('«N / 1000» con lo que se guardará (recortado)', () => {
    expect(replyCounter('')).toBe('0 / 1000');
    expect(replyCounter('  hola  ')).toBe('4 / 1000');
  });

  it('solo avisa (para lectores de pantalla) al llegar al máximo', () => {
    expect(replyLimitNotice('a'.repeat(999))).toBe('');
    expect(replyLimitNotice('a'.repeat(1000))).toBe('Llegaste al máximo de 1000 caracteres.');
  });
});

describe('respuesta más reciente', () => {
  it('sin una de las dos, queda la otra', () => {
    expect(latestReply(null, null)).toBeNull();
    expect(latestReply(reply(), null)).toEqual(reply());
    expect(latestReply(null, reply())).toEqual(reply());
  });

  it('gana la editada o creada más tarde: una recarga que llegó tarde no pisa lo recién publicado', () => {
    const published = reply({ text: 'Nueva', editedAt: '2026-11-03T10:00:00.123456+00:00' });
    const stale = reply({ text: 'Vieja' });
    expect(latestReply(published, stale)).toBe(published);
    expect(latestReply(stale, published)).toBe(published);
  });

  it('con la misma fecha queda la que llegó del servidor', () => {
    const current = reply();
    const fetched = reply();
    expect(latestReply(current, fetched)).toBe(fetched);
  });
});

describe('reseñas con su respuesta', () => {
  it('cada reseña lleva la respuesta de su id, o null si no tiene', () => {
    const replies = new Map([['r-2', reply()]]);
    expect(withReplies([review('r-1'), review('r-2')], replies)).toEqual([
      { ...review('r-1'), reply: null },
      { ...review('r-2'), reply: reply() },
    ]);
  });

  it('con lo que ya se ve, conserva la respuesta más reciente de cada reseña', () => {
    const published = reply({ text: 'Recién publicada', createdAt: '2026-11-03T10:00:00Z' });
    const current: ReviewWithReply[] = [
      { ...review('r-1'), reply: published },
      { ...review('r-2'), reply: reply({ text: 'Antes' }) },
    ];
    const replies = new Map([['r-2', reply({ text: 'Editada en otra pestaña', editedAt: '2026-11-04T10:00:00Z' })]]);
    expect(withReplies([review('r-0'), review('r-1'), review('r-2')], replies, current)).toEqual([
      { ...review('r-0'), reply: null },
      { ...review('r-1'), reply: published },
      { ...review('r-2'), reply: reply({ text: 'Editada en otra pestaña', editedAt: '2026-11-04T10:00:00Z' }) },
    ]);
  });

  it('la reseña que llega manda sobre la que se veía (sin arrastrar su respuesta vieja si el servidor trae una nueva)', () => {
    const shown: ReviewWithReply = { ...review('r-1'), comentario: 'Viejo', reply: null };
    expect(withReplies([review('r-1')], new Map(), [shown])).toEqual([{ ...review('r-1'), reply: null }]);
  });
});

describe('respuesta lista para pintar', () => {
  it('el texto, el día de Bogotá en que se escribió y si fue editada', () => {
    expect(replyForDisplay(reply({ createdAt: '2026-11-03T02:00:00Z' }))).toEqual({
      text: 'Gracias por venir',
      date: '2026-11-02',
      dateText: '2 de noviembre de 2026',
      edited: false,
    });
    expect(replyForDisplay(reply({ editedAt: '2026-11-05T10:00:00Z' })).edited).toBe(true);
  });
});
