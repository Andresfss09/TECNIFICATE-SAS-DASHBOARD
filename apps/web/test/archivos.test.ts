/** La dirección del informe lleva el corte y la simulación que se están viendo. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CASO_BASE } from '@tecnificate/engine';
import { urlInforme } from '../src/api/archivos';
import { aplicarAjustes, escenarioPredefinido } from '../src/estado/corte';

const base = escenarioPredefinido('plan', CASO_BASE);
const consulta = (u: string) => Object.fromEntries(new URL(u, 'http://x').searchParams);

describe('Dirección del informe PDF', () => {
  it('sin simulación solo lleva el mes (y el ciclo y el escenario si no son los de siempre)', () => {
    assert.equal(urlInforme('t1', { mes: 6, ciclo: 1, escRef: 'plan', base, escenario: base }), '/api/v1/tableros/t1/informe.pdf?mes=6');
    assert.deepEqual(consulta(urlInforme('t1', { mes: 12, ciclo: 3, escRef: 'pes', base, escenario: base })), { mes: '12', ciclo: '3', escenario: 'pes' });
  });

  it('con simulación lleva solo los ajustes que cambian frente al escenario elegido', () => {
    const esc = aplicarAjustes(base, { retraso: 4, fases: { 4: false }, proyectos: { PY3: false } });
    assert.deepEqual(consulta(urlInforme('t1', { mes: 10, ciclo: 1, escRef: 'plan', base, escenario: esc, exigencia: 120 })), {
      mes: '10',
      retraso: '4',
      exigencia: '120',
      sinFases: '4',
      sinProyectos: 'PY3',
    });
  });

  it('una fase que el escenario guardado ya no financia no se repite', () => {
    const guardado = { ...base, fases: { ...base.fases, 3: false } };
    assert.deepEqual(consulta(urlInforme('t1', { mes: 1, ciclo: 1, escRef: 'uuid', base: guardado, escenario: guardado })), { mes: '1', escenario: 'uuid' });
  });
});
