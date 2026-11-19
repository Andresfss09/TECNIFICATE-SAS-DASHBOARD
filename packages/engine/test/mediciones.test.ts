import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { calcular, CASO_BASE, nuevoEscenario, type Medicion, type Tablero } from '../src/index.js';

const con = (mediciones: Medicion[], mes = 0): Tablero => ({ ...structuredClone(CASO_BASE), meta: { ...CASO_BASE.meta, mesActual: mes }, mediciones });
const plan = nuevoEscenario('plan');
const cerca = (a: number, b: number, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} no es ${b}`);

describe('Mediciones reales', () => {
  it('una medición reemplaza a la proyección en su mes y queda marcada como real', () => {
    const R = calcular(con([{ indicadorId: 'F1', mes: 4, valor: 70 }]), plan);
    assert.equal(R.indicadores.F1![4]!.valor, 70);
    assert.equal(R.indicadores.F1![4]!.real, true);
    assert.equal(R.indicadores.F1![5]!.real, false);
    assert.equal(R.indicadores.F1![3]!.real, false);
  });

  it('los meses siguientes conservan la diferencia frente al modelo: si va atrasado, no llega a la meta', () => {
    const sin = calcular(con([]), plan).indicadores.F1!;
    const R = calcular(con([{ indicadorId: 'F1', mes: 4, valor: 70 }]), plan).indicadores.F1!;
    const desfase = 70 - sin[4]!.valor!;
    assert.ok(desfase > 0);
    for (const t of [5, 9, 14, 18, 30]) cerca(R[t]!.valor!, sin[t]!.valor! + desfase);
    assert.ok(R[36]!.valor! > 40 && R[36]!.avance! < 1, 'no alcanza la meta del 40 %');
  });

  it('los meses anteriores a la medición no cambian', () => {
    const sin = calcular(con([]), plan).indicadores.C1!;
    const R = calcular(con([{ indicadorId: 'C1', mes: 6, valor: 18 }]), plan).indicadores.C1!;
    for (let t = 0; t < 6; t++) assert.equal(R[t]!.valor, sin[t]!.valor);
  });

  it('manda la última medición disponible', () => {
    const R = calcular(con([{ indicadorId: 'A1', mes: 3, valor: 24 }, { indicadorId: 'A1', mes: 8, valor: 12 }]), plan).indicadores.A1!;
    assert.equal(R[3]!.valor, 24);
    assert.equal(R[8]!.valor, 12);
    assert.ok(R[9]!.valor! <= 12);
  });

  it('la primera medición de un indicador sin línea base se vuelve su línea base', () => {
    const R = calcular(con([{ indicadorId: 'P2', mes: 2, valor: 48 }]), plan).indicadores.P2!;
    assert.equal(R[1]!.estado, 'nd');
    assert.equal(R[2]!.valor, 48);
    assert.equal(R[2]!.lineaBase, 48);
    assert.equal(R[2]!.simulado, false);
    cerca(R[12]!.valor!, 90);
    assert.equal(R[12]!.estado, 'ok');
  });

  it('un indicador medido pero sin meta queda en «sin meta»', () => {
    const R = calcular(con([{ indicadorId: 'C2', mes: 1, valor: 4.2 }]), plan).indicadores.C2!;
    assert.equal(R[0]!.estado, 'nd');
    assert.equal(R[1]!.estado, 'sm');
    assert.equal(R[20]!.valor, 4.2);
  });

  it('el valor proyectado respeta los límites de la unidad', () => {
    const R = calcular(con([{ indicadorId: 'P3', mes: 2, valor: 100 }, { indicadorId: 'C3', mes: 1, valor: 5 }]), plan);
    for (let t = 2; t <= 36; t++) assert.ok(R.indicadores.P3![t]!.valor! <= 100);
    for (let t = 1; t <= 36; t++) assert.ok(R.indicadores.C3![t]!.valor! <= 5);
  });
});
