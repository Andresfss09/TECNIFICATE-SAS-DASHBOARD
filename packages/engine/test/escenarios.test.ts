import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  alertas, calcular, CASO_BASE, conteo, esPlan, mesActual, nombreEscenario, nuevoEscenario, type Tablero,
} from '../src/index.js';

const caso = (): Tablero => ({ ...structuredClone(CASO_BASE), meta: { ...CASO_BASE.meta, mesActual: 0 } });
const cerca = (a: number, b: number, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} no es ${b}`);

describe('Escenarios', () => {
  it('los predefinidos se reconocen por nombre y cualquier cambio los vuelve personalizados', () => {
    assert.equal(nombreEscenario(nuevoEscenario('plan')), 'Plan');
    assert.equal(nombreEscenario(nuevoEscenario('pes')), 'Pesimista');
    assert.equal(nombreEscenario(nuevoEscenario('opt')), 'Optimista');
    assert.ok(esPlan(nuevoEscenario('plan')));
    const e = nuevoEscenario('plan');
    e.fases[3] = false;
    assert.equal(nombreEscenario(e), 'Personalizado');
    assert.ok(!esPlan(e));
    assert.equal(nuevoEscenario('no-existe').nombre, 'Plan');
  });

  it('el pesimista nunca va por delante del plan en madurez, avance ni beneficio', () => {
    const plan = calcular(caso(), nuevoEscenario('plan'));
    const pes = calcular(caso(), nuevoEscenario('pes'));
    for (let t = 0; t <= 36; t++) {
      assert.ok(pes.madurez[t]!.general <= plan.madurez[t]!.general + 1e-12, `madurez, mes ${t}`);
      assert.ok(pes.avancePlan[t]! <= plan.avancePlan[t]! + 1e-12, `avance, mes ${t}`);
      assert.ok(pes.presupuesto[t]!.beneficio <= plan.presupuesto[t]!.beneficio + 1e-9, `beneficio, mes ${t}`);
    }
    assert.ok(pes.mesMedicion > plan.mesMedicion);
  });

  it('el plan original no depende del escenario: sirve de referencia fija', () => {
    const pes = calcular(caso(), nuevoEscenario('pes'));
    const plan = calcular(caso(), nuevoEscenario('plan'));
    assert.deepEqual(pes.accionesPlan, plan.acciones);
    assert.deepEqual(pes.avancePlanBase, plan.avancePlan);
  });

  it('con efectividad del 80 % cada criterio recorre el 80 % de su brecha', () => {
    const e = nuevoEscenario('plan');
    e.efectividad = 80;
    const R = calcular(caso(), e);
    for (const c of CASO_BASE.criterios.filter((x) => x.accionesIds.length)) {
      cerca(R.criterios[c.id]![36]!, c.nivelActual + 0.8 * (c.nivelMeta - c.nivelActual));
    }
  });

  it('un sobrecosto del 25 % sube el gasto a US$ 4.125 y baja el beneficio/costo a 1,03', () => {
    const e = nuevoEscenario('plan');
    e.sobrecosto = 25;
    const p = calcular(caso(), e).presupuesto[36]!;
    cerca(p.ejecutado, 3300 * 1.25);
    cerca(p.bc, 4267.69 / 4125, 1e-9);
  });

  it('sin financiar la fase 1 nunca se miden las líneas base y el tablero lo advierte', () => {
    const e = nuevoEscenario('plan');
    e.fases[1] = false;
    const t = caso();
    const R = calcular(t, e);
    assert.equal(R.mesMedicion, -1);
    assert.equal(conteo(t, R, 36).nd, 6);
    const a = alertas(t, R, 36).find((x) => x.codigo === 'sin-linea-base')!;
    assert.equal(a.severidad, 'crit');
    assert.match(a.detalle, /nunca se miden/);
  });

  it('un proyecto sin financiar no gasta ni aporta beneficio', () => {
    const e = nuevoEscenario('plan');
    e.proyectos.PY2 = false;
    const p = calcular(caso(), e).presupuesto[36]!;
    cerca(p.ejecutado, 1800);
    cerca(p.beneficio, 1374.28 + 1379.47, 1e-9);
    cerca(p.esperado, 3300);
  });
});

describe('Mes actual del plan', () => {
  it('se calcula con la fecha cuando el tablero no lo fija, y se limita al horizonte', () => {
    assert.equal(mesActual(CASO_BASE, new Date(2026, 10, 13)), 0);
    assert.equal(mesActual(CASO_BASE, new Date(2027, 1, 20)), 3);
    assert.equal(mesActual(CASO_BASE, new Date(2025, 0, 1)), 0);
    assert.equal(mesActual(CASO_BASE, new Date(2040, 0, 1)), 36);
    assert.equal(mesActual({ ...CASO_BASE, meta: { ...CASO_BASE.meta, mesActual: 7.4 } }), 7);
    assert.equal(calcular(CASO_BASE, nuevoEscenario('plan'), { ahora: new Date(2027, 4, 2) }).mesActual, 6);
  });
});
