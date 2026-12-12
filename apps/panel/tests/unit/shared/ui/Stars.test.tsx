import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import Stars from '@/shared/ui/Stars';

afterEach(cleanup);

const filledCount = () => screen.getByRole('img').querySelectorAll('svg.fill-current').length;

describe('Stars', () => {
  it('es una sola imagen con su texto: la nota con coma y el tope', () => {
    render(<Stars value={4.8} />);
    expect(screen.getByRole('img', { name: '4,8 de 5 estrellas' })).toBeTruthy();
  });

  it('una nota entera se dice sin decimales', () => {
    render(<Stars value={5} />);
    expect(screen.getByRole('img', { name: '5 de 5 estrellas' })).toBeTruthy();
  });

  it('el tope puede ser otro', () => {
    render(<Stars value={7} max={10} />);
    expect(screen.getByRole('img', { name: '7 de 10 estrellas' })).toBeTruthy();
    expect(screen.getByRole('img').querySelectorAll('svg')).toHaveLength(10);
  });

  it.each([
    [4.8, 5],
    [4.2, 4],
    [3.5, 4],
    [0, 0],
    [1, 1],
  ])('la nota %s llena %s de 5 estrellas', (value, filled) => {
    render(<Stars value={value} />);
    expect(screen.getByRole('img').querySelectorAll('svg')).toHaveLength(5);
    expect(filledCount()).toBe(filled);
  });

  it('una nota fuera de rango no llena de más ni de menos', () => {
    render(<Stars value={9} />);
    expect(filledCount()).toBe(5);
    cleanup();
    render(<Stars value={-2} />);
    expect(filledCount()).toBe(0);
  });

  it('las estrellas sueltas no se anuncian: solo el texto de la imagen', () => {
    render(<Stars value={3} />);
    for (const star of screen.getByRole('img').querySelectorAll('svg')) expect(star.getAttribute('aria-hidden')).toBe('true');
  });
});
