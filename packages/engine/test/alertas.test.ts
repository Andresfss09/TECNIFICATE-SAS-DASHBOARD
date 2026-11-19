import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { alertas, calcular, cambios, CASO_BASE, hitos, nuevoEscenario, type Tablero } from '../src/index.js';

const caso = (): Tablero => ({ ...structuredClone(CASO_BASE), meta: { ...CASO_BASE.meta, mesActual: 0 } });
const T = caso();
const plan = calcular(T, nuevoEscenario('plan'));

describe('Alertas para la dirección', () => {
  it('en la línea base salen seis, de la más grave a la menos grave', () => {
    const a = alertas(T, plan, 0);
    assert.deepEqual(a.map((x) => x.codigo), ['bsc-critico', 'sin-linea-base', 'meta-fuera-de-cronograma', 'sin-accion', 'riesgos-altos', 'brecha-madurez']);
    assert.deepEqual(a.map((x) => x.severidad), ['crit', 'mod', 'mod', 'mod', 'mod', 'info']);
    assert.equal(a[0]!.titulo, 'Diagnóstico BSC en nivel crítico (38,3 %)');
    assert.equal(a[0]!.detalle, 'El punto más débil es cultura de ejecución, con 27 de 100.');
    assert.equal(a[1]!.titulo, '6 indicadores siguen sin línea base');
    assert.equal(a[2]!.titulo, 'Metas que el cronograma no alcanza: F1, F3, P5');
    assert.equal(a[3]!.titulo, 'C3 no tiene acción en el plan');
    assert.equal(a[5]!.titulo, 'Mayor brecha de madurez: C04 Gestión de cambios y despliegues');
  });

  it('en el mes 12 del plan los críticos son F3, C3 y P5', () => {
    const a = alertas(T, plan, 12).find((x) => x.codigo === 'indicadores-criticos')!;
    assert.equal(a.titulo, '3 indicadores críticos: F3, C3, P5');
    assert.equal(a.filtroEstado, 'crit');
    assert.equal(a.vista, 'scorecard');
  });

  it('el escenario pesimista deja el beneficio/costo por debajo de 1 y lo marca como crítico', () => {
    const pes = calcular(T, nuevoEscenario('pes'));
    const a = alertas(T, pes, 18).find((x) => x.codigo === 'bc-negativo')!;
    assert.equal(a.severidad, 'crit');
    assert.match(a.titulo, /^El PETI no recupera la inversión \(B\/C 0,9\d\)$/);
    assert.ok(alertas(T, pes, 18).some((x) => x.codigo === 'acciones-atrasadas'));
  });

  it('la meta de beneficio/costo se lee del indicador, no está fija en el texto', () => {
    const t = caso();
    t.indicadores.find((k) => k.calculo === 'bc')!.meta = 1.5;
    const a = alertas(t, calcular(t, nuevoEscenario('plan')), 30).find((x) => x.codigo === 'bc-bajo')!;
    assert.match(a.detalle, /menor que el 1,50 estimado/);
  });

  it('una ejecución muy por debajo de lo esperado se reporta con su desviación', () => {
    const e = nuevoEscenario('plan');
    e.retraso = 6;
    const a = alertas(T, calcular(T, e), 8).find((x) => x.codigo === 'presupuesto-desviado')!;
    assert.equal(a.severidad, 'crit');
    assert.match(a.titulo, /^Ejecución del presupuesto −\d+ % frente a lo esperado$/);
  });

  it('si no queda nada en rojo, lo dice', () => {
    const t = caso();
    t.riesgos = [];
    for (const k of t.indicadores) if (!k.calculo) k.impulsores = [{ accionId: 'I-01', peso: 100 }];
    const a = alertas(t, calcular(t, nuevoEscenario('opt')), 36);
    assert.ok(!a.some((x) => x.severidad === 'crit'));
    assert.equal(a[a.length - 1]!.codigo, 'sin-criticas');
  });
});

describe('Cambios e hitos', () => {
  it('en el mes 0 no hay ciclo anterior', () => {
    assert.deepEqual(cambios(T, plan, 0), []);
  });

  it('en el mes 3 se miden las líneas base y se completan las cuatro acciones de la fase 1', () => {
    const c = cambios(T, plan, 3, 1);
    assert.equal(c[0]!.etiqueta, 'Medición');
    assert.equal(c.filter((x) => x.etiqueta === 'Completada').length, 3);
    assert.equal(cambios(T, plan, 3, 3).filter((x) => x.etiqueta === 'Completada').length, 4);
  });

  it('los hitos vienen en orden, son a lo sumo ocho e incluyen la evaluación semestral', () => {
    const h = hitos(T, plan, 4, 3);
    assert.ok(h.length <= 8);
    for (let i = 1; i < h.length; i++) assert.ok(h[i]!.mes >= h[i - 1]!.mes);
    assert.ok(h.some((x) => x.mes === 6 && x.texto.startsWith('Repetir el diagnóstico BSC')));
    assert.ok(hitos(T, plan, 10, 3).some((x) => x.texto.startsWith('Vence la meta de F1')));
    assert.deepEqual(hitos(T, plan, 36, 6), []);
  });
});
