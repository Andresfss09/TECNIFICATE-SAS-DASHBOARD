import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calcular, CASO_BASE, csvIndicadores, esRelativo, fecha, formatoIndicador, nf, nuevoEscenario, periodos, sg, textoMeta, tipoCorte,
} from '../src/index.js';
import { azar } from './soporte.js';

const k = (id: string) => CASO_BASE.indicadores.find((x) => x.id === id)!;

describe('Formato de números', () => {
  it('usa punto de miles, coma decimal y signo menos tipográfico', () => {
    assert.equal(nf(3300), '3.300');
    assert.equal(nf(1374.28, 2), '1.374,28');
    assert.equal(nf(38.25, 1), '38,3');
    assert.equal(nf(-60), '−60');
    assert.equal(nf(1234567.891, 2), '1.234.567,89');
    assert.equal(nf(0), '0');
    assert.equal(sg(12.4, 1), '+12,4');
    assert.equal(sg(-35.3, 1), '−35,3');
    assert.equal(sg(0), '0');
  });

  it('redondea los empates lejos de cero, como el navegador (y no como toFixed)', () => {
    assert.equal(nf(1.005, 2), '1,01');
    assert.equal(nf(15.85, 1), '15,9');
    assert.equal(nf(2.5), '3');
    assert.equal(nf(-2.5), '−3');
    assert.equal(nf(999.5), '1.000');
    assert.equal(nf(0.045, 2), '0,05');
    assert.equal(nf(1e-7, 2), '0,00');
    assert.equal(nf(1e21), '1.000.000.000.000.000.000.000');
  });

  it('da lo mismo que Intl con la configuración de Colombia en 20.000 valores al azar', (t) => {
    if (!Intl.NumberFormat.supportedLocalesOf('es-CO').length) return t.skip('Este Node no trae los datos regionales de es-CO');
    const { r, ent } = azar(7);
    for (let i = 0; i < 20000; i++) {
      const d = ent(0, 3);
      const magnitud = 10 ** ent(-4, 9);
      let x = (r() - 0.5) * 2 * magnitud;
      if (i % 3 === 0) x = Math.round(x * 1000) / 1000; /* muchos empates exactos */
      if (i % 50 === 0) x = ent(-100, 100) + 0.5 / 10 ** d;
      const esperado = x.toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
      assert.equal(nf(x, d), esperado, `${x} con ${d} decimales`);
    }
  });
});

describe('Fechas y cortes', () => {
  it('el mes 0 es noviembre de 2026 y el 36, noviembre de 2029', () => {
    assert.equal(fecha('2026-11', 0), 'nov 2026');
    assert.equal(fecha('2026-11', 2), 'ene 2027');
    assert.equal(fecha('2026-11', 12, true), 'noviembre de 2027');
    assert.equal(fecha('2026-11', 36), 'nov 2029');
    assert.equal(fecha('2027-01', -1), 'dic 2026');
  });

  it('tipo de corte: línea base, seguimiento o proyección', () => {
    assert.equal(tipoCorte(0, 0), 'Línea base');
    assert.equal(tipoCorte(5, 0), 'Proyección');
    assert.equal(tipoCorte(5, 8), 'Seguimiento');
    assert.equal(tipoCorte(8, 8), 'Seguimiento');
  });

  it('períodos de cada ciclo, siempre con el último mes', () => {
    assert.equal(periodos(36, 1).length, 37);
    assert.deepEqual(periodos(36, 6), [0, 6, 12, 18, 24, 30, 36]);
    assert.deepEqual(periodos(10, 4), [0, 4, 8, 10]);
  });
});

describe('Formato de indicadores', () => {
  it('cada indicador se muestra con su unidad', () => {
    assert.equal(formatoIndicador(k('F1'), 51.8), '52 %');
    assert.equal(formatoIndicador(k('F2'), 1.4142), '1,41');
    assert.equal(formatoIndicador(k('C3'), 1.5), '2 de 5');
    assert.equal(formatoIndicador(k('A2'), 40), '40 h');
    assert.equal(formatoIndicador(k('C1'), null), '—');
  });

  it('los indicadores relativos llevan signo: variación frente a la línea base', () => {
    assert.ok(esRelativo(k('F3')) && esRelativo(k('P1')) && !esRelativo(k('F1')));
    assert.equal(formatoIndicador(k('F3'), 2.9), '+2,9 %');
    assert.equal(formatoIndicador(k('P1'), -60), '−60 %');
    assert.equal(formatoIndicador(k('P1'), 0), '0 %');
  });

  it('texto de la meta: la del punto, la del indicador o «por fijar»', () => {
    assert.equal(textoMeta(k('F1'), { meta: 36 }), '36 %');
    assert.equal(textoMeta(k('F1')), '40 %');
    assert.equal(textoMeta(k('C2')), 'Por fijar');
  });

  it('el CSV trae una fila por indicador y período, con coma decimal', () => {
    const R = calcular({ ...CASO_BASE, meta: { ...CASO_BASE.meta, mesActual: 0 } }, nuevoEscenario('plan'));
    const filas = csvIndicadores(CASO_BASE, R, 6).split('\n');
    assert.equal(filas[0], 'KPI;Indicador;Mes;Fecha;Valor;Meta;Avance %;Esperado %;Estado;Tipo');
    assert.equal(filas.length, 1 + 14 * 7);
    assert.equal(filas[1], 'F1;"% del tiempo operativo en tareas repetitivas";0;nov 2026;80;40;0;0;Crítico;línea base');
    assert.ok(filas.some((f) => f.startsWith('F2;') && f.includes(';1,29;')));
  });
});
