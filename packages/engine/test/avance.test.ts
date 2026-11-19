import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CASO_BASE, nuevoEscenario, rampa, rampaReal, type Accion } from '../src/index.js';

const plan = nuevoEscenario('plan');
const cerca = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-12, `${a} no es ${b}`);

describe('Curva de avance de una acción', () => {
  it('una acción de los meses 1 a 3 va de 0 en el mes 0 a 1 en el mes 3', () => {
    const f = rampa(1, 3, plan, true);
    assert.equal(f(0), 0);
    cerca(f(1), 1 / 3);
    cerca(f(2), 2 / 3);
    assert.equal(f(3), 1);
    assert.equal(f(30), 1);
  });

  it('el retraso corre el inicio sin cambiar la duración', () => {
    const f = rampa(1, 3, { ritmo: 100, retraso: 2 }, true);
    assert.equal(f(2), 0);
    cerca(f(3), 1 / 3);
    assert.equal(f(5), 1);
  });

  it('con ritmo del 50 % la acción dura el doble', () => {
    const f = rampa(1, 3, { ritmo: 50, retraso: 0 }, true);
    cerca(f(3), 0.5);
    assert.equal(f(6), 1);
  });

  it('una acción sin financiar no avanza', () => {
    const f = rampa(1, 3, plan, false);
    assert.equal(f(36), 0);
  });

  it('nunca retrocede ni se sale de 0 a 1', () => {
    for (const ritmo of [40, 100, 150]) {
      const f = rampa(4, 9, { ritmo, retraso: 3 }, true);
      let previo = 0;
      for (let t = 0; t <= 36; t++) {
        assert.ok(f(t) >= previo && f(t) >= 0 && f(t) <= 1);
        previo = f(t);
      }
    }
  });
});

describe('Avance real registrado', () => {
  const accion = (cambios: Partial<Accion>): Accion => ({ ...CASO_BASE.acciones[5]!, inicio: 4, fin: 8, fase: 2, ...cambios });

  it('sin avance real es la misma curva del escenario', () => {
    const a = accion({ avanceReal: null });
    for (let t = 0; t <= 36; t++) assert.equal(rampaReal(a, plan, 6)(t), rampa(4, 8, plan, true)(t));
  });

  it('la curva pasa por el avance real en el mes actual y sigue al ritmo del escenario', () => {
    const f = rampaReal(accion({ avanceReal: 20 }), plan, 6);
    cerca(f(6), 0.2);
    cerca(f(7), 0.2 + 1 / 5);
    assert.equal(f(10), 1);
    assert.ok(f(4) < f(5) && f(5) < f(6));
  });

  it('si la fase queda sin financiar, el avance real se congela', () => {
    const esc = nuevoEscenario('plan');
    esc.fases[2] = false;
    const f = rampaReal(accion({ avanceReal: 35 }), esc, 6);
    cerca(f(6), 0.35);
    cerca(f(36), 0.35);
  });

  it('un avance real del 100 % queda completo desde el mes actual', () => {
    const f = rampaReal(accion({ avanceReal: 100 }), nuevoEscenario('pes'), 5);
    assert.equal(f(5), 1);
    assert.equal(f(36), 1);
  });
});
