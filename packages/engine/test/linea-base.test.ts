/** Las cifras de la línea base deben coincidir con los entregables del equipo. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { calcular, CASO_BASE, cassidy, conteo, nombreNivel, nuevoEscenario, type Tablero } from '../src/index.js';

const cerca = (a: number, b: number, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} no es ${b}`);
const caso = (): Tablero => ({ ...structuredClone(CASO_BASE), meta: { ...CASO_BASE.meta, mesActual: 0 } });
const R = calcular(caso(), nuevoEscenario('plan'));

describe('Línea base del caso (mes 0)', () => {
  it('madurez digital: 1,65 de 5, en desarrollo, con meta 3,82', () => {
    cerca(R.madurez[0]!.general, 28 / 17);
    cerca(R.madurez[0]!.meta, 65 / 17);
    assert.equal(nombreNivel(R.madurez[0]!.general), 'En desarrollo');
    assert.equal(R.dimensiones.length, 8);
  });

  it('diagnóstico BSC: 153 de 400 (38,3 %), nivel crítico, con cultura de ejecución en 27', () => {
    const b = R.bsc[0]!;
    assert.deepEqual(b.elementos, [57, 40, 29, 27]);
    assert.equal(b.total, 153);
    assert.equal(b.porcentaje, 38.25);
    assert.equal(b.nivel, 'Crítico');
    assert.equal(b.real, true);
  });

  it('el problema en tres cifras: 80 % de reprocesos, 20 % de deserción y 25 % de sobrecosto', () => {
    assert.equal(R.indicadores.F1![0]!.valor, 80);
    assert.equal(R.indicadores.C1![0]!.valor, 20);
    assert.equal(R.indicadores.A1![0]!.valor, 25);
  });

  it('scorecard: 7 indicadores críticos, 1 normal y 6 por medir', () => {
    assert.deepEqual(conteo(caso(), R, 0), { ok: 1, mod: 0, crit: 7, nd: 6, sm: 0 });
    assert.equal(R.indice[0], 12.5);
  });

  it('PETI: US$ 3.300 de inversión y beneficio/costo estimado de 1,29', () => {
    const p = R.presupuesto[0]!;
    assert.equal(p.total, 3300);
    cerca(p.beneficioTotal, 4267.69, 1e-6);
    assert.equal(p.ejecutado, 0);
    assert.equal(p.bcEstimado, true);
    assert.equal(p.bc.toFixed(2), '1.29');
  });

  it('Cassidy: comunicación 258, ERP 214 y CRM 132', () => {
    assert.deepEqual(cassidy(caso()).map((x) => [x.proyecto.corto, x.puntaje]), [['Comunicación', 258], ['ERP', 214], ['CRM', 132]]);
  });
});

describe('Plan completo (mes 36)', () => {
  it('todas las acciones terminan y la madurez llega a su meta', () => {
    for (const a of CASO_BASE.acciones) assert.equal(R.acciones[a.id]![36], 1, a.id);
    cerca(R.madurez[36]!.general, R.madurez[36]!.meta);
    assert.equal(R.avancePlan[36], 100);
  });

  it('los reprocesos bajan a la meta del 40 % y el presupuesto se ejecuta completo', () => {
    cerca(R.indicadores.F1![36]!.valor!, 40);
    assert.equal(R.indicadores.F1![36]!.estado, 'ok');
    cerca(R.presupuesto[36]!.ejecutado, 3300);
    assert.equal(R.presupuesto[36]!.bcEstimado, false);
  });

  it('las líneas base pendientes se miden en el mes 3, cuando termina I-04', () => {
    assert.equal(R.mesMedicion, 3);
    assert.equal(R.indicadores.P2![2]!.estado, 'nd');
    assert.notEqual(R.indicadores.P2![3]!.estado, 'nd');
    assert.equal(R.indicadores.P2![3]!.simulado, true);
  });

  it('C3 no tiene acción propia: solo recibe el efecto del mapa y no llega a la meta', () => {
    const c3 = R.indicadores.C3![36]!;
    assert.ok(c3.valor! < 5 && c3.valor! > 0);
    assert.equal(c3.estado, 'crit');
  });
});
