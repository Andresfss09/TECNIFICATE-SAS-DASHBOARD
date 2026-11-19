import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { calcular, CASO_BASE, INICIO_POR_DEFECTO, normalizar, nuevoEscenario, type Tablero } from '../src/index.js';

/** Congela un objeto y todo su contenido: cualquier intento de modificarlo lanza un error. */
function congelar<X>(x: X): X {
  if (x && typeof x === 'object' && !Object.isFrozen(x)) {
    Object.freeze(x);
    for (const v of Object.values(x)) congelar(v);
  }
  return x;
}

describe('Normalización de datos', () => {
  it('el caso base ya es válido: normalizarlo no cambia nada', () => {
    assert.deepEqual(normalizar(CASO_BASE), CASO_BASE);
  });

  it('recorta cada valor a su rango y ordena inicio y fin', () => {
    const t: Tablero = structuredClone(CASO_BASE);
    Object.assign(t.acciones[0]!, { inicio: 40, fin: 2, fase: 9 });
    Object.assign(t.proyectos[0]!, { inicio: 0, fin: -4, costo: -100, beneficio: Number.NaN });
    Object.assign(t.criterios[0]!, { nivelActual: 7, nivelMeta: -1, riesgo: 0 });
    Object.assign(t.riesgos[0]!, { probabilidad: 5, impacto: 0 });
    t.indicadores[0]!.plazoMeses = 90;
    t.evaluaciones[0]!.puntajes[0] = 14;
    t.evaluaciones[0]!.puntajes[1] = 6.6;
    t.parametros.umbralModerado = 99;
    t.parametros.umbralNormal = 10;
    t.meta.inicio = 'pronto';
    const n = normalizar(t);
    assert.deepEqual([n.acciones[0]!.inicio, n.acciones[0]!.fin, n.acciones[0]!.fase], [36, 36, 4]);
    assert.deepEqual([n.proyectos[0]!.inicio, n.proyectos[0]!.fin, n.proyectos[0]!.costo, n.proyectos[0]!.beneficio], [1, 1, 0, 0]);
    assert.deepEqual([n.criterios[0]!.nivelActual, n.criterios[0]!.nivelMeta, n.criterios[0]!.riesgo], [5, 0, 1]);
    assert.deepEqual([n.riesgos[0]!.probabilidad, n.riesgos[0]!.impacto], [3, 1]);
    assert.equal(n.indicadores[0]!.plazoMeses, 36);
    assert.deepEqual(n.evaluaciones[0]!.puntajes.slice(0, 2), [10, 7]);
    assert.deepEqual([n.parametros.umbralModerado, n.parametros.umbralNormal], [95, 100]);
    assert.equal(n.meta.inicio, INICIO_POR_DEFECTO);
  });

  it('devuelve una copia: el tablero original queda intacto', () => {
    const t = congelar(structuredClone(CASO_BASE));
    const n = normalizar(t);
    assert.notEqual(n, t);
    assert.notEqual(n.acciones, t.acciones);
  });
});

describe('El motor es una función pura', () => {
  it('no modifica el tablero ni el escenario que recibe', () => {
    const t = congelar({ ...structuredClone(CASO_BASE), mediciones: [{ indicadorId: 'F1', mes: 9, valor: 61 }, { indicadorId: 'F1', mes: 4, valor: 70 }] });
    const e = congelar(nuevoEscenario('pes'));
    assert.doesNotThrow(() => calcular(t, e, { ahora: new Date(2027, 5, 1) }));
  });

  it('con las mismas entradas da siempre el mismo resultado', () => {
    const opciones = { ahora: new Date(2027, 5, 1) };
    assert.deepEqual(calcular(CASO_BASE, nuevoEscenario('opt'), opciones), calcular(CASO_BASE, nuevoEscenario('opt'), opciones));
  });

  it('todas las series tienen un valor por mes, del 0 al 36', () => {
    const R = calcular(CASO_BASE, nuevoEscenario('plan'), { ahora: new Date(2026, 10, 13) });
    for (const s of [R.presupuesto, R.madurez, R.bsc, R.indice, R.perspectivas, R.avancePlan, R.avancePlanBase]) assert.equal(s.length, 37);
    for (const k of CASO_BASE.indicadores) assert.equal(R.indicadores[k.id]!.length, 37);
    for (const a of CASO_BASE.acciones) assert.equal(R.acciones[a.id]!.length, 37);
    for (const c of CASO_BASE.criterios) assert.equal(R.criterios[c.id]!.length, 37);
  });

  it('un tablero sin evaluaciones no rompe el cálculo', () => {
    const R = calcular({ ...CASO_BASE, evaluaciones: [] }, nuevoEscenario('plan'));
    assert.equal(R.bsc[0]!.total, 0);
  });
});
