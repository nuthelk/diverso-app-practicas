import { describe, expect, it } from 'vitest';
import {
  advancesGeneratedNotice,
  weekGeneratedNotice,
  actionConsequence,
  submitLabel,
  initialValidity,
  advanceTotals,
  queueLabel,
} from '@/features/admin/model/admin';
import { agency, TODAY } from '@tests/fixtures';

describe('vigenciaInicial', () => {
  it('al renovar una vigencia vigente, propone el año siguiente a la actual', () => {
    const a = agency({ rnt_vigente_hasta: '2027-03-31' });
    expect(initialValidity(a, 'renew', TODAY)).toBe('2028-03-31');
  });

  it('al renovar una vigencia vencida, propone según hoy', () => {
    const a = agency({ rnt_vigente_hasta: '2026-10-20' });
    expect(initialValidity(a, 'renew', TODAY)).toBe('2027-03-31');
  });

  it('al verificar, propone según hoy aunque haya vigencia previa', () => {
    const a = agency({ rnt_vigente_hasta: '2027-03-31' });
    expect(initialValidity(a, 'verify', TODAY)).toBe('2027-03-31');
  });

  it('sin vigencia previa, propone según hoy', () => {
    const a = agency({ rnt_vigente_hasta: null });
    expect(initialValidity(a, 'renew', TODAY)).toBe('2027-03-31');
  });
});

describe('avisoSemanaGenerada', () => {
  const period = { periodo_inicio: '2026-10-19', periodo_fin: '2026-10-25' };

  it('avisa que no había nada nuevo cuando no se generó ninguna', () => {
    expect(weekGeneratedNotice({ ...period, liquidaciones: 0, items: 0 })).toBe(
      'Semana del 19 oct – 25 oct 2026: no había nada nuevo por liquidar.',
    );
  });

  it('resume cuántas liquidaciones e items se generaron', () => {
    expect(weekGeneratedNotice({ ...period, liquidaciones: 3, items: 7 })).toBe(
      'Semana del 19 oct – 25 oct 2026: 3 liquidaciones con 7 items.',
    );
  });
});

describe('avisoAnticiposGenerados', () => {
  it('avisa que no había anticipos nuevos', () => {
    expect(advancesGeneratedNotice({ liquidaciones: 0, items: 0 })).toBe(
      'No había anticipos nuevos por generar.',
    );
  });

  it('resume cuántas liquidaciones y reservas se generaron', () => {
    expect(advancesGeneratedNotice({ liquidaciones: 2, items: 5 })).toBe(
      'Anticipos generados: 2 liquidaciones con 5 reservas.',
    );
  });
});

describe('etiquetaEnviar', () => {
  it('nombra la acción tal como ocurre, sin jerga', () => {
    expect(submitLabel(agency({ estado_verificacion: 'pendiente' }), 'reject')).toBe('Rechazar agencia');
    expect(submitLabel(agency({ estado_verificacion: 'verificado' }), 'reject')).toBe('Quitar verificación');
    expect(submitLabel(agency(), 'verify')).toBe('Verificar agencia');
    expect(submitLabel(agency(), 'renew')).toBe('Guardar vigencia');
  });
});

describe('consecuenciaAccion', () => {
  it('quitar la verificación avisa que deja de vender y que verá el motivo', () => {
    expect(actionConsequence(agency({ estado_verificacion: 'verificado' }), 'reject', '')).toBe(
      'La agencia dejará de vender: sus planes dejan de mostrarse y de recibir reservas. Verá el motivo en su panel.',
    );
  });

  it('rechazar una agencia en verificación avisa que seguirá sin publicar y que verá el motivo', () => {
    expect(actionConsequence(agency({ estado_verificacion: 'pendiente' }), 'reject', '')).toBe(
      'La agencia seguirá sin poder publicar planes. Verá el motivo en su panel.',
    );
  });

  it('verificar dice hasta cuándo podrá vender, y si venía rechazada, que se quita el rechazo', () => {
    expect(actionConsequence(agency({ estado_verificacion: 'pendiente' }), 'verify', '2027-03-31')).toBe(
      'La agencia podrá publicar planes y vender hasta el 31 de marzo de 2027.',
    );
    expect(actionConsequence(agency({ estado_verificacion: 'rechazado' }), 'verify', '2027-03-31')).toBe(
      'Se quita el rechazo: la agencia podrá publicar planes y vender hasta el 31 de marzo de 2027.',
    );
  });

  it('sin fecha elegida no inventa una', () => {
    expect(actionConsequence(agency({ estado_verificacion: 'pendiente' }), 'verify', '')).toBe(
      'La agencia podrá publicar planes y vender mientras el RNT esté vigente.',
    );
  });

  it('renovar la vigencia solo cambia la fecha: la agencia sigue verificada', () => {
    expect(actionConsequence(agency(), 'renew', '2028-03-31')).toBe(
      'La agencia seguirá vendiendo hasta el 31 de marzo de 2028.',
    );
  });
});

describe('queueLabel', () => {
  it('dice cuántas agencias hay en la cola elegida, en singular o plural', () => {
    expect(queueLabel('pending', 3)).toBe('3 agencias por verificar');
    expect(queueLabel('pending', 1)).toBe('1 agencia por verificar');
    expect(queueLabel('attention', 2)).toBe('2 agencias con el RNT por renovar');
    expect(queueLabel('verified', 12)).toBe('12 agencias verificadas');
    expect(queueLabel('rejected', 1)).toBe('1 agencia rechazada');
    expect(queueLabel('all', 18)).toBe('18 agencias');
    expect(queueLabel('pending', 0)).toBe('0 agencias por verificar');
  });
});

describe('advanceTotals', () => {
  it('suma lo anticipado a cada agencia', () => {
    const totals = advanceTotals([
      { agencyId: 'a', amount: 1_000_000 },
      { agencyId: 'b', amount: 850_000 },
      { agencyId: 'a', amount: 200_000 },
    ]);
    expect(totals.get('a')).toBe(1_200_000);
    expect(totals.get('b')).toBe(850_000);
  });

  it('una agencia sin anticipos no aparece', () => {
    expect(advanceTotals([]).has('a')).toBe(false);
  });
});
